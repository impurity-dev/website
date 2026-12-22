/**
 * The first walk down the street (owner, 2026-12-21): once, on the way to the arcade, the walk halts at
 * two new alleys. At the first the lamp stutters and a figure with yellow eyes is barely there; at the
 * second the light flashes, the figure is at the back and then, torn, nearer, WINSLOW calls the head to the
 * arcade, and when it comes back the alley is empty and the light steady. A machine of its own, moved
 * by the walker passing a mark and by time; each stop also ends on any typed word, so nothing is locked.
 * Pure, seeded: what it asks of the world is `view`, read each frame.
 */
import { rng } from '#lib/core/data/rng';
import { State, StateMachine, statesOf, type Handlers } from '#lib/core/machine/state-machine';
import { STANDS } from '#lib/visit/street/layout';

/** The seed of the visit's first walk: the same stops, the same flicker, every time. */
export const WALK_SEED = 21;

/** The stands the walk goes by, in the order of the road (`STANDS` has where each is). */
const WALK_MARKS = { stall: 'stall', cafe: 'cafe', first: 'lane1', second: 'lane2' } as const;

/** What the head is turned to at each alley: names of `LOOK_AT`. */
export const WALK_LOOKS = { first: 'lane1', second: 'lane2' } as const;

/**
 * Where WINSLOW's line calls the head for a moment, as the locator names it (`street:arcade`): a glance the
 * head ends of itself, so it comes back to the alley when the line is over (not asked, not a command).
 */
export const DECOY_CALL = 'street:arcade';

/** What WINSLOW says to draw the eye off the second alley: a draft, with no new résumé claim. */
export const DECOY_LINE = 'FOUR NINES is just ahead, and it is open. Eyes on the arcade; there is nothing back there to see.';

/** The beats in which it plays: on the street, before the arcade. */
const WALK_BEATS: readonly string[] = ['roam'];

const NODES = [
    'start',
    'shops',
    'firstStop',
    'firstFlicker',
    'firstEyes',
    'firstRelease',
    'secondStop',
    'secondFlash',
    'secondJump',
    'secondDecoy',
    'secondLookback',
    'secondGone',
    'done'
] as const;
export type WalkNode = (typeof NODES)[number];

/** Which places hold the walker still. */
export const HOLDING: readonly WalkNode[] = ['firstStop', 'firstFlicker', 'firstEyes', 'secondStop', 'secondFlash', 'secondJump', 'secondDecoy', 'secondLookback'];

/** How long (seconds) each timed place lasts. */
export type WalkTimes = {
    firstStop: number;
    firstFlicker: number;
    firstEyes: number;
    firstRelease: number;
    secondStop: number;
    secondFlash: number;
    secondJump: number;
    /** After his line has been said: as long as the head holds a glance (3.5 s), so it is back as this ends. */
    secondDecoy: number;
    secondLookback: number;
    secondGone: number;
};

/** The flicker is over, whatever the seed says, by this long. */
export const FLICKER_MAX = 6;

/** The times a seed gives: the same visit, the same stops. */
export const timesOf = (seed: number): WalkTimes => {
    const random = rng(seed);
    const between = (from: number, to: number) => from + (to - from) * random();
    return {
        firstStop: between(1.4, 2.2),
        firstFlicker: between(3, FLICKER_MAX),
        firstEyes: between(2.8, 3.6),
        firstRelease: 0.8,
        secondStop: between(1.4, 2.2),
        secondFlash: between(1.3, 1.7),
        secondJump: between(1.5, 1.9),
        secondDecoy: between(3.4, 3.6),
        secondLookback: between(1.2, 1.6),
        secondGone: 0.6
    };
};

/** How lit each lamp is: 0 out, 1 an ordinary one, more a flash. */
export type Lamps = readonly [first: number, second: number];
/** How seen the figure is: at the first alley, far in the second, near in the second (0 to 1). */
type Seen = readonly [first: number, far: number, near: number];

/** What the world is asked to do this frame. */
export type WalkView = {
    /** Where the walk is: the looks wait until it is under way, and stay off its stops. */
    node: WalkNode;
    /** The walker stands still. */
    holding: boolean;
    /** What the head is turned to (a name `LOOK_AT` has); none: the walk does not have it. */
    look: string | undefined;
    lamps: Lamps;
    seen: Seen;
    /** How hard the figure's cubes are torn (0 to 1). */
    tear: number;
};

/** The lamps before the walk: the first alley dark, the second lit. */
export const LAMPS_BEFORE: Lamps = [0, 0.85];
/** And after it: the first settled low, the second steady on. */
export const LAMPS_AFTER: Lamps = [0.3, 0.9];
/** A lamp under reduced motion: steady and dim, in place of a stutter. */
const LAMP_STEADY = 0.35;
/** How bright a flash is, and how long it lasts (seconds). */
const FLASH = { power: 1.8, length: 0.35 } as const;
/** How long a beat of the flicker is, and how much of it is lit. */
const FLICKER = { beat: 0.09, lit: 0.45, low: 0.06 } as const;
/** Seconds before the second flash in the jump, where it is dark between. */
const JUMP_DARK = 0.5;
/** Seconds the head takes to come round to an alley or away from it: the figure waits that long to be there, or to go, so it never changes with the head on it. */
export const TURN_LAG = 0.4;

const hash = (n: number) => {
    const h = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return h - Math.floor(h);
};

/** The failing lamp's light `t` seconds in: lit on some beats, nearly out on the rest. */
export const flickerAt = (seed: number, t: number) => (hash(Math.floor(t / FLICKER.beat) + seed * 977) < FLICKER.lit ? 1 : FLICKER.low);

/** What a place asks of the machine: its clock and times, and whether anything is being typed. */
type WalkBody = {
    since: number;
    times: WalkTimes;
    typing: boolean;
    /** WINSLOW has said his line. */
    said: boolean;
    /** His line is waiting to be taken. */
    pending: boolean;
};

type WalkInput =
    /** The walker passed (or reached) a stand, bound for another (none: bound nowhere). */
    | { type: 'passed'; node: string; bound: string | undefined }
    | { type: 'tick'; dt: number }
    /** Any typed word. */
    | { type: 'typed' }
    /** The street's walk is over: the arcade is gone into, or the opening has moved on. */
    | { type: 'leave' };

/** Whether `node` is passed going down the road, toward `bound`. */
const forward = (node: string, bound: string | undefined) => {
    const where = (stand: string | undefined) => (stand !== undefined && Object.hasOwn(STANDS, stand) ? STANDS[stand as keyof typeof STANDS] : undefined);
    const [here, there] = [where(node), where(bound)];
    return here !== undefined && there !== undefined && there > here;
};

/** Where the time of each timed place takes it. */
const AFTER: Partial<Record<WalkNode, WalkNode>> = {
    firstStop: 'firstFlicker',
    firstFlicker: 'firstEyes',
    firstEyes: 'firstRelease',
    firstRelease: undefined,
    secondStop: 'secondFlash',
    secondFlash: 'secondJump',
    secondJump: 'secondDecoy',
    secondDecoy: 'secondLookback',
    secondLookback: 'secondGone',
    secondGone: 'done'
};

/** Where a typed word takes each: out of the stop, the way the walk goes on. */
const HURRIED: Partial<Record<WalkNode, WalkNode>> = {
    firstStop: 'firstRelease',
    firstFlicker: 'firstRelease',
    firstEyes: 'firstRelease',
    secondStop: 'secondGone',
    secondFlash: 'secondGone',
    secondJump: 'secondGone',
    secondDecoy: 'secondLookback',
    secondLookback: 'secondGone'
};

/** The places the walker's passing a mark may take one to. */
const PASSED: Partial<Record<WalkNode, readonly WalkNode[]>> = {
    start: ['shops', 'firstStop', 'secondStop'],
    shops: ['firstStop', 'secondStop'],
    firstRelease: ['secondStop']
};

/** One place along the walk: what it waits for, and where its time or a typed word takes it. */
class WalkNodeState extends State<WalkNode, WalkInput> {
    readonly to: readonly WalkNode[];
    override on: Handlers<WalkNode, WalkInput>;
    private readonly body: WalkBody;

    constructor(props: { node: WalkNode; body: WalkBody }) {
        super();
        const { node, body } = props;
        this.body = body;
        const named = [AFTER[node], HURRIED[node], ...(PASSED[node] ?? []), 'done' as const];
        this.to = [...new Set(named.filter((n): n is WalkNode => n !== undefined && n !== node))];
        this.on = {
            passed: ({ node: stand, bound }) => {
                if (!forward(stand, bound)) return undefined;
                if (node === 'start' && (stand === WALK_MARKS.stall || stand === WALK_MARKS.cafe)) return 'shops';
                if (node !== 'firstRelease' && stand === WALK_MARKS.first) return node === 'start' || node === 'shops' ? 'firstStop' : undefined;
                return stand === WALK_MARKS.second && (PASSED[node] ?? []).includes('secondStop') ? 'secondStop' : undefined;
            },
            tick: ({ dt }) => {
                // his line waits until nothing is being typed; its time counts from the saying
                if (node === 'secondDecoy' && !body.said) {
                    if (!body.typing) [body.said, body.pending] = [true, true];
                    return undefined;
                }
                body.since += dt;
                const limit = (body.times as Record<string, number | undefined>)[node];
                return limit !== undefined && body.since >= limit ? AFTER[node] : undefined;
            },
            typed: () => HURRIED[node],
            leave: () => (node === 'done' ? undefined : 'done')
        };
    }

    override enter() {
        this.body.since = 0;
        this.body.said = false;
    }
}

/** How far along the first walk is. */
class WalkMachine extends StateMachine<WalkNode, WalkInput> {
    constructor(props: { body: WalkBody }) {
        super({ id: 'walk', initial: 'start', states: statesOf(NODES, (node) => new WalkNodeState({ node, body: props.body })) });
    }
}

export type WalkProps = {
    /** The visit's seed: the same stops every time. */
    seed: number;
    /** Less motion asked for: no flicker, no tear, the head not turned from the second alley. */
    reduced: boolean;
};

/** The first walk, as the street's world asks it: told of the walker and the time, it says what the world does. */
export class Walk {
    readonly machine: WalkMachine;
    private readonly body: WalkBody;
    private readonly seed: number;
    private readonly reduced: boolean;
    /** The beat the opening is at; it plays only in `WALK_BEATS`. */
    private beat: string | undefined;

    constructor(props: WalkProps) {
        const { seed, reduced } = props;
        [this.seed, this.reduced] = [seed, reduced];
        this.body = { since: 0, times: timesOf(seed), typing: false, said: false, pending: false };
        this.machine = new WalkMachine({ body: this.body });
        this.machine.start();
    }

    get node() {
        return this.machine.state;
    }

    private get active() {
        return this.beat !== undefined && WALK_BEATS.includes(this.beat);
    }

    /** The beat the opening is at: it plays in the street's own, and ends for good when that is over. */
    at = (beat: string | undefined) => {
        this.beat = beat;
        // the beats before the street's own only wait; the arcade and all after it use it up
        if (beat !== undefined && !WALK_BEATS.includes(beat) && !PRE.includes(beat)) this.machine.send({ type: 'leave' });
    };

    /** A new visit: it can be walked again. */
    reset = () => {
        this.machine.stop();
        this.body.pending = false;
        this.machine.start();
    };

    /** The walker passed a stand, bound for `bound`. */
    passed = (node: string, bound: string | undefined) => {
        if (this.active) this.machine.send({ type: 'passed', node, bound });
    };

    /** Any word was typed. */
    typed = () => void this.machine.send({ type: 'typed' });

    /** Time passes; `typing` is whether a line is being typed this moment. */
    tick = (dt: number, typing: boolean) => {
        this.body.typing = typing;
        if (!this.active) return;
        this.machine.send({ type: 'tick', dt });
    };

    /** WINSLOW's line, once, when it is time for it, and where it calls the head (none under reduced motion). */
    takeLine = (): { text: string; call: string | undefined } | undefined => {
        if (!this.body.pending) return undefined;
        this.body.pending = false;
        return { text: DECOY_LINE, call: this.reduced ? undefined : DECOY_CALL };
    };

    /** What the world does now. */
    view = (): WalkView => {
        const { node } = this;
        const holding = HOLDING.includes(node);
        const second = node.startsWith('second');
        let look: string | undefined;
        if (holding) look = second ? WALK_LOOKS.second : WALK_LOOKS.first;
        const { lamps, seen, tear } = this.reduced ? this.steady() : this.lively();
        return { node, holding, look, lamps, seen, tear };
    };

    /** With the lamps stuttering and the figure torn. */
    private lively = (): Pick<WalkView, 'lamps' | 'seen' | 'tear'> => {
        const { node } = this;
        const t = this.body.since;
        const { times } = this.body;
        const lamps: [number, number] = [this.passedFirst ? LAMPS_AFTER[0] : LAMPS_BEFORE[0], LAMPS_BEFORE[1]];
        const seen: [number, number, number] = [0, 0, 0];
        let tear = 0;
        if (node === 'firstFlicker' || node === 'firstEyes') {
            lamps[0] = flickerAt(this.seed, t);
            // the lamp goes out on the eyes, last, and takes the figure with it
            if (node === 'firstEyes') lamps[0] = t >= times.firstEyes - FLASH.length ? 0 : lamps[0];
            // seen in the lit beats of the lamp, and only then
            if (node === 'firstEyes' && lamps[0] === 1) seen[0] = 1;
        }
        if (node === 'firstRelease') lamps[0] = LAMPS_AFTER[0] * Math.min(1, t / times.firstRelease);
        if (node === 'secondFlash' || node === 'secondJump') {
            const flashing = node === 'secondFlash' ? t < FLASH.length : t >= JUMP_DARK && t < JUMP_DARK + FLASH.length;
            lamps[1] = flashing ? FLASH.power : 0;
            if (flashing) seen[node === 'secondFlash' ? 1 : 2] = 1;
            tear = flashing && node === 'secondJump' ? 1 : 0;
        }
        if (node === 'secondDecoy') lamps[1] = 0;
        if (node === 'secondLookback' || node === 'secondGone' || node === 'done') lamps[1] = LAMPS_AFTER[1];
        return { lamps, seen, tear };
    };

    /** With less motion: the lamp steady and dim, the figure simply there once the head is on it and gone once the walk is on and the head turned. */
    private steady = (): Pick<WalkView, 'lamps' | 'seen' | 'tear'> => {
        const { node } = this;
        const t = this.body.since;
        const lamps: [number, number] = [this.passedFirst ? LAMPS_AFTER[0] : LAMPS_BEFORE[0], LAMPS_BEFORE[1]];
        const seen: [number, number, number] = [0, 0, 0];
        if (node === 'firstStop') [lamps[0], seen[0]] = [LAMP_STEADY, t >= TURN_LAG ? 1 : 0];
        if (node === 'firstFlicker' || node === 'firstEyes') [lamps[0], seen[0]] = [LAMP_STEADY, 1];
        if (node === 'firstRelease') [lamps[0], seen[0]] = [LAMPS_AFTER[0], t < TURN_LAG ? 1 : 0];
        if (node === 'secondStop') [lamps[1], seen[1]] = [LAMP_STEADY, t >= TURN_LAG ? 1 : 0];
        if (['secondFlash', 'secondJump', 'secondDecoy', 'secondLookback'].includes(node)) [lamps[1], seen[1]] = [LAMP_STEADY, 1];
        if (node === 'secondGone') [lamps[1], seen[1]] = [LAMPS_AFTER[1], t < TURN_LAG ? 1 : 0];
        if (node === 'done') lamps[1] = LAMPS_AFTER[1];
        return { lamps, seen, tear: 0 };
    };

    /** Whether the first alley's walk is over, so its lamp stands at its after. */
    private get passedFirst() {
        return !['start', 'shops', 'firstStop', 'firstFlicker', 'firstEyes'].includes(this.node);
    }
}

/** The beats before the street's own, in which the walk is only waiting. */
const PRE: readonly string[] = ['ride', 'platform'];
