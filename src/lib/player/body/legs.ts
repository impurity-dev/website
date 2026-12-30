/**
 * Your legs, seen only when they do something: a knee tucked up over a vault, both up in a leap,
 * a crouch on landing, a leg out ahead in a slide, a knee up on a climb, dangling as you fall;
 * and at your feet when you look down. Pure: what the legs are doing and how far into it in,
 * where each part of each leg is in the view out. The legs' moves are a machine (`LegActor`), as
 * the arms' acts are (`acts.ts`).
 *
 * A pose is laid out in the body's space (from the eyes: `x` right, `y` up, `z` ahead along the
 * ground), each leg by its hip, its foot, which way its knee bends and which way its toes point;
 * the knee is found from the bones' lengths. The body's space is the view's: the legs are posed
 * where they are to be seen, whichever way the head is turned (turned with it, they fill the view
 * from below as you look down).
 */
import { State, StateMachine, statesOf, type Handlers } from '#lib/core/machine/state-machine';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { SHIN, THIGH, type Side } from './model';
import { ARM_VOXEL, onArm, type ArmPose } from './pose';
import { clamp01, smooth } from '#lib/engine/math/ease';

export const LEG_MOVES = ['hop', 'vault', 'leap', 'drop', 'slide', 'climb', 'swing', 'fall'] as const;
export type LegMoveName = (typeof LEG_MOVES)[number];

/**
 * Seconds each lasts unless told otherwise (a move may be given its own time, and is played
 * faster or slower to fit); falling lasts until the fall is over (and the legs are hidden).
 */
export const LEG_LASTS: Record<LegMoveName, number> = {
    hop: 0.9,
    vault: 0.7,
    leap: 0.9,
    drop: 1,
    slide: 0.9,
    climb: 1,
    swing: 1.6,
    fall: 30
};

/** One leg: its hip, its foot (the ankle), which way the knee goes, which way the toes point. */
export type Stance = {
    hip: Vec3Tuple;
    foot: Vec3Tuple;
    knee: Vec3Tuple;
    toe: Vec3Tuple;
    /** Which way the top of the foot faces, where it is not simply back up the shin (the fall). */
    top?: Vec3Tuple;
};

/** Each part of a leg, placed as the arms' are. */
export type LegParts = { thigh: ArmPose; shin: ArmPose; boot: ArmPose };

const add = (a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (v: Vec3Tuple, f: number): Vec3Tuple => [v[0] * f, v[1] * f, v[2] * f];
const dot = (a: Vec3Tuple, b: Vec3Tuple) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (v: Vec3Tuple) => scale(v, 1 / (Math.hypot(...v) || 1));
const cross = (a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a: Vec3Tuple, b: Vec3Tuple, t: number) => add(scale(a, 1 - t), scale(b, t));

/** The bones, in the view's units. */
export const BONES = { thigh: THIGH * ARM_VOXEL, shin: SHIN * ARM_VOXEL } as const;

/** Stances of a right leg (the left is mirrored across). */
const right = (hip: Vec3Tuple, foot: Vec3Tuple, knee: Vec3Tuple, toe: Vec3Tuple = [0, 0, 1]) => ({
    hip,
    foot,
    knee,
    toe
});

export const STANCES = {
    /** Standing under you, out of sight unless you look down. */
    rest: right([0.2, -1.15, 0], [0.22, -2.55, 0.25], [0, 0, 1]),
    /** Tucked up: the knee high, in at the bottom of the view. */
    tuck: right([0.16, -0.62, 0.2], [0.12, -1.15, 1.1], [0, 1, 0.3], [0, -0.4, 1]),
    /** Trailing behind, over the top of a vault. */
    trail: right([0.2, -0.85, 0.05], [0.3, -1.3, -0.75], [0, -0.2, 1], [0, -1, -0.3]),
    /** Down ahead to land. */
    reaching: right([0.2, -0.75, 0], [0.24, -1.35, 0.95], [0, 0.6, 1], [0, -0.1, 1]),
    /** A hard landing: crouched deep, knees up in front. */
    crouch: right([0.14, -0.45, 0.1], [0.16, -0.95, 1.3], [0, 1, 0.4], [0, -0.3, 1]),
    /** Out ahead along the ground, toes up, sliding. */
    slide: right([0.18, -0.75, 0], [0.24, -0.72, 1.42], [0, 1, 0], [0, 0.6, 1]),
    /** Folded under, as the other slides. */
    fold: right([0.2, -0.85, 0], [0.32, -1.05, -0.55], [0.4, -0.2, 1], [0, -0.5, -1]),
    /** A knee up, a boot set on the step ahead. */
    step: right([0.18, -0.68, 0.2], [0.16, -1.1, 1.15], [0, 1, 0.3], [0, -0.2, 1]),
    /** Swung out ahead under the wire, knees a little bent. */
    fore: right([0.18, -0.72, 0.05], [0.22, -0.7, 1.38], [0, 1, 0.1], [0, 0.5, 1]),
    /** Hanging as you fall. */
    dangle: right([0.2, -0.9, 0.1], [0.26, -2.1, 0.55], [0, 0.3, 1], [0, -0.6, 1]),
    /** In the fall, looking down: the boots out ahead and low in the view, with the wind in them. */
    tumbling: {
        ...right([0.18, -0.72, 0.05], [0.2, -0.42, 1.15], [0.35, -0.7, 0.1], [0, 0.3, 1]),
        // toes away down toward the maw, the top of the foot (its laces) up to you
        top: [0, 1, -0.2] as Vec3Tuple
    }
} as const satisfies Record<string, Stance>;

const mirrored = (s: Stance): Stance => {
    const flip = (v: Vec3Tuple): Vec3Tuple => [-v[0], v[1], v[2]];
    return {
        hip: flip(s.hip),
        foot: flip(s.foot),
        knee: flip(s.knee),
        toe: flip(s.toe),
        top: s.top && flip(s.top)
    };
};

const blendStance = (a: Stance, b: Stance, t: number): Stance => ({
    hip: mix(a.hip, b.hip, t),
    foot: mix(a.foot, b.foot, t),
    knee: unit(mix(a.knee, b.knee, t)),
    toe: unit(mix(a.toe, b.toe, t)),
    // a foot with a top of its own (the fall's) blends to it from where the other's top was
    top: a.top || b.top ? unit(mix(topOf(a), topOf(b), t)) : undefined
});

/** Up by `rise`, held, and down from `fall` (shares of the move). */
const held = (u: number, rise: number, fall: number) => Math.min(smooth(u / rise), 1 - smooth((u - fall) / (1 - fall)));
const bump = (u: number) => (u <= 0 || u >= 1 ? 0 : Math.sin(Math.PI * u));

/** Through stances in turn: each `[at, stance]` reached at that share of the move, from rest. */
const through = (u: number, keys: readonly (readonly [number, Stance])[]): Stance => {
    const all: (readonly [number, Stance])[] = [[0, STANCES.rest], ...keys, [1, STANCES.rest]];
    for (let i = 1; i < all.length; i++) {
        const [[a, from], [b, to]] = [all[i - 1], all[i]];
        if (u <= b) return blendStance(from, to, smooth((u - a) / (b - a || 1)));
    }
    return STANCES.rest;
};

/** What each leg does, a right leg's way, `u` of the way into a move (and `t` seconds in). */
const stances = (name: LegMoveName, u: number, t: number): { left: Stance; right: Stance } => {
    const { rest, tuck, trail, reaching, crouch, slide, step, fore, dangle, tumbling } = STANCES;
    switch (name) {
        // up off both feet and on, both knees tucked together, then both boots down ahead to land (never one leg to a side)
        case 'hop': {
            const keys = [
                [0.22, tuck],
                [0.55, tuck],
                [0.8, reaching]
            ] as const;
            return { right: through(u, keys), left: through(u, keys) };
        }
        // the right knee tucks up over it, the left trails
        case 'vault':
            return {
                right: through(u, [
                    [0.25, tuck],
                    [0.6, tuck]
                ]),
                left: through(u, [
                    [0.3, trail],
                    [0.65, trail]
                ])
            };
        // both knees up, then down ahead to land
        case 'leap': {
            const keys = [
                [0.2, tuck],
                [0.55, tuck],
                [0.8, reaching]
            ] as const;
            return { right: through(u, keys), left: through(Math.max(0, u - 0.04), keys) };
        }
        // tucked as you go off, and a deep crouch as you land
        case 'drop': {
            const keys = [
                [0.2, tuck],
                [0.4, reaching],
                [0.55, crouch],
                [0.75, crouch]
            ] as const;
            return { right: through(u, keys), left: through(u, keys) };
        }
        // both out ahead along the ground together, toes up, Mirror's Edge
        case 'slide': {
            const k = held(u, 0.18, 0.75);
            return { right: blendStance(rest, slide, k), left: blendStance(rest, slide, k) };
        }
        // a knee up and a boot down, one then the other
        case 'climb':
            return {
                right: blendStance(rest, step, bump(u / 0.55)),
                left: blendStance(rest, step, bump((u - 0.42) / 0.58))
            };
        // up off the ground to the wire, swung out ahead through the bottom of the arc, back, and
        // down ahead to land
        case 'swing': {
            const keys = [
                [0.1, tuck],
                [0.45, fore],
                [0.72, dangle],
                [0.9, reaching]
            ] as const;
            return { right: through(u, keys), left: through(Math.max(0, u - 0.05), keys) };
        }
        // hanging, kicking slowly
        case 'fall': {
            const k = smooth(t / 0.5);
            const kick = (phase: number): Stance => {
                const s = Math.sin(t * 2.6 + phase);
                return { ...tumbling, foot: add(tumbling.foot, [0, 0.1 * s, 0.1 * s]) };
            };
            return { right: blendStance(rest, kick(0), k), left: blendStance(rest, kick(2.2), k) };
        }
    }
};

/** A move of the legs, and its time. */
export type LegBody = { move?: { name: LegMoveName; t: number } };

/** The knee, from the hip and the foot and which way it bends, the bones held to their lengths. */
export const kneeOf = ({ hip, foot, knee }: Stance): Vec3Tuple => {
    const { thigh: a, shin: b } = BONES;
    const span = sub(foot, hip);
    // never further than the leg reaches
    const long = Math.min(Math.hypot(...span), a + b - 1e-4);
    const along = unit(span);
    const out = unit(sub(knee, scale(along, dot(knee, along))));
    const x = (a * a - b * b + long * long) / (2 * long);
    const h = Math.sqrt(Math.max(0, a * a - x * x));
    return add(hip, add(scale(along, x), scale(out, h)));
};

/** Square axes from which way a part runs (`z`) and which way its front faces (`y`). */
const aimed = (origin: Vec3Tuple, ahead: Vec3Tuple, front: Vec3Tuple): ArmPose => {
    const z = unit(ahead);
    const y = unit(sub(front, scale(z, dot(front, z))));
    return { origin, x: cross(y, z), y, z };
};

/**
 * Which way the top of the foot faces: back up the shin. A foot pointed straight along the shin
 * (falling) has no such side, and the frame would flip about as the knee moved (the boot turned
 * over, its sole to you), so its top then faces up.
 */
const topOfFoot = (toe: Vec3Tuple, upShin: Vec3Tuple): Vec3Tuple => (Math.abs(dot(unit(toe), unit(upShin))) > 0.8 ? [0, 1, 0] : upShin);

/** Which way the top of a stance's foot faces. */
const topOf = (s: Stance): Vec3Tuple => s.top ?? topOfFoot(s.toe, sub(kneeOf(s), s.foot));

const parts = (s: Stance): LegParts => {
    const knee = kneeOf(s);
    // the foot where the shin ends, whatever was asked of it (the bones keep their length)
    const foot = add(knee, scale(unit(sub(s.foot, knee)), BONES.shin));
    return {
        thigh: aimed(s.hip, sub(knee, s.hip), s.knee),
        shin: aimed(knee, sub(foot, knee), s.knee),
        boot: aimed(foot, s.toe, s.top ?? topOfFoot(s.toe, sub(knee, foot)))
    };
};

/** Each part of one leg, in the view. */
export const legPose = (side: Side, body: LegBody, reduced = false): LegParts => {
    let stance: Stance = STANCES.rest;
    if (body.move && !reduced) {
        const { name, t } = body.move;
        const u = clamp01(t / LEG_LASTS[name]);
        stance = stances(name, u, t)[side];
    }
    return parts(side === 'left' ? mirrored(stance) : stance);
};

/**
 * The legs as seen with the head turned `away` radians off the way the body faces (positive: to the left): they stay
 * where the body is, so they swing round to the right of the view, and out of it as you look back (owner, 2026-12-28:
 * the slide must not turn the feet with the head). Turned about the eyes' upright; the lengths are kept.
 */
export const turnedAway = (leg: LegParts, away: number): LegParts => {
    if (!away) return leg;
    const [sin, cos] = [Math.sin(away), Math.cos(away)];
    const turn = ([x, y, z]: Vec3Tuple): Vec3Tuple => [x * cos + z * sin, y, -x * sin + z * cos];
    const part = (p: ArmPose): ArmPose => ({ origin: turn(p.origin), x: turn(p.x), y: turn(p.y), z: turn(p.z) });
    return { thigh: part(leg.thigh), shin: part(leg.shin), boot: part(leg.boot) };
};

/**
 * Whether a leg is drawn: only in a move (the fall's too: the legs hang below the view, kicking),
 * and on the view. Never standing: looking down, the legs under the eyes only fill the view.
 */
export const legShown = (leg: LegParts, body: LegBody, fov: number, aspect: number) => !!body.move && legSeen(leg, fov, aspect);

/** Whether any of a leg is in front of the eyes and on the view (a lens `fov` high, `aspect` wide). */
export const legSeen = (leg: LegParts, fov: number, aspect: number): boolean => {
    const t = Math.tan(fov / 2);
    const points: Vec3Tuple[] = [leg.thigh.origin, leg.shin.origin, onArm(leg.shin, [0, 0, SHIN / 2]), leg.boot.origin, onArm(leg.boot, [0, 0, 22])];
    return points.some(([x, y, z]) => z > 0.05 && Math.abs(y / z) < t && Math.abs(x / z) < t * aspect);
};

/** What the legs are doing: nothing, or a move. */
type LegState = 'still' | LegMoveName;

type LegInput = { type: 'move'; name: LegMoveName; seconds?: number } | { type: 'tick'; dt: number } | { type: 'clear' };

/**
 * How far into a move (a share of it) before another may cut it off: sooner and the first is
 * never seen (a drop straight after a vault). The fall cuts anything off at once.
 */
export const LEG_HOLD = 0.4;

/** Where the move under way is. */
type LegPace = {
    time: number;
    /** Seconds the move under way lasts. */
    lasts: number;
    /** Asked for while the move now was too new to cut off, and its time. */
    waiting: { name: LegMoveName; seconds: number } | undefined;
    /** Begun since last asked. */
    begun: { name: LegMoveName; seconds: number } | undefined;
};

type LegMoveStateProps = { name: LegState; pace: LegPace };

/** One state of the legs: still, or doing a move. */
class LegMoveState extends State<LegState, LegInput> {
    readonly to: readonly LegState[] = ['still', ...LEG_MOVES];
    override on: Handlers<LegState, LegInput>;

    constructor(private readonly props: LegMoveStateProps) {
        super();
        const { name, pace } = props;
        const held = () => name !== 'still' && pace.time < pace.lasts * LEG_HOLD;
        this.on = {
            move: (e) => {
                const seconds = e.seconds ?? LEG_LASTS[e.name];
                if (e.name !== 'fall' && held()) return void (pace.waiting = { name: e.name, seconds });
                pace.waiting = undefined;
                pace.lasts = seconds;
                return e.name;
            },
            clear: () => {
                pace.waiting = undefined;
                return name === 'still' ? undefined : 'still';
            },
            tick: (e) => {
                pace.time += e.dt;
                if (name === 'still') return;
                if (pace.waiting && !held()) {
                    const next = pace.waiting;
                    pace.waiting = undefined;
                    pace.lasts = next.seconds;
                    return next.name;
                }
                return pace.time >= pace.lasts ? 'still' : undefined;
            }
        };
    }

    override enter() {
        const { name, pace } = this.props;
        pace.time = 0;
        if (name !== 'still') pace.begun = { name, seconds: pace.lasts };
    }
}

type LegMovesMachineProps = { pace: LegPace };

/** What the legs are doing, as a machine. */
class LegMovesMachine extends StateMachine<LegState, LegInput> {
    constructor(props: LegMovesMachineProps) {
        super({ id: 'leg-moves', initial: 'still', states: statesOf(['still', ...LEG_MOVES], (name) => new LegMoveState({ name, pace: props.pace })) });
    }
}

/**
 * The legs' moves, a machine: `still` and a state per move; each runs its time and is over. A
 * move asked for too soon after another waits (the latest asked) until the first is far enough
 * in. Each move is told once as it begins, for the arms to go with it.
 */
export class LegActor {
    readonly machine: LegMovesMachine;
    private readonly pace: LegPace = { time: 0, lasts: 0, waiting: undefined, begun: undefined };

    constructor() {
        this.machine = new LegMovesMachine({ pace: this.pace });
        this.machine.start();
        this.pace.begun = undefined;
    }

    get state() {
        return this.machine.state;
    }

    /**
     * Do a move, taking `seconds` (its usual time unless said): now, or once the one under way is
     * far enough in (the same again starts over).
     */
    move = (name: LegMoveName, seconds?: number) => void this.machine.send({ type: 'move', name, seconds });

    clear = () => {
        this.machine.send({ type: 'clear' });
        this.pace.begun = undefined;
    };

    /** The move begun since last asked, and its time, if any; asking clears it. */
    began = (): { name: LegMoveName; seconds: number } | undefined => {
        const begun = this.pace.begun;
        this.pace.begun = undefined;
        return begun;
    };

    /** Time passes; the move now, if any, its time put on the move's usual timeline. */
    step = (dt: number): LegBody['move'] => {
        this.machine.send({ type: 'tick', dt });
        const state = this.machine.state;
        if (state === 'still') return undefined;
        return { name: state, t: (this.pace.time * LEG_LASTS[state]) / (this.pace.lasts || 1) };
    };
}
