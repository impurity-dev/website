/**
 * FOUR NINES from inside, drawn in the city: its room is built into the arcade's building on the
 * street (the frame says where), so you walk in and out of it with no change of world. It
 * never turns: the anger lives outside. The feet are walked by whoever hosts the world.
 */
import { construct, type Make } from '#lib/core/make';
import { Lifecycle } from '#lib/core/lifecycle';
import type { SceneContext } from '@babylonjs/lite';
import type { Rgb } from '#lib/content/locations';
import { PaneGlass } from '#lib/engine/effects/glass';
import { NeonSigns } from '#lib/engine/effects/neon';
import type { Spot as Lamp } from '#lib/engine/effects/spotlights';
import { Turn } from '#lib/engine/effects/turn';
import type { Sight } from '#lib/engine/scene/realm';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { Vec3Tuple } from '#lib/engine/shared/math';
import { FigureSwarm } from '#lib/engine/voxels/jointed-figures';
import { LatticeSkin } from '#lib/engine/voxels/lattice-skin';
import type { VoxelFactory } from '#lib/engine/voxels/factory';
import { packBlocks, type Frame } from '#lib/engine/voxels/town';
import { posedFigure, posedStances } from '#lib/engine/voxels/person';
import { arcadeBlocks, PEOPLE } from '#lib/visit/arcade/room/interior';
import { HALL, RAIL, ROOM, SPOTS, STANDS, THINGS, findThing, type Spot } from '#lib/visit/arcade/room/room';
import { driversAt, DRIVERS, Karts } from '#lib/visit/arcade/cabinets/karts';
import { lampsAt } from './lights';
import { movers } from './motion';
import { WASH } from './theme';
import { Track } from '#lib/visit/arcade/cabinets/track';
import { ConfettiEmitter } from './confetti';
import { Scoreboard } from '#lib/visit/arcade/cabinets/scoreboard';
import { WIDTH, middleAt } from '#lib/visit/arcade/cabinets/course';
import { NEON_SIGNS, signStates } from './signs';
import { PANES, paneMatrices } from './panes';
import { CabinetScreens } from './screens';
import type { Settings } from '#lib/core/settings';

/** The room's own light while calm, which is always: its neon's base colour. */
const NEON: Rgb = WASH;

/** How much of the night's light the room gives up for its own lamps: it is indoors. */
export const ROOM_DIM = 0.45;

/** The glass rail along the deck over the track, in the room's measures: middle and size. */
export const HALL_GLASS = RAIL;

/** A point of the world in the room's own measures (the frame's axes are at right angles). */
export const inRoomOf = (frame: Frame, [x, y, z]: Vec3Tuple): Vec3Tuple => {
    const [ox, oy, oz] = frame.at([0, 0, 0]);
    const [dx, dz] = [x - ox, z - oz];
    return [dx * frame.x[0] + dz * frame.x[2], y - oy, dx * frame.z[0] + dz * frame.z[2]];
};

/**
 * How far under the room's roof a point is, 0 to 1: its air is clear (no fog) only once you are
 * in or at its doors; from the street, far off, it is seen through the street's fog as the rest is.
 */
export const shelterOf = ([x, , z]: Vec3Tuple) => {
    const d = Math.hypot(Math.max(ROOM.left - x, 0, x - ROOM.right), Math.max(ROOM.front - z, 0, z - ROOM.back));
    const t = Math.min(Math.max((d - 6) / 40, 0), 1);
    return 1 - t * t * (3 - 2 * t);
};

/** The skins' `clear`: above one half is indoors (its palette); the fog thins as it rises to 1. */
export const clearOf = (shelter: number) => 0.51 + 0.49 * shelter;

/** Whether a point (in the room's measures) is inside the room. */
export const isInside = ([x, y, z]: Vec3Tuple) => x > ROOM.left && x < ROOM.right && z > ROOM.front && z < ROOM.back && y < ROOM.ceiling;

/** The spot nearest a point of the room's floor. */
export const spotNear = ([x, , z]: Vec3Tuple): Spot => {
    const off = (s: Spot) => Math.hypot(STANDS[s].feet[0] - x, STANDS[s].feet[2] - z);
    return SPOTS.reduce((best, s) => (off(s) < off(best) ? s : best));
};

/**
 * How far past its walls, and over its ceiling, no rain falls: only a drop's middle is judged,
 * so a streak just outside would poke in, and one above would show through the ceiling.
 */
const DRY = { side: 1.5, over: 50 } as const;

/** The room, as the rain knows it (in the world). */
export const roomRoof = (frame: Frame) => {
    const middle = frame.at([0, 0, (ROOM.front + ROOM.back) / 2]);
    const top = frame.at([0, ROOM.ceiling + DRY.over, 0])[1];
    return {
        at: [middle[0], middle[2]] as [number, number],
        axis: [frame.z[0], frame.z[2]] as [number, number],
        along: (ROOM.back - ROOM.front) / 2 + DRY.side,
        across: HALL.half + DRY.side,
        top
    };
};

/** What the arcade is made from. */
export type ArcadeSetProps = {
    scene: SceneContext;
    shaders: ShaderLibrary;
    /** The voxel mesh maker of this engine. */
    voxels: VoxelFactory;
    /** Makes the parts this builds for itself; the default calls `new`. */
    make?: Make;
    frame: Frame;
    /** What the visitor asked of the page. */
    settings: Settings;
    /** Told as a kart makes a lap (the sound answers it). */
    onLap?: (lap: { kart: number }) => void;
};

export class ArcadeSet extends Lifecycle {
    protected readonly make: Make;
    /** The ward it lies beside: drawn only while that ward is near. */
    readonly ward = 'harbour';
    readonly airAt: Vec3Tuple;
    private readonly frame: Frame;
    private readonly skin: LatticeSkin;
    private readonly people: FigureSwarm;
    private time = 0;
    /** Less motion asked for: its people hold still. */
    private readonly still: boolean;
    private readonly screens: CabinetScreens;
    private readonly karts: Karts;
    private readonly confetti: ConfettiEmitter;
    private readonly board: Scoreboard;
    private readonly drivers: FigureSwarm;
    private readonly glass: PaneGlass;
    private readonly neon: NeonSigns;
    private flash = 0;
    private committed = 0;
    /** The loop in the back hall: its cluster is told what is done in the gokarts spot. */
    private readonly moving: LatticeSkin;
    readonly track: InstanceType<typeof Track>;
    private eyes: Vec3Tuple = [0, 0, -1];
    private shown = false;

    constructor(private readonly props: ArcadeSetProps) {
        super();
        this.make = props.make ?? construct;
        this.track = this.make(Track);
        const { scene, shaders, voxels, frame, onLap } = props;
        this.frame = frame;
        this.still = props.settings.reducedMotion;
        this.airAt = frame.at([0, 0, 0]);
        this.skin = this.make(LatticeSkin, {
            scene,
            shaders,
            voxelManager: voxels,
            cells: packBlocks(arcadeBlocks(), frame),
            accent: NEON,
            calm: NEON,
            name: 'arcade-room',
            shader: 'town',
            sway: 0
        });
        // what moves in it (the claw, the pinballs' balls, the mirror ball): cubes put right every frame
        this.moving = this.make(LatticeSkin, {
            scene,
            shaders,
            voxelManager: voxels,
            cells: packBlocks(movers(0), frame),
            accent: NEON,
            calm: NEON,
            name: 'arcade-moving',
            shader: 'town',
            sway: 0
        });
        this.people = this.make(FigureSwarm, {
            make: this.make,
            scene,
            shaders,
            voxels,
            name: 'arcade-people',
            figures: PEOPLE.map(posedFigure),
            stances: posedStances(PEOPLE, frame, 0),
            accent: NEON,
            calm: NEON
        });
        const calm = this.make(Turn, { origin: [0, 0, 0] });
        calm.set('calm');
        this.skin.setTurn(calm);
        // under a roof: no fog on it, no mist, no banks
        for (const indoors of [this.skin, this.moving, this.people.skin]) indoors.setIndoors(clearOf(0));
        this.moving.setTurn(calm);
        this.people.skin.setTurn(calm);
        this.screens = this.make(CabinetScreens, { scene, shaders, frame });
        this.confetti = this.make(ConfettiEmitter, {
            make: this.make,
            scene,
            shaders,
            floor: frame.at([0, -HALL.pit, 0])[1]
        });
        this.board = this.make(Scoreboard, { scene, shaders, frame });
        this.karts = this.make(Karts, {
            scene,
            shaders,
            frame,
            onLap: (lap) => {
                this.cannons();
                onLap?.(lap);
            }
        });
        this.own(this.confetti);
        this.own(this.board);
        this.glass = this.make(PaneGlass, {
            scene,
            shaders,
            name: 'arcade-glass',
            count: PANES.length
        });
        this.glass.setCalm(true);
        this.drivers = this.make(FigureSwarm, {
            make: this.make,
            scene,
            shaders,
            voxels,
            name: 'arcade-drivers',
            figures: DRIVERS.map(posedFigure),
            stances: posedStances(driversAt(this.track.snapshot()), frame, 0),
            accent: NEON,
            calm: NEON
        });
        this.drivers.skin.setTurn(calm);
        this.drivers.skin.setIndoors(clearOf(0));
        this.neon = this.make(NeonSigns, {
            scene,
            shaders,
            name: 'arcade-signs',
            signs: NEON_SIGNS,
            font: { family: 'Noto Sans JP Signs', url: '/fonts/noto-sans-jp-subset.woff2' },
            indoors: true
        });
        this.neon.setIndoors(clearOf(0));
        this.neon.show(signStates(frame));
        this.own(this.neon);
        this.own(this.drivers);
        this.own(this.karts);
        this.own(this.glass);
        this.own(this.skin);
        this.own(this.moving);
        this.own(this.people);
        this.own(this.screens);
    }

    /** None of its skins turn with the city. */
    skins = (): LatticeSkin[] => [];
    /** Built and undone with the city's, but never turned. */
    steady = (): LatticeSkin[] => [this.skin, this.moving, this.people.skin, this.drivers.skin];

    seenFrom = (eye: Vec3Tuple) => {
        this.eyes = inRoomOf(this.frame, eye);
    };

    /** Whether the eyes are in the room. */
    indoors = () => isInside(this.eyes);

    /** No rain falls in the room, seen from inside or from the street. */
    roof = () => roomRoof(this.frame);

    /** A spot or a thing named at the prompt (`arcade:<name>`), for the head to turn to. */
    locate = (what: string): Vec3Tuple | undefined => {
        if (!what.startsWith('arcade:')) return undefined;
        const name = what.slice('arcade:'.length);
        const spot = SPOTS.find((s) => s === name);
        if (spot) {
            if (spot === spotNear(this.eyes)) return undefined;
            const [x, , z] = STANDS[spot].feet;
            return this.frame.at([x, this.eyes[1], z]);
        }
        const thing = findThing(name);
        return thing && this.frame.at(thing.at);
    };

    /** The things at the spot you stand at, so that looking at one offers the command. */
    sights = (): Sight[] => {
        if (!this.indoors()) return [];
        const spot = spotNear(this.eyes);
        return THINGS.filter((t) => t.spot === spot && !t.appears && !t.hidden).map((t) => ({
            key: t.id,
            at: this.frame.at(t.at),
            label: t.id,
            // what it is for: use the changer, play a cabinet, read the scores
            command: `${t.verb ?? 'look'} ${t.id}`
        }));
    };

    /** A cabinet played runs its demo on its screen. */
    acted = ({ verb, thing, detail }: { verb: string; thing: string; detail?: number }) => {
        if (verb === 'play') this.screens.play(thing);
        if (verb === 'use' && thing === 'track') {
            const word = (['kill', 'partition', 'heal', 'retry'] as const)[detail ?? -1];
            if (word) this.track[word]();
        }
    };

    /** The demo's tell: an eye, for a frame, on PACKET RUN. */
    glimpsed = (what: string) => {
        if (what === 'demo') this.screens.glimpse();
    };

    setActive = (active: boolean) => {
        this.skin.setActive(active);
        this.people.skin.setActive(active);
        this.drivers.skin.setActive(active);
        this.karts.setActive(active);
        this.confetti.setActive(active);
        this.board.setActive(active);
        this.glass.setActive(active);
        this.neon.setActive(active);
        if (active) this.glass.place(paneMatrices(this.frame), 1);
        // told again as the city is: a demo running is not cut short
        if (active !== this.shown) this.screens.setActive(active);
        this.shown = active;
    };

    /** A kart made a lap: a cannon each side of the line fires paper up, across the lane. */
    private cannons = () => {
        const { at, forward } = middleAt(0);
        const side: [number, number] = [forward[1], -forward[0]];
        const world = (v: readonly [number, number]): [number, number] => [v[0] * this.frame.x[0] + v[1] * this.frame.z[0], v[0] * this.frame.x[2] + v[1] * this.frame.z[2]];
        for (const sign of [1, -1]) {
            const off = sign * (WIDTH / 2 + 1.6);
            const from = this.frame.at([at[0] + side[0] * off, -HALL.pit + 0.8, at[1] + side[1] * off]);
            this.confetti.fire(from, world([-side[0] * sign, -side[1] * sign]));
        }
    };

    /** The room's lamps this frame: the sixteen of its pool nearest the eyes, in the world. */
    lamps = (): Lamp[] =>
        lampsAt(this.time, this.track.snapshot(), this.flash, this.eyes).map((l) => ({
            ...l,
            at: this.frame.at(l.at)
        }));

    update = (dt: number) => {
        this.track.tick(dt);
        // a lap committed flares the line, and the flare falls away
        const committed = this.track.snapshot().committed;
        if (committed !== this.committed) this.flash = 1;
        this.committed = committed;
        this.flash = Math.max(0, this.flash - dt * 1.4);
        this.karts.show(this.track.snapshot());
        this.board.show(this.track.snapshot());
        this.board.update(dt);
        this.confetti.update(dt);
        this.karts.update(dt);
        this.glass.update(dt);
        this.neon.update(dt);
        const clear = clearOf(shelterOf(this.eyes));
        for (const s of [this.skin, this.moving, this.people.skin, this.drivers.skin]) s.setIndoors(clear);
        this.neon.setIndoors(clear);
        const lamps = this.lamps();
        this.skin.setLamps(lamps, ROOM_DIM);
        this.people.skin.setLamps(lamps, ROOM_DIM);
        this.moving.setLamps(lamps, ROOM_DIM);
        this.moving.setPacked(packBlocks(movers(this.still ? 0 : this.time), this.frame).matrices);
        this.moving.update(dt);
        this.drivers.skin.setLamps(lamps, ROOM_DIM);
        this.drivers.update(dt, posedStances(driversAt(this.track.snapshot()), this.frame, this.still ? 0 : this.time));
        this.skin.update(dt);
        this.time += dt;
        this.people.update(dt, posedStances(PEOPLE, this.frame, this.still ? 0 : this.time));
        this.screens.update(dt);
    };
}
