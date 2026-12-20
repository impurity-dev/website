/**
 * A realm that is its directory: every file and subdirectory is an object standing in it.
 * The shell moves you about it (`focus`), picks things out (`ping`), and the page labels
 * what can be made out from where you are (`markers`). Each place supplies only its
 * scenery, its objects and where to stand.
 */
import { Registry } from '#lib/core/lifecycle/registry';
import { Tally } from '#lib/core/data/tally';
import type { Patrol } from '#lib/engine/scene/realm';
import type { SceneContext } from '@babylonjs/lite';
import { isHidden, lookup, parentPath, type FsDir } from '#lib/content/fs';
import type { Rgb } from '#lib/content/locations';
import type { Pose } from '#lib/engine/cameras/director';
import { Beam } from '#lib/engine/effects/light/beam';
import type { Spot } from '#lib/engine/effects/light/spotlights';
import type { Vec3Tuple } from '#lib/engine/math/math';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import {
    pushPose,
    type Marker,
    type Focusable,
    type Fitting,
    type Framed,
    type Locatable,
    type Marked,
    type Patrolled,
    type Pingable,
    type RealmCore,
    type RealmTheme,
    type Regarding,
    type Sight,
    type Sighted,
    type Steppable,
    type Step,
    type Warpable
} from '#lib/engine/scene/realm';
import { bearing, lensFor, looking, stride } from '#lib/engine/cameras/head';
import { LatticeSkin } from '#lib/engine/voxels/lattice/lattice-skin';
import { PLACE_SCALE } from '#lib/engine/voxels/lattice/latticed';
import type { VoxelFactory } from '#lib/engine/voxels/lattice/factory';
import { PlaceSkin } from '#lib/engine/voxels/lattice/place-skin';
import { add3, norm3, scale3, sub3, type Random } from '#lib/engine/voxels/shapes';
import { Surroundings, at } from '#lib/environment';
import type { Voxel } from '#lib/engine/voxels/block';
import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
import { PlaceFight, FIGHT, PlaceHunt, type Phase } from './place-hunt';

/** The thing that stands for one path. */
export type Prop = {
    path: string;
    /** The middle of it. */
    at: Vec3Tuple;
    /** Height its label hangs above. */
    top: number;
    voxels: Voxel[];
};

export type Lamp = {
    /** The path it lights. */
    path: string;
    apex: Vec3Tuple;
    tip: Vec3Tuple;
    radius: number;
};

/** The parts a place is laid out from; all pure, so layouts can be checked without a GPU. */
export type PlaceLayout = {
    /** Its directory, e.g. `/projects`. */
    root: string;
    /** Everything that stands for no path. */
    scenery: Voxel[];
    props: Prop[];
    /** The view of the root from the way in. */
    overview: Pose;
    /** Where to stand for a subdirectory. */
    dirView?: (prop: Prop) => Pose;
    /** How many times larger than its own units it is built, where fine things need more cells. */
    scale?: number;
};

export type PlaceRealmProps = PlaceLayout & {
    scene: SceneContext;
    shaders: ShaderLibrary;
    /** The voxel mesh maker of this engine. */
    voxels: VoxelFactory;
    theme: RealmTheme;
    /** Edge and circuitry colour of every block: dim, so lamps and lights do the lighting. */
    edge: Rgb;
    lamps?: Lamp[];
    lampTint?: Rgb;
    patrol: Patrol;
    ceiling?: number;
    /** Fog as if distances were scaled by this (lower = clearer). */
    fogScale?: number;
    /** For what grows round the place; the same each visit unless a test says otherwise. */
    random?: Random;
    /** The end fight is over: won (no reward), or lost (what it costs: signal, and a landmark). */
    onFight?: (result: PlaceFightResult) => void;
    /** The hunt and the end fight of the place; a test hands in its own. */
    hunt?: PlaceHunt;
    fight?: PlaceFight;
};

export type PlaceFightResult = { won: boolean; signal: number; landmarks: number };

/** Where the Watcher corners you: the last of the place's own directories (the Archive's core). */
export const finaleOf = (layout: PlaceLayout): string | undefined =>
    layout.props
        .filter((p) => parentPath(p.path) === layout.root && !isHidden(nameOf(p.path)))
        .sort((a, b) => Number(lookup(a.path)?.kind === 'dir') - Number(lookup(b.path)?.kind === 'dir'))
        .at(-1)?.path;

/** Seconds a ping stays lit. */
export const PING_SECONDS = 7;
/** How high the visitor's eyes are over a place's floor, in the place's own units. */
export const EYE = 8;
/** How near you walk up to a thing to read it. */
export const READING = 17;
/** How far into the room the way in is taken, as a share of the way to what it looks at. */
const WAY_IN = { wide: 0.28, tall: 0.1 } as const;
/** A short step, and the most they add up to. */
export const STEP = 4;
export const ROAM = 12;
/** Walking pace and the pace of a turning head, in a place's own units and radians. */
const GAIT = { speed: 26, turn: 2.2 } as const;
const HEAT_LAG = 0.2;
/** How far across the view moves to keep an open record from covering its object. */
const ASIDE = 0.2;
/** Narrower than this, the record opens along the bottom and nothing need move aside. */
const WIDE = 1.2;

/** The ground a place and every stand in it use, in world units: nothing grows inside it. */
/** The ground a place keeps clear: its middle and how far nothing grows. */
type Clearing = { x: number; z: number; radius: number };

/** The country round a place, grown outside its clearing. */
const countryOf = (layout: PlaceLayout, random: Parameters<Surroundings['cells']>[0]) => {
    const { x, z, radius } = clearingOf(layout);
    const country = new Surroundings({ radius });
    country.place(at([x, 0, z]));
    return country.cells(random);
};

export const clearingOf = (layout: PlaceLayout): Clearing => {
    const grown = (v: Vec3Tuple) => scale3(v, layout.scale ?? PLACE_SCALE);
    const points = [...layout.props.map((p) => p.at), layout.overview.position, ...(layout.dirView ? layout.props.map((p) => layout.dirView!(p).position) : [])].map(grown);
    const middle = (axis: 0 | 2) => {
        const all = points.map((p) => p[axis]);
        return (Math.min(...all) + Math.max(...all)) / 2;
    };
    const [x, z] = [middle(0), middle(2)];
    return { x, z, radius: Math.max(...points.map((p) => Math.hypot(p[0] - x, p[2] - z))) + 30 };
};

/** The same numbers every visit, from a place's name. */
const seeded = (name: string): Random => {
    let state = [...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = Math.imul(state ^ (state >>> 15), 1 | state);
        t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
};

const nameOf = (path: string) => path.slice(path.lastIndexOf('/') + 1);

/**
 * Where you stand for `dir`, on your own feet: at eye height, the way in taken a little into the
 * room; reading a `file`, walked up to it.
 */
export const placeView = (layout: PlaceLayout, dir: string, file?: string, aspect = 16 / 9): Pose => {
    const folder = layout.props.find((p) => p.path === dir);
    const own = folder && layout.dirView ? layout.dirView(folder) : layout.overview;
    const inward = folder && layout.dirView ? 0 : aspect < 1 ? WAY_IN.tall : WAY_IN.wide;
    const stand: Pose = {
        position: [own.position[0] + (own.target[0] - own.position[0]) * inward, EYE, own.position[2] + (own.target[2] - own.position[2]) * inward],
        target: own.target
    };
    const object = file ? layout.props.find((p) => p.path === file) : undefined;
    if (!object) return stand;
    // walk up to it along the line from where you stood
    const [dx, dz] = [object.at[0] - stand.position[0], object.at[2] - stand.position[2]];
    const away = Math.hypot(dx, dz) || 1;
    const gone = Math.max(0, away - READING) / away;
    const pose: Pose = {
        position: [stand.position[0] + dx * gone, EYE, stand.position[2] + dz * gone],
        target: object.at
    };
    if (aspect < WIDE) return pose;
    // the record opens on the right: turn so the object sits left of the middle
    const forward = norm3(sub3(pose.target, pose.position));
    const right = norm3([forward[2], 0, -forward[0]]);
    const reach = Math.hypot(...sub3(object.at, pose.position));
    return { ...pose, target: add3(pose.target, scale3(right, reach * ASIDE)) };
};

/** A pose moved by the short steps taken from it: `ahead` and `across` as it faces. */
const stepped = (pose: Pose, [ahead, across]: readonly [number, number]): Pose => {
    const { yaw, pitch, reach } = bearing(pose);
    const [fx, fz] = [Math.cos(yaw), Math.sin(yaw)];
    const position: Vec3Tuple = [pose.position[0] + fx * ahead + fz * across, pose.position[1], pose.position[2] + fz * ahead - fx * across];
    return looking(position, yaw, pitch, reach);
};

/** What can be labelled from `dir`: what is in it, the way out, and anything picked out. */
export const placeMarkers = (
    layout: PlaceLayout,
    {
        dir,
        file,
        pinged,
        found
    }: {
        dir: string;
        file?: string;
        pinged: ReadonlySet<string>;
        found: ReadonlySet<string>;
    }
): Marker[] => {
    const present = (path: string) => !isHidden(nameOf(path)) || found.has(path);
    const wanted = [
        ...(dir !== layout.root ? [dir] : []),
        ...layout.props.map((p) => p.path).filter((p) => parentPath(p) === dir && present(p)),
        // what has been found or pointed at elsewhere is still worth marking
        ...[...pinged].filter(present)
    ];
    return [...new Set(wanted)].flatMap((path): Marker[] => {
        const prop = layout.props.find((p) => p.path === path);
        const node = lookup(path);
        if (!prop || !node) return [];
        const state = path === dir || path === file ? 'focused' : pinged.has(path) ? 'pinged' : 'idle';
        return [
            {
                path,
                at: [prop.at[0], prop.top, prop.at[2]],
                kind: node.kind,
                label: node.kind === 'dir' ? `${node.name}/` : node.name,
                note: node.kind === 'dir' ? (node as FsDir).note : undefined,
                hidden: isHidden(node.name),
                state
            }
        ];
    });
};

export class PlaceRealm extends Lifecycle implements RealmCore, Warpable, Framed, Fitting, Locatable, Regarding, Sighted, Marked, Steppable, Focusable, Pingable, Patrolled {
    /** World units to one of the place's own. */
    private readonly scale: number;
    readonly id: string;
    readonly theme: RealmTheme;
    readonly patrol: Patrol;
    readonly ceiling?: number;
    readonly layout: PlaceLayout;
    private readonly cells: PlaceSkin;
    private readonly beyond: LatticeSkin;
    /** The group each object's cells are in, so each can flare on its own; the scenery is 0. */
    private readonly things = new Registry<number>({ what: 'object' });
    private readonly lamps: { lamp: Lamp; beam: Beam }[];
    private readonly heat = new Tally();
    private readonly pinged = new Tally();
    /** Hidden files that have been turned up. */
    private readonly found = new Set<string>();
    /** Landmarks a lost fight has taken, for this visit: their cubes only, never the files or the way. */
    private readonly lost = new Set<string>();
    get landmarksLost() {
        return this.lost.size;
    }
    private dir: string;
    private file: string | undefined;
    private shown: Pose;
    /** The short steps taken from where the place has you: ahead, and to the right. */
    private roamed: [number, number] = [0, 0];
    /** What is being faced or looked at, and how strongly. */
    private regarded: { path: string; strength: number } | undefined;
    readonly firstPerson = true;
    /** The Watcher in the place, and the fight where it corners you. */
    private readonly placeHunt: InstanceType<typeof PlaceHunt>;
    private readonly fight: InstanceType<typeof PlaceFight>;
    private readonly onFight: PlaceRealmProps['onFight'];
    private readonly finale: string | undefined;
    get hunted(): Phase {
        return this.placeHunt.phase;
    }
    get fighting() {
        return this.fight.state;
    }
    get stature() {
        return EYE * this.scale;
    }
    private active = false;
    private aspect = 16 / 9;
    fov: number | undefined;

    constructor(props: PlaceRealmProps) {
        super();
        this.placeHunt = this.own(props.hunt ?? new PlaceHunt());
        this.fight = this.own(props.fight ?? new PlaceFight());
        const { scene, shaders, voxels, theme, root, edge, fogScale = 0.85 } = props;
        this.layout = props;
        this.onFight = props.onFight;
        this.finale = finaleOf(props);
        this.scale = props.scale ?? PLACE_SCALE;
        // the section a place is: the last part of its root (`/home/tyler/experience`)
        this.id = root.split('/').pop()!;
        // larger, so the same air is thinner by as much
        this.theme = { ...theme, fogDensity: (theme.fogDensity * fogScale) / this.scale };
        const { centre, radius, height, floor } = props.patrol;
        this.patrol = {
            centre: this.grown(centre),
            radius: radius * this.scale,
            height: height * this.scale,
            floor: floor * this.scale
        };
        this.ceiling = props.ceiling === undefined ? undefined : props.ceiling * this.scale;
        this.dir = root;

        props.props.forEach((prop, i) => {
            if (prop.voxels.length) this.things.put(prop.path, i + 1);
        });
        const numbered = props.props.map((prop, i) => ({
            hidden: isHidden(nameOf(prop.path)),
            i
        }));
        this.cells = new PlaceSkin({
            scale: this.scale,
            scene,
            shaders,
            voxels,
            name: `${this.id}-cells`,
            groups: [props.scenery, ...props.props.map((p) => p.voxels)],
            // objects first, so the floor never takes a slot of theirs; hidden ones last, so that
            // there is no hole where they are not yet to be seen
            claim: [...numbered.filter((p) => !p.hidden).map((p) => p.i + 1), 0, ...numbered.filter((p) => p.hidden).map((p) => p.i + 1)],
            edge
        });
        this.beyond = new LatticeSkin({
            scene,
            shaders,
            voxelManager: voxels,
            cells: countryOf(props, props.random ?? seeded(this.id)),
            accent: scale3(theme.accent, 0.55),
            name: `${this.id}-beyond`,
            sway: 6,
            ceiling: 230
        });
        this.lamps = (props.lamps ?? []).map((lamp, i) => ({
            lamp,
            beam: new Beam({
                scene,
                shaders,
                name: `${this.id}-lamp-${i}`,
                tint: props.lampTint ?? theme.accent
            })
        }));
        this.own(this.cells);
        this.own(this.beyond);
        for (const { beam } of this.lamps) this.own(beam);
        this.shown = this.goal;
    }

    /** A point or a pose in the place's own units, in the world's. */
    private grown = (v: Vec3Tuple) => scale3(v, this.scale);
    private grownPose = ({ position, target }: Pose): Pose => ({
        position: this.grown(position),
        target: this.grown(target)
    });

    private get goal() {
        return stepped(placeView(this.layout, this.dir, this.file, this.aspect), this.roamed);
    }

    // no drifting about: only a breath
    rig = (t: number): Pose =>
        this.grownPose({
            position: add3(this.shown.position, [0, Math.sin(t * 1.5) * 0.06, 0]),
            target: this.shown.target
        });

    entry = (): Pose => this.grownPose(pushPose(this.goal, -24));
    // the lunge out is as long, for the place's size, as the city's
    exit = (_to: string, current: Pose) => pushPose(current, 34 * this.scale);

    fit = (aspect: number) => {
        this.aspect = aspect;
        this.fov = lensFor(aspect);
    };

    locate = (what: string): Vec3Tuple | undefined => {
        const prop = this.layout.props.find((p) => p.path === what);
        return prop && this.present(prop.path) ? this.grown(prop.at) : undefined;
    };

    regard = (what: string | undefined, strength: number) => {
        this.regarded = what && strength > 0 ? { path: what, strength } : undefined;
    };

    sights = (): Sight[] =>
        this.markers()
            .filter((m) => m.kind !== 'tag' && m.path !== this.dir)
            .map((m) => ({
                key: m.path,
                // the thing itself, not the name that hangs over it
                at: this.locate(m.path)!,
                label: m.label,
                command: `${m.kind === 'dir' ? 'cd' : 'cat'} ${m.path}`
            }));

    step = (way: Step) => {
        const [ahead, across] = this.roamed;
        const clamp = (v: number) => Math.max(-ROAM, Math.min(ROAM, v));
        const next: [number, number] = [
            clamp(ahead + (way === 'forward' ? STEP : way === 'back' ? -STEP : 0)),
            clamp(across + (way === 'right' ? STEP : way === 'left' ? -STEP : 0))
        ];
        const moved = next[0] !== ahead || next[1] !== across;
        this.roamed = next;
        return moved;
    };

    focus = (dir: string, file?: string) => {
        // walking to something else starts from where the place has you
        if (dir !== this.dir || file !== this.file) this.roamed = [0, 0];
        const moved = dir !== this.dir;
        this.dir = dir;
        this.file = file;
        if (file && isHidden(nameOf(file))) this.reveal(file);
        // what is typed is the move, if the eye is waiting for one; else it is how it hunts
        if (file) {
            this.fight.typed('cat');
            this.placeHunt.read();
        } else if (moved) this.fight.typed('cd');
        this.cornering();
    };

    /** `hide`: out of its sight, it loses you a little. */
    hide = () => this.placeHunt.hid();

    /** Reaching the last place corners you; the fight begins there. */
    private cornering = () => {
        const at = this.finale;
        if (!at || !(this.dir === at || this.file?.startsWith(`${at}/`))) return;
        if (this.placeHunt.phase === 'quiet' || this.placeHunt.phase === 'cornered') return;
        this.placeHunt.cornered();
        this.fight.begin();
    };

    ping = (paths: readonly string[]) => {
        this.fight.typed('ls');
        this.placeHunt.listed();
        for (const path of paths) {
            if (!this.layout.props.some((p) => p.path === path)) continue;
            if (isHidden(nameOf(path))) this.reveal(path);
            this.pinged.set(path, PING_SECONDS);
        }
    };

    private present = (path: string) => !isHidden(nameOf(path)) || this.found.has(path);

    private reveal = (path: string) => {
        if (!this.things.has(path) || this.found.has(path)) return;
        this.found.add(path);
        this.show(path);
    };

    private show = (path: string) => this.cells.setGroup(this.things.get(path)!, this.heat.get(path), this.present(path) && !this.lost.has(path));

    markers = (): Marker[] =>
        placeMarkers(this.layout, {
            dir: this.dir,
            file: this.file,
            pinged: new Set(this.pinged.names()),
            found: this.found
        }).map((marker) => ({ ...marker, at: this.grown(marker.at) }));

    setActive = (active: boolean) => {
        this.active = active;
        for (const path of this.things.names()) this.show(path);
        this.cells.setActive(active);
        this.beyond.setActive(active);
        if (active) this.shown = this.goal;
        else {
            this.placeHunt.left();
            this.fight.reset();
            this.lost.clear();
            this.roamed = [0, 0];
            this.regarded = undefined;
            this.pinged.clear();
            for (const { beam } of this.lamps) beam.set(undefined, 0);
        }
    };

    light = (spots: readonly Spot[]) => this.cells.setSpots(spots);

    /** Come undone round `focus` (a door has been walked through), or be made again. */
    chaos = (amount: number, focus: Vec3Tuple, push = 0) => {
        this.cells.setChaos(amount, focus, push);
        this.beyond.setChaos(amount, focus, push);
    };

    update = (dt: number) => {
        this.shown = stride(this.shown, this.goal, dt, GAIT);
        this.placeHunt.tick(dt);
        if (this.fight.live) this.fight.tick(dt);
        this.settle();
        this.pinged.decay(dt);
        const a = 1 - Math.exp(-dt / HEAT_LAG);
        for (const path of this.things.names()) {
            const standing = path === this.file ? 0.8 : this.pinged.has(path) ? 0.65 : path === this.dir ? 0.2 : 0;
            const faced = this.regarded?.path === path ? this.regarded.strength * 0.8 : 0;
            const wanted = Math.max(standing, faced);
            this.heat.ease(path, wanted, a);
            this.show(path);
        }
        this.cells.update(dt);
        this.beyond.update(dt);
        // brightest on whatever you are at or have picked out
        for (const { lamp, beam } of this.lamps) {
            const here = this.dir === lamp.path || this.file === lamp.path;
            const power = this.pinged.has(lamp.path) ? 0.3 : here ? 0.26 : this.dir === this.layout.root ? 0.13 : 0.06;
            beam.set(
                this.active
                    ? {
                          apex: this.grown(lamp.apex),
                          tip: this.grown(lamp.tip),
                          radius: lamp.radius * this.scale,
                          power
                      }
                    : undefined,
                dt
            );
        }
    };

    /** The fight is over: tell the one who asked, let the Watcher go, and be ready for the next. */
    private settle = () => {
        const state = this.fight.state;
        if (state !== 'won' && state !== 'lost') return;
        const won = state === 'won';
        if (!won && this.finale) {
            this.lost.add(this.finale);
            this.show(this.finale);
        }
        this.onFight?.({
            won,
            signal: won ? 0 : FIGHT.loss.signal,
            landmarks: won ? 0 : FIGHT.loss.landmarks
        });
        this.fight.reset();
        this.placeHunt.over();
    };
}
