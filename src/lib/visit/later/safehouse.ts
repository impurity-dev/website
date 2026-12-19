/**
 * THE LEAK: the crew's hideout in leaked memory, an island of blocks the Watcher allocated and
 * lost the pointer to, so nothing it owns can see in (TUTORIAL 16.1, step 8).
 */
import { construct, type Make } from '#lib/core/make';
import { Lifecycle } from '#lib/core/lifecycle';
import { LENS, stride, towards } from '#lib/engine/cameras/head';
import type { SceneContext } from '@babylonjs/lite';
import type { Rgb } from '#lib/content/locations';
import type { Pose } from '#lib/engine/cameras/director';
import type { Vec3Tuple } from '#lib/engine/shared/math';
import type { VoxelFactory } from '#lib/engine/voxels/factory';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import {
    defaultEntry,
    pushPose,
    type Marker,
    type Beatable,
    type Focusable,
    type Fitting,
    type Framed,
    type Locatable,
    type Marked,
    type RealmCore,
    type RealmTheme,
    type Safe,
    type Speaker,
    type Warpable
} from '#lib/engine/scene/realm';
import { motes, Motion, polylinePoints, catenary, type Random } from '#lib/engine/voxels/shapes';
import { armVoxels, figureVoxels } from '#lib/engine/voxels/figure-voxels';
import { PlaceSkin } from '#lib/engine/voxels/place-skin';
import type { Voxel } from '#lib/engine/voxels/block';
import { Beam, type BeamShape } from '#lib/engine/effects/beam';
import type { BeatId } from '#lib/content/beats';
import { TOLD_BY_BEAT, diveShaft, sweepShaft, toldPhase, type Told } from './told';
import type { Settings } from '#lib/core/settings';
import { withDefaults } from '#lib/core/props';

const SAFEHOUSE_THEME: RealmTheme = {
    // colours every block's edges and circuitry, so it is kept low: lamps do the lighting
    accent: [0.035, 0.12, 0.11],
    fogColor: [0.004, 0.011, 0.013],
    fogDensity: 0.022,
    clearColor: [0.003, 0.009, 0.011]
};

export const ROOM = { halfX: 22, back: 20, front: -22, ceiling: 20 } as const;

/** A block of memory, dark; one deeper in; one live in the heap; one freed; our green; glass. */
const SLAB: Rgb = [0.04, 0.045, 0.055];
const DEEP: Rgb = [0.025, 0.03, 0.035];
const LIVE: Rgb = [0.25, 0.75, 1];
const FREED: Rgb = [0.35, 0.06, 0.08];
const OURS: Rgb = [0.15, 1, 0.4];
const GLASS: Rgb = [0.55, 0.85, 0.85];
const IRON: Rgb = [0.06, 0.05, 0.045];
const CRATE: Rgb = [0.075, 0.05, 0.025];
const TEAL: Rgb = [0.2, 0.85, 0.75];
const AMBER: Rgb = [1, 0.62, 0.15];
const RED: Rgb = [1, 0.12, 0.1];

/** Where the two of them stand, and the colour each is lit by. */
export const CREW = [
    { name: 'vesper', at: [-6.5, 0.7, 0] as Vec3Tuple, glow: AMBER },
    { name: 'orin', at: [7, 0.7, 2] as Vec3Tuple, glow: TEAL }
] as const;

/** Where ORIN keeps the drone he caught: in a jar on the table's edge. */
export const JAR: Vec3Tuple = [3.4, 2.65, 0.6];

/**
 * The leak: an island of memory the Watcher allocated once and lost the pointer to, so it
 * cannot see in. Its floor is the blocks themselves, row on row, each with its header lit in
 * our green; under it, a few more rows, ragged. Round it, at a distance, the live heap: blocks
 * being allocated and freed, flickering, pointers strung between them, none of them to here.
 * On the island the crew have their corner: crates, two racks, the table with the hub turning
 * over it, and the jar.
 */
export const buildSafehouseVoxels = (random: Random = Math.random): Voxel[] => {
    const voxels: Voxel[] = [];
    const put = (v: Voxel) => voxels.push(v);
    const ISLAND = { x: 17, z0: -21, z1: 17 };
    const onIsland = (x: number, z: number, shrink = 0) => Math.hypot(x / (ISLAND.x - shrink), (z - (ISLAND.z0 + ISLAND.z1) / 2) / ((ISLAND.z1 - ISLAND.z0) / 2 - shrink)) <= 1;
    // the floor: rows of blocks of every length, a header cube lit in our green at each start;
    // under it, two more layers, each smaller, so it hangs in the dark like a torn-out piece
    for (const [y, shrink] of [
        [-0.6, 0],
        [-1.6, 2.5],
        [-2.6, 6]
    ] as const) {
        for (let z = ISLAND.z0; z <= ISLAND.z1; z += 2) {
            let x = -ISLAND.x;
            while (x <= ISLAND.x) {
                const length = 2 + Math.floor(random() * 5);
                for (let k = 0; k < length && x + k <= ISLAND.x; k++) {
                    if (!onIsland(x + k, z, shrink)) continue;
                    const header = k === 0;
                    put(
                        header
                            ? {
                                  p: [x + k - 0.25, y, z],
                                  s: [0.45, 0.92, 1.85],
                                  c: OURS,
                                  e: y === -0.6 ? 0.32 : 0.15,
                                  m: Motion.Pulse,
                                  p1: 0.12,
                                  p2: x * 0.3 + z * 0.2
                              }
                            : {
                                  p: [x + k, y + (random() - 0.5) * 0.06, z],
                                  s: [0.98, 0.9, 1.85],
                                  c: y === -0.6 ? SLAB : DEEP
                              }
                    );
                }
                x += length;
            }
        }
    }
    // the live heap all round, at a distance: blocks allocated and freed, the live ones lit and
    // flickering as they churn
    const heap: Vec3Tuple[] = [];
    for (let i = 0; i < 320; i++) {
        const angle = random() * Math.PI * 2;
        const far = 34 + random() * 46;
        const p: Vec3Tuple = [Math.cos(angle) * far, -30 + random() * 75, -2 + Math.sin(angle) * far];
        const length = 2 + random() * 7;
        const live = random();
        heap.push(p);
        put(
            live < 0.35
                ? {
                      p,
                      s: [length, 0.9, 1.3],
                      c: LIVE,
                      e: 0.7,
                      m: Motion.Blink,
                      p1: 1.2 + random() * 4
                  }
                : live < 0.45
                  ? { p, s: [length, 0.9, 1.3], c: FREED, e: 0.25 }
                  : { p, s: [length, 0.9, 1.3], c: SLAB }
        );
    }
    // pointers, strung from block to block of the heap; none of them leads here
    for (let i = 0; i < 26; i++) {
        const from = heap[Math.floor(random() * heap.length)];
        const to = heap[Math.floor(random() * heap.length)];
        if (Math.hypot(from[0] - to[0], from[2] - to[2]) > 60) continue;
        polylinePoints(catenary(from, to, 2 + random() * 5, 40), 0.7).forEach((p, k) => put(k % 9 === 0 ? { p, s: 0.35, c: LIVE, e: 1 } : { p, s: 0.2, c: IRON }));
    }
    // the table, with the hub turning over it in light
    for (let x = -3; x <= 3; x++) {
        for (let z = -3; z <= 3; z++) {
            if (Math.hypot(x, z) <= 3.4) put({ p: [x, 2.4, z + 3], s: [1, 0.5, 1], c: IRON });
        }
    }
    for (let y = 0; y <= 2; y++) put({ p: [0, y + 0.6, 3], s: [1.6, 0.9, 1.6], c: IRON });
    for (let y = 0; y < 12; y++) {
        put({
            p: [0, 3.2 + y * 0.35, 3],
            s: 0.34 - y * 0.012,
            c: RED,
            e: 1.3,
            m: Motion.Pulse,
            p1: 0.1,
            p2: y * 0.4
        });
    }
    put({ p: [0, 6.6, 2.6], s: 0.7, c: RED, e: 3, m: Motion.Blink, p1: 0.35 });
    const colours: Rgb[] = [[0.62, 0.25, 1], AMBER, [0.1, 0.9, 1], [0.22, 1, 0.35], [0.75, 0.9, 1]];
    colours.forEach((c, i) => {
        const angle = Math.PI * (0.75 + i * 0.375);
        for (let y = 0; y < 3; y++) {
            put({
                p: [Math.sin(angle) * 2.4, 3.1 + y * 0.35, 3 + Math.cos(angle) * 2.4],
                s: 0.34,
                c,
                e: 2,
                m: Motion.Pulse,
                p1: 0.15,
                p2: i + y
            });
        }
    });
    // ORIN's jar: glass round a little drone that never stops trying, its eye blinking red
    const [jx, jy, jz] = JAR;
    // the glass is only its edges, so the drone is seen through it
    for (const [dx, dz] of [
        [-1.25, -1.25],
        [1.25, -1.25],
        [-1.25, 1.25],
        [1.25, 1.25]
    ])
        for (let y = 0; y < 7; y++) put({ p: [jx + dx, jy + y * 0.38, jz + dz], s: 0.14, c: GLASS, e: 0.5 });
    put({ p: [jx, jy + 2.7, jz], s: [2.7, 0.22, 2.7], c: IRON });
    put({ p: [jx, jy, jz], s: [2.7, 0.16, 2.7], c: GLASS, e: 0.25 });
    put({
        p: [jx, jy + 1.2, jz],
        s: [1.3, 0.65, 0.9],
        c: [0.35, 0.08, 0.08],
        e: 0.9,
        m: Motion.Bob,
        p1: 0.16,
        p2: 1.7
    });
    // its two rotors, and the eye on the side that faces you
    for (const side of [-1, 1])
        put({
            p: [jx + side * 0.8, jy + 1.55, jz],
            s: [0.6, 0.1, 0.25],
            c: RED,
            e: 0.8,
            m: Motion.Bob,
            p1: 0.16,
            p2: 1.7
        });
    put({ p: [jx, jy + 1.2, jz - 0.55], s: 0.32, c: RED, e: 3, m: Motion.Blink, p1: 0.6 });
    // two racks behind them, working, and crates
    for (const side of [-1, 1]) {
        for (let y = 1; y <= 9; y++) {
            for (let dx = -2; dx <= 2; dx++) {
                put({ p: [side * 11 + dx, y, 13], s: [0.95, 0.9, 1.6], c: IRON });
                if (random() < 0.18 && y % 2 === 0)
                    put({
                        p: [side * 11 + dx, y, 12],
                        s: [0.45, 0.25, 0.2],
                        c: random() < 0.8 ? TEAL : AMBER,
                        e: 0.9,
                        m: Motion.Blink,
                        p1: 0.3 + random() * 2.5
                    });
            }
        }
    }
    for (const [cx, cz, tall] of [
        [-14, -4, 3],
        [-11, -6, 1],
        [14, -2, 2],
        [13, 7, 3],
        [-14, 8, 2]
    ]) {
        for (let y = 0; y < tall; y++) {
            put({ p: [cx + (random() - 0.5) * 0.5, 1.1 + y * 2, cz], s: 1.9, c: CRATE });
            put({ p: [cx, 1.1 + y * 2, cz - 1], s: [1.5, 0.2, 0.15], c: AMBER, e: 0.5 });
        }
    }
    // stray bytes drifting up out of the dark round the island
    voxels.push(
        ...motes(90, random, {
            minRadius: 18,
            maxRadius: 32,
            minY: -12,
            maxY: 24,
            size: [0.08, 0.18],
            color: () => (random() < 0.7 ? LIVE : OURS),
            e: [0.4, 0.9],
            motion: () => ({ m: Motion.Fall, p1: -(0.8 + random() * 1.6), p2: 36 })
        })
    );
    return voxels;
};

/** Standing just inside, looking across the table at the two of them, and breathing. */
export const safehouseRig = (t: number): Pose => ({
    position: [0, 9.5 + Math.sin(t * 1.5) * 0.06, -20],
    target: [0, 4.8, 5]
});

/** How far the island has come apart `t` seconds after valgrind found it: slowly, then fast, never all of it (the warp finishes it). */
export const freed = (t: number) => Math.min(0.75, 0.75 * Math.min(1, t / 4) ** 2);

/** How far round the head comes to whoever is talking. */
const ATTEND = 0.55;
const GAIT = { speed: 12, turn: 1.6 } as const;

/** World units to one of the room's own: finer than a place, for the two who stand in it. */
export const SAFEHOUSE_SCALE = 3.5;

const grown = (v: Vec3Tuple): Vec3Tuple => [v[0] * SAFEHOUSE_SCALE, v[1] * SAFEHOUSE_SCALE, v[2] * SAFEHOUSE_SCALE];

/** The cells' groups: the room, then three for each of the crew. */
const groupOf = (member: number) => ({
    body: 1 + member * 3,
    resting: 2 + member * 3,
    talking: 3 + member * 3
});

/** Screens narrower than this step back and look wider, to keep both of them in shot. */
const NARROW = 1;

/** What the safehouse is made from. */
export type SafehouseRealmProps = {
    scene: SceneContext;
    shaders: ShaderLibrary;
    voxels: VoxelFactory;
    /** Makes the parts this builds for itself; the default calls `new`. */
    make?: Make;
    random?: Random;
    /** What the visitor asked of the page. */
    settings: Settings;
};

const DEFAULTS = { random: Math.random as Random } satisfies Partial<SafehouseRealmProps>;

export class SafehouseRealm extends Lifecycle implements RealmCore, Warpable, Framed, Fitting, Locatable, Marked, Beatable, Speaker, Focusable, Safe {
    protected readonly make: Make;
    readonly id = 'safehouse';
    // larger on the lattice, so the same air is thinner by as much
    readonly theme: RealmTheme = {
        ...SAFEHOUSE_THEME,
        fogDensity: (SAFEHOUSE_THEME.fogDensity * 0.7) / SAFEHOUSE_SCALE
    };
    /** Nothing the Watcher owns gets in here. */
    readonly safe = true;
    fov: number | undefined;
    private readonly cells: PlaceSkin;
    private speaker: string | undefined;
    /** Seconds since valgrind found the leak and began freeing it (none: it has not). */
    private freeing: number | undefined;
    /** What the story has the head turned to, if anything (the jar). */
    private looking: string | undefined;
    /** The told beat being drawn (the sweep, the dive) and the seconds since it began. */
    private told: { kind: Told; seconds: number } | undefined;
    private readonly lamp: Beam;

    constructor(private readonly props: SafehouseRealmProps) {
        super();
        this.make = props.make ?? construct;
        const { scene, shaders, voxels, random } = withDefaults(props, DEFAULTS);
        const groups = [buildSafehouseVoxels(random), ...CREW.flatMap((m) => [figureVoxels(m.at, m.glow, false), armVoxels(m.at, m.glow, false), armVoxels(m.at, m.glow, true)])];
        const raised = CREW.map((_, i) => groupOf(i).talking);
        this.cells = this.make(PlaceSkin, {
            make: this.make,
            scene,
            shaders,
            voxels,
            name: 'safehouse-cells',
            scale: SAFEHOUSE_SCALE,
            groups,
            // the crew first, so the room never takes a slot of theirs
            claim: [...groups.keys()].reverse(),
            apart: raised,
            edge: SAFEHOUSE_THEME.accent
        });
        this.own(this.cells);
        this.lamp = this.make(Beam, {
            scene,
            shaders,
            name: 'safehouse-lamp',
            tint: [0.85, 0.95, 1]
        });
        this.own(this.lamp);
        this.show();
    }

    readonly firstPerson = true;
    readonly stature = safehouseRig(0).position[1] * SAFEHOUSE_SCALE;
    /** The head's turn from straight ahead, toward whoever is talking. */
    private head: Pose = safehouseRig(0);

    rig = (t: number): Pose => {
        const { position } = safehouseRig(t);
        return { position: grown(position), target: grown(this.head.target) };
    };

    /** The story turns the head to something in here (the jar), or lets it be. */
    focus = (_dir: string, thing?: string) => {
        this.looking = thing || undefined;
    };

    locate = (what: string): Vec3Tuple | undefined => {
        if (what === 'jar') return grown(JAR);
        const member = CREW.find((m) => m.name === what);
        return member && grown([member.at[0], member.at[1] + 6, member.at[2]]);
    };
    entry = (): Pose => {
        const { position, target } = defaultEntry(safehouseRig(0));
        return { position: grown(position), target: grown(target) };
    };
    exit = (_to: string, current: Pose) => pushPose(current, 34 * SAFEHOUSE_SCALE);

    fit = (aspect: number) => {
        this.fov = aspect < NARROW ? 1.66 : LENS.wide;
    };

    /** Whoever is talking lights up and raises a hand. */
    speak = (who: string | undefined) => {
        if (who === this.speaker) return;
        this.speaker = who;
        this.show();
    };

    /** Their names, over their heads. */
    markers = (): Marker[] =>
        CREW.map((m) => ({
            path: m.name,
            // at their feet: the crew channel has the top of the screen
            at: grown([m.at[0], m.at[1] - 0.2, m.at[2] - 1]),
            kind: 'tag',
            label: m.name.toUpperCase(),
            note: this.speaker === m.name ? 'speaking' : undefined,
            hidden: false,
            state: this.speaker === m.name ? 'focused' : 'idle'
        }));

    setActive = (active: boolean) => this.cells.setActive(active);

    /** Come undone round `focus` (the crew's portal has been walked through), or be made again. */
    chaos = (amount: number, focus: Vec3Tuple, push = 0) => this.cells.setChaos(amount, focus, push);

    /** The opening is at `beat`: at `valgrind` the leak is found and freed, the island coming apart round you. */
    beat = (beat: BeatId | undefined) => {
        // the sweep and the dive are drawn once, as their beat begins; any other beat ends them
        const kind = beat ? TOLD_BY_BEAT[beat] : undefined;
        if (kind !== this.told?.kind) this.told = kind && { kind, seconds: 0 };
        if (beat === 'valgrind') this.freeing ??= 0;
        else if (this.freeing !== undefined) {
            // out (the warp has the island now), or a fresh visit: made whole again
            this.freeing = undefined;
            this.cells.setChaos(0, [0, 0, 0]);
        }
    };

    private show = () => {
        CREW.forEach((member, i) => {
            const speaking = this.speaker === member.name;
            const { body, resting, talking } = groupOf(i);
            this.cells.setGroup(body, speaking ? 0.22 : 0, true);
            this.cells.setGroup(resting, 0, !speaking);
            this.cells.setGroup(talking, speaking ? 0.22 : 0, speaking);
        });
    };

    update = (dt: number) => {
        const rest = safehouseRig(0);
        const member = CREW.find((m) => m.name === this.speaker);
        const wanted =
            this.looking === 'jar' ? towards(rest, [JAR[0], JAR[1] + 1.2, JAR[2]], 0.8) : member ? towards(rest, [member.at[0], member.at[1] + 6, member.at[2]], ATTEND) : rest;
        this.head = stride(this.head, wanted, dt, GAIT);
        // freed: the island comes apart from its edges in, toward where you stand
        if (this.freeing !== undefined) {
            this.freeing += dt;
            this.cells.setChaos(freed(this.freeing), grown([0, 0, 18]), 0);
        }
        this.cells.update(dt);
        this.lampTold(dt);
    };

    /** The told beat's light, in the room's units grown to the world's. */
    private lampTold = (dt: number) => {
        const told = this.told;
        let shape: BeamShape | undefined;
        if (told) {
            told.seconds += dt;
            const phase = toldPhase(told.kind, told.seconds);
            if (phase === undefined) this.told = undefined;
            else {
                // a still frame, held for as long as it lasts, for those who ask for less motion
                const shown = this.props.settings.reducedMotion ? 0.5 : phase;
                const raw = told.kind === 'sweep' ? sweepShaft(shown) : diveShaft(shown, safehouseRig(0).position);
                shape = {
                    ...raw,
                    apex: grown(raw.apex),
                    tip: grown(raw.tip),
                    radius: raw.radius * SAFEHOUSE_SCALE
                };
            }
        }
        this.lamp.set(shape, dt);
    };
}

export const createSafehouseRealm = (
    scene: SceneContext,
    shaders: ShaderLibrary,
    voxels: VoxelFactory,
    settings: Settings,
    random?: Random,
    make?: Make
    // eslint-disable-next-line no-restricted-syntax -- a create/serve function or static create makes the instance it returns
) => new SafehouseRealm({ scene, shaders, voxels, random, settings, make });
