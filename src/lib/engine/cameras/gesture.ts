/**
 * What the head does when something typed has no walk of its own: it leans in to take a thing,
 * sweeps to see what is here, ducks, or is jolted. With no body drawn, this is how a typed
 * action is seen to be done. Pure: a name and a time in, a movement of the head out.
 */
import { State, StateMachine, statesOf, type Handlers } from '#lib/core/state-machine';
import type { Pose } from './director';
import { bearing, looking } from './head';
import type { Vec3Tuple } from '#lib/engine/shared/math';

export const GESTURES = [
    'take',
    'sweep',
    'work',
    'solved',
    'dodge',
    'jolt',
    'shake',
    'crouch',
    // framed moments of the journey: how the head meets a beat, never a jump, none under less motion
    'rise',
    'dive',
    'stare',
    'first',
    'tower',
    'kill'
] as const;
export type GestureName = (typeof GESTURES)[number];

/** A movement of the head: turns in radians, steps as shares of the height of the eyes. */
export type Motion = { yaw: number; pitch: number; ahead: number; across: number; rise: number };

const STILL: Motion = { yaw: 0, pitch: 0, ahead: 0, across: 0, rise: 0 };

/** Seconds each lasts. A crouch is held until the feet set off or something else is done. */
export const LASTS: Record<GestureName, number> = {
    take: 1.4,
    sweep: 2,
    work: 0.7,
    solved: 1.8,
    dodge: 0.9,
    jolt: 0.8,
    shake: 0.35,
    crouch: Infinity,
    rise: 2.4,
    dive: 1.3,
    stare: 2.6,
    first: 2,
    tower: 3,
    kill: 1.6
};

/** The framed moments of the journey (a lift rising, a drone's dive, an eye turning, a ward's first sight, the tower). */
export const FRAMED: readonly GestureName[] = ['rise', 'dive', 'stare', 'first', 'tower', 'kill'];
/** Seconds to get down into a crouch, and to get up out of it. */
const DOWN = 0.35;
/** What is left of a movement where less motion is asked for. */
export const REDUCED = 0.3;

/** Out and back, from 0 through 1 to 0. */
const bump = (u: number) => Math.sin(Math.PI * Math.min(1, Math.max(0, u)));

/** The movement `t` seconds into a gesture. */
export const sample = (name: GestureName, t: number): Motion => {
    if (t < 0 || t >= LASTS[name]) return STILL;
    if (name === 'crouch') {
        const k = Math.min(1, t / DOWN);
        const down = k * k * (3 - 2 * k);
        return { ...STILL, rise: -0.42 * down, pitch: 0.05 * down };
    }
    const u = t / LASTS[name];
    const b = bump(u);
    switch (name) {
        // lean in and down to it, and back
        case 'take':
            return { ...STILL, ahead: 0.4 * b, rise: -0.2 * b, pitch: -0.3 * b };
        // one way, then the other, taking it all in
        case 'sweep':
            return { ...STILL, yaw: Math.sin(u * Math.PI * 2) * 0.5 * b, pitch: -0.05 * b };
        // bent to the machine for a moment
        case 'work':
            return { ...STILL, ahead: 0.09 * b, pitch: -0.11 * b };
        // the chin comes up as the way does
        case 'solved':
            return { ...STILL, rise: 0.1 * b, pitch: 0.2 * b };
        // down and to the side, out from under it
        case 'dodge':
            return { ...STILL, across: 0.45 * b, rise: -0.3 * b, yaw: -0.12 * b };
        // thrown back, shaken
        case 'jolt': {
            const fade = (1 - u) ** 2;
            return {
                ...STILL,
                ahead: -0.3 * b,
                yaw: Math.sin(u * 30) * 0.07 * fade,
                pitch: Math.sin(u * 23) * 0.05 * fade
            };
        }
        // a lift rising: the chin comes up with it, the eyes a little higher
        case 'rise':
            return { ...STILL, pitch: 0.18 * b, rise: 0.06 * b };
        // a drone coming down on you: down and in, as from a blow about to land
        case 'dive':
            return { ...STILL, pitch: -0.2 * b, rise: -0.18 * b, ahead: -0.1 * b };
        // an eye turning to you: the head slowly turns to meet it and holds
        case 'stare':
            return { ...STILL, yaw: 0.22 * b, pitch: 0.08 * b };
        // a ward in sight for the first time: a step in, the chin up
        case 'first':
            return { ...STILL, ahead: 0.15 * b, pitch: 0.12 * b };
        // the tower: a long look up it
        case 'tower':
            return { ...STILL, pitch: 0.32 * b, rise: 0.04 * b };
        // a kill: the head holds on it, a slow tip down to watch it fall, then lets go
        case 'kill':
            return { ...STILL, pitch: -0.14 * b, yaw: 0.06 * b, ahead: 0.04 * b };
        // coming down hard: a quick shudder that dies at once, the knees taking it
        case 'shake': {
            const fade = (1 - u) ** 3;
            return {
                ...STILL,
                rise: -0.06 * b,
                yaw: Math.sin(u * 47) * 0.025 * fade,
                pitch: Math.sin(u * 61) * 0.03 * fade - 0.02 * b
            };
        }
    }
};

/** A pose moved by a gesture, for eyes `height` above the ground. */
export const moved = (pose: Pose, motion: Motion, height: number): Pose => {
    const { yaw, pitch, reach } = bearing(pose);
    const [fx, fz] = [Math.cos(yaw), Math.sin(yaw)];
    const ahead = motion.ahead * height;
    const across = motion.across * height;
    const position: Vec3Tuple = [pose.position[0] + fx * ahead + fz * across, pose.position[1] + motion.rise * height, pose.position[2] + fz * ahead - fx * across];
    return looking(position, yaw + motion.yaw, pitch + motion.pitch, reach);
};

/** What the head is doing: nothing, a gesture, or (a crouch let go) getting up out of it. */
type Posture = 'still' | GestureName | 'rising';

type PostureInput =
    /** Do a gesture, whatever was being done. */
    | { type: 'act'; gesture: GestureName }
    /** The feet have set off: up out of a crouch. */
    | { type: 'release' }
    /** Time passes. */
    | { type: 'tick'; dt: number }
    /** Nothing, now. */
    | { type: 'clear' };

/** Seconds in the state now. */
type Held = { time: number };

/** One state of the head: still, a gesture, or rising out of a crouch. Any may be cut off by a gesture of its own, or let go. */
class PostureState extends State<Posture, PostureInput> {
    readonly to: readonly Posture[] = ['still', ...GESTURES, 'rising'];
    override on: Handlers<Posture, PostureInput>;

    constructor(private readonly props: { name: Posture; held: Held }) {
        super();
        const { name, held } = props;
        this.on = {
            act: (e) => e.gesture,
            clear: () => (name === 'still' ? undefined : 'still'),
            release: () => (name === 'crouch' ? 'rising' : undefined),
            tick: (e) => {
                held.time += e.dt;
                if (name === 'still') return;
                if (name === 'rising') return held.time >= DOWN ? 'still' : undefined;
                return held.time >= LASTS[name] ? 'still' : undefined;
            }
        };
    }

    override enter() {
        this.props.held.time = 0;
    }
}

/** The posture of the head, as a machine. */
class PostureMachine extends StateMachine<Posture, PostureInput> {
    constructor(held: Held) {
        super({ id: 'posture', initial: 'still', states: statesOf<Posture, PostureState>(['still', ...GESTURES, 'rising'], (name) => new PostureState({ name, held })) });
    }
}

/**
 * The visual state of the head, a machine: `still`, a state for each gesture, and `rising` out of
 * a crouch. What moves it is an event (act, release, tick, clear), so anything that happens in
 * the world can be a cue for one by sending `act`; the pose is sampled from the state and how
 * long it has lasted.
 */
export class HeadActor {
    readonly machine: PostureMachine;
    /** Seconds in the state now. */
    private readonly held = { time: 0 };

    constructor() {
        this.machine = new PostureMachine(this.held);
        this.machine.start();
    }

    /** The gesture being made, if any (none while getting up out of a crouch). */
    get name(): GestureName | undefined {
        const state = this.machine.state;
        return state === 'still' || state === 'rising' ? undefined : state;
    }

    start = (gesture: GestureName) => void this.machine.send({ type: 'act', gesture });

    /** The feet have set off: up out of a crouch. */
    release = () => void this.machine.send({ type: 'release' });

    clear = () => void this.machine.send({ type: 'clear' });

    step = (dt: number, reduced = false): Motion => {
        // the motion is that of the moment before the tick ends it, so a gesture's last frame is seen
        this.machine.send({ type: 'tick', dt });
        const state = this.machine.state;
        let motion = STILL;
        if (state === 'rising') {
            const left = Math.max(0, 1 - this.held.time / DOWN);
            const down = sample('crouch', DOWN);
            motion = { ...STILL, rise: down.rise * left, pitch: down.pitch * left };
        } else if (state !== 'still') motion = sample(state, this.held.time);
        if (!reduced) return motion;
        // a framed moment is not made under less motion
        if (state !== 'still' && state !== 'rising' && FRAMED.includes(state)) return STILL;
        return Object.fromEntries(Object.entries(motion).map(([key, value]) => [key, value * REDUCED])) as Motion;
    };
}
