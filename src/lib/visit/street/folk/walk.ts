/**
 * The first walk down the street (owner, 2026-12-21, reworked 2026-12-22): once, on the way to the arcade, the walk
 * halts at two long alleys. In the first a man leans on the wall smoking under a lamp; it flickers out, he looks
 * round at you with yellow eyes, the visor zooms in on them, something draws you off, and when you look back he is
 * smoking again. The second is empty and dark; far down it a post's light comes on with the same man under it, goes
 * off, and the next one nearer comes on, faster and faster, till he is close and torn; then WINSLOW calls the head
 * to the arcade, and when it comes back the alley is dark and empty. A machine of its own, moved
 * by the walker passing a mark and by time; each stop also ends on any typed word, so nothing is locked.
 * Pure, seeded: what it asks of the world is `view`, read each frame.
 */
import { rng } from '#lib/core/data/rng';
import { State, StateMachine, statesOf, type Handlers } from '#lib/core/machine/state-machine';
import { STANDS } from '#lib/visit/street/layout';
import { KNOCK_AFTER, POSTS } from '#lib/visit/street/buildings/lanes';

/** The seed of the visit's first walk: the same stops, the same flicker, every time. */
export const WALK_SEED = 21;

/** The stands the walk goes by, in the order of the road (`STANDS` has where each is). */
const WALK_MARKS = { stall: 'stall', cafe: 'cafe', first: 'lane1', second: 'lane2' } as const;

/** What the head is turned to at each alley: names of `LOOK_AT`. */
/** The second's first look is at a sign over its mouth that points into it, and then down it. */
export const WALK_LOOKS = { first: 'lane1', second: 'lane2', sign: 'lane2sign' } as const;

/**
 * Where WINSLOW's line calls the head for a moment, as the locator names it (`street:arcade`): a glance the
 * head ends of itself, so it comes back to the alley when the line is over (not asked, not a command).
 */
export const DECOY_CALL = 'street:arcade';

/** Where something draws the head off the first alley, for a moment: the espresso bar's neon behind you (as the locator names it); the head comes back of itself. */
export const AWAY_CALL = 'street:cafe';

/** What WINSLOW says to draw the eye off the second alley: a draft, with no new résumé claim. */
/** WINSLOW's word on the visor going wrong at the first alley: fixed, and only a glitch. */
export const FIX_LINE = 'The visor glitched, sir. I have fixed it. It was only a bug; there is nothing in that alley.';

export const DECOY_LINE = 'The visor again; fixed, and it was only a glitch. FOUR NINES is just ahead, and it is open. Eyes on the arcade; there is nothing back there to see.';

/** The beats in which it plays: on the street, before the arcade. */
const WALK_BEATS: readonly string[] = ['roam'];

const NODES = [
    'start',
    'shops',
    'firstStop',
    'firstKnock',
    'firstFlicker',
    'firstEyes',
    'firstAway',
    'firstBack',
    'firstRelease',
    'secondStop',
    'secondDown',
    'secondFlash',
    'secondJump',
    'secondDecoy',
    'secondLookback',
    'secondGone',
    'done'
] as const;
export type WalkNode = (typeof NODES)[number];

/** Which places hold the walker still. */
export const HOLDING: readonly WalkNode[] = [
    'firstStop',
    'firstKnock',
    'firstFlicker',
    'firstEyes',
    'firstAway',
    'firstBack',
    'secondStop',
    'secondDown',
    'secondFlash',
    'secondJump',
    'secondDecoy',
    'secondLookback'
];

/** How long (seconds) each timed place lasts. */
export type WalkTimes = {
    /** Held still, nothing looked at, a rat running down the alley's wall to a bin. */
    firstStop: number;
    /** The bin is down, the head turned to the noise. */
    firstKnock: number;
    firstFlicker: number;
    firstEyes: number;
    /** Drawn off by something, the head away from the alley, till it is back. */
    firstAway: number;
    firstBack: number;
    firstRelease: number;
    /** The head on a sign over the mouth that points into it. */
    secondStop: number;
    /** Then down the alley, the light dark. */
    secondDown: number;
    secondFlash: number;
    secondJump: number;
    /** After his line has been said: as long as the head holds a glance (3.5 s), so it is back as this ends. */
    secondDecoy: number;
    secondLookback: number;
    secondGone: number;
};

/** The flicker is over, whatever the seed says, by this long. */
export const FLICKER_MAX = 6;

/** How long the visor scans the empty place at the end of the second alley (seconds), and how far into it that it says it has no target. */
export const SCAN_FOR = 4;
const NULL_AFTER = 2.4;

/** How long he is under each post of the second alley (seconds): the farthest first, each quicker than the last. */
export const STEPS = [1.9, 1.3, 0.9, 0.62, 0.42, 0.28] as const;

/** The times a seed gives: the same visit, the same stops. */
export const timesOf = (seed: number): WalkTimes => {
    const random = rng(seed);
    const between = (from: number, to: number) => from + (to - from) * random();
    const sum = (steps: readonly number[]) => steps.reduce((a, b) => a + b, 0);
    return {
        // the rat's run to the bin is this long: the bin falls as it ends
        firstStop: KNOCK_AFTER,
        firstKnock: between(1.2, 1.5),
        firstFlicker: between(1, 1.4),
        // the visor scans for him, then locks the head on him; he is looked at a while before anything draws you off, and looked back at a while after
        firstEyes: between(4, 4.6),
        firstAway: RESCAN + between(3, 3.4),
        firstBack: 3.4,
        firstRelease: 1.2,
        secondStop: between(1.6, 2),
        secondDown: between(1, 1.3),
        // his steps, three in each: not random, or the quickening would be lost
        secondFlash: sum(STEPS.slice(0, 3)),
        secondJump: sum(STEPS.slice(3)),
        secondDecoy: between(3.4, 3.6),
        secondLookback: between(1.2, 1.6),
        secondGone: 0.6
    };
};

/** How lit each lamp is: 0 out, 1 an ordinary one: the first alley's, then the posts of the second, the farthest first. */
export type Lamps = readonly number[];
/** How seen the man is: how much he glares in the first alley (his head to you, eyes lit), then under each post of the second (0 to 1). */
type Seen = readonly number[];

/** What the walk tells the world happened this frame, for its sounds and the HUD: heard once. */
export type WalkCue =
    /** A rat knocked the bin over. */
    | { kind: 'knock' }
    /** He looked round at you. */
    | { kind: 'glare' }
    /** Something drew the head away from the first alley. */
    | { kind: 'away' }
    /** He is under post `n` (of `of`): nearer than the last, and quicker. */
    | { kind: 'step'; n: number; of: number }
    /** His cubes tore. */
    | { kind: 'tear' }
    /** The walk has stopped at alley `lane` (1 or 2): the visor warns of it, and that is why you stop. */
    | { kind: 'notice'; lane: 1 | 2 };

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
    /** How hard the man's cubes are torn (0 to 1). */
    tear: number;
    /** How far the visor zooms in on what is looked at (0: not at all, 1: all the way). */
    zoom: number;
    /** The bin in the first alley is down. */
    knocked: boolean;
    /** The visor scanning the empty place at the end of the second alley: still looking, or finding no target. */
    scanning: 'scan' | 'null' | undefined;
    /** The rat that knocks it is running (not under reduced motion). */
    rat: boolean;
    /**
     * The glitch outside the arcade: the visor does not look away at once but scans him again, and the scan flickers
     * (`dark` on the beats it drops out; always `lit` under reduced motion). None: not rescanning.
     */
    rescan: 'lit' | 'dark' | undefined;
};

/** Seconds into the glitch that the visor scans him again before anything draws the head off (owner, 2026-12-24). */
export const RESCAN = 2.4;

/** What the street needs of the walk each frame: the lamps, who is seen and how torn, whether the bin is down and the rat running. */
export type WalkSeen = Pick<WalkView, 'node' | 'holding' | 'lamps' | 'seen' | 'tear' | 'knocked' | 'rat'>;

/** How lit the first alley's lamp is, lit over him and low: a lamp's own level, before the alley's dimming. */
const LAMP_LIT = 0.6;
const LAMP_LOW = 0.4;
/** The lamps before the walk: the first alley's lit over the man, the rest dark. */
export const LAMPS_BEFORE: Lamps = [LAMP_LIT, ...POSTS.map(() => 0)];
/** And after it: the first settled low, the second alley dark and empty. */
export const LAMPS_AFTER: Lamps = [LAMP_LOW, ...POSTS.map(() => 0)];
/** Before the walk: the first alley's lamp lit, nobody seen, the bin up. */
export const WALK_NOT_BEGUN: WalkSeen = { node: 'start', holding: false, lamps: LAMPS_BEFORE, seen: LAMPS_BEFORE.map(() => 0), tear: 0, knocked: false, rat: false };

/** A lamp under reduced motion: steady and dim, in place of a stutter. */
const LAMP_STEADY = 0.2;
/** A lamp that is on over him, and how long it stutters as it comes on (seconds). */
const LAMP_ON = 0.9;
const STUTTER = 0.25;
/** Seconds into being drawn off before the lamp over him is lit again, low. */
const AWAY_LIT = 0.6;
/** Seconds into the eyes before he looks round, and before the visor zooms (after he has). */
const GLARE_AFTER = 0.3;
const ZOOM_AFTER = 0.9;
/** Seconds before the first alley's flicker ends that the lamp is out, and the second's. */
const FIRST_OUT_BEFORE = 0.35;
const OFF_BEFORE = 0.6;
/** The dark between one post and the next, at most (seconds). */
const STEP_GAP = 0.14;
/** How far the visor zooms (0 to 1): at his glare, at the second alley, and under each post (most for the farthest). */
const ZOOM = { glare: 0.85, second: 0.35, posts: [0.95, 0.9, 0.8, 0.7, 0.6, 0.5] } as const;
/** How torn he is under each post: only as he comes close. */
const TEARS = [0, 0, 0, 0, 0.6, 1] as const;
/** How long a beat of the flicker is, and how much of it is lit. */
const FLICKER = { beat: 0.09, lit: 0.45, low: 0.06 } as const;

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
    firstStop: 'firstKnock',
    firstKnock: 'firstFlicker',
    firstFlicker: 'firstEyes',
    firstEyes: 'firstAway',
    firstAway: 'firstBack',
    firstBack: 'firstRelease',
    firstRelease: undefined,
    secondStop: 'secondDown',
    secondDown: 'secondFlash',
    secondFlash: 'secondJump',
    secondJump: 'secondDecoy',
    secondDecoy: 'secondLookback',
    secondLookback: 'secondGone',
    secondGone: 'done'
};

/** Where a typed word takes each: out of the stop, the way the walk goes on. */
const HURRIED: Partial<Record<WalkNode, WalkNode>> = {
    firstStop: 'firstRelease',
    firstKnock: 'firstRelease',
    firstFlicker: 'firstRelease',
    firstEyes: 'firstRelease',
    firstAway: 'firstRelease',
    firstBack: 'firstRelease',
    secondStop: 'secondGone',
    secondDown: 'secondGone',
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

type WalkNodeStateProps = { node: WalkNode; body: WalkBody };

/** One place along the walk: what it waits for, and where its time or a typed word takes it. */
class WalkNodeState extends State<WalkNode, WalkInput> {
    readonly to: readonly WalkNode[];
    override on: Handlers<WalkNode, WalkInput>;
    private readonly body: WalkBody;

    constructor(props: WalkNodeStateProps) {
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
                // (the visor scans the empty place where he was for a while first, and finds nothing: `SCAN_FOR`)
                if (node === 'secondDecoy' && !body.said) {
                    body.since += dt;
                    if (body.since >= SCAN_FOR && !body.typing) [body.said, body.pending, body.since] = [true, true, 0];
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

type WalkMachineProps = { body: WalkBody };

/** How far along the first walk is. */
class WalkMachine extends StateMachine<WalkNode, WalkInput> {
    constructor(props: WalkMachineProps) {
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
    private readonly cues: WalkCue[] = [];
    /** The bin has been knocked over (or the first alley has been gone by). */
    private bin = false;
    /** What the last frame showed, to tell what has just begun. */
    private before: { seen: readonly number[]; tear: number; node: WalkNode | undefined; rescan: boolean } = { seen: [], tear: 0, node: undefined, rescan: false };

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
        this.cues.length = 0;
        this.bin = false;
        this.before = { seen: [], tear: 0, node: undefined, rescan: false };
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
        this.noticed();
    };

    /** What the walk has done that is heard and felt, since last asked, once each. */
    takeCues = (): WalkCue[] => this.cues.splice(0);

    /** The cues of this frame: a look, a step nearer, a tear, being drawn off, each when it begins. */
    private noticed = () => {
        if (FIRST.includes(this.node) && this.node !== 'firstStop') this.bin = true;
        const { seen, tear } = this.scene();
        if (this.node === 'firstKnock' && this.before.node !== 'firstKnock') this.cues.push({ kind: 'knock' });
        if (seen[0] > 0 && !(this.before.seen[0] > 0)) this.cues.push({ kind: 'glare' });
        // drawn off only once the visor has scanned him again
        const rescan = this.node === 'firstAway' && this.body.since < RESCAN;
        if (this.node === 'firstAway' && !rescan && (this.before.rescan || this.before.node !== 'firstAway')) this.cues.push({ kind: 'away' });
        if (this.node === 'firstStop' && this.before.node !== 'firstStop') this.cues.push({ kind: 'notice', lane: 1 });
        if (this.node === 'secondStop' && this.before.node !== 'secondStop') this.cues.push({ kind: 'notice', lane: 2 });
        for (let i = 0; i < POSTS.length; i++) if (seen[1 + i] > 0 && !(this.before.seen[1 + i] > 0)) this.cues.push({ kind: 'step', n: i, of: POSTS.length });
        if (tear > 0 && !(this.before.tear > 0)) this.cues.push({ kind: 'tear' });
        this.before = { seen, tear, node: this.node, rescan };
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
        if (holding && second) look = node === 'secondStop' ? WALK_LOOKS.sign : WALK_LOOKS.second;
        // the first is not looked at till the bin has fallen: the noise is what turns the head
        else if (holding && node !== 'firstStop') look = WALK_LOOKS.first;
        const rat = !this.reduced && ['firstStop', 'firstKnock', 'firstFlicker'].includes(node);
        // (once it has said so, it stays null until the walk lets go)
        const scanning = node === 'secondLookback' ? 'null' : node === 'secondDecoy' ? (this.body.said || this.body.since >= NULL_AFTER ? 'null' : 'scan') : undefined;
        const rescan = node === 'firstAway' && this.body.since < RESCAN ? (this.reduced || Math.floor(this.body.since / 0.3) % 3 !== 1 ? 'lit' : 'dark') : undefined;
        return { node, holding, look, ...this.scene(), knocked: this.bin, rat, scanning, rescan };
    };

    /** The two alleys as the node has them: the lamps, who is seen, how torn, and how far the visor zooms. */
    private scene = (): Pick<WalkView, 'lamps' | 'seen' | 'tear' | 'zoom'> => {
        const { node, reduced } = this;
        const t = this.body.since;
        const { times } = this.body;
        // (less motion: the lamps steady and dim, nothing stutters, nothing is torn; who is seen is the same, cut in)
        const lamps = LAMPS_BEFORE.map(() => 0);
        const seen = LAMPS_BEFORE.map(() => 0);
        lamps[0] = this.firstLampDone ? LAMPS_AFTER[0] : LAMPS_BEFORE[0];
        let [tear, zoom] = [0, 0];
        const flicker = (at: number, offset = 0) => (reduced ? LAMP_STEADY : flickerAt(this.seed + offset, at));
        // the first: lit over him, smoking; it flickers and is out; in the dark he looks round, then the visor zooms on his eyes;
        // something draws you off, and looking back he is smoking again under the lamp
        if (node === 'firstFlicker') lamps[0] = t < times.firstFlicker - FIRST_OUT_BEFORE ? flicker(t) : 0;
        if (node === 'firstEyes') {
            lamps[0] = 0;
            seen[0] = t >= GLARE_AFTER ? 1 : 0;
            zoom = t >= ZOOM_AFTER ? ZOOM.glare : 0;
        }
        if (node === 'firstAway') lamps[0] = t >= RESCAN + AWAY_LIT ? LAMPS_AFTER[0] : 0;
        if (node === 'firstBack') lamps[0] = LAMPS_AFTER[0];
        // the second: nobody there; the light by its mouth flickers and goes off; then far down he is under a post
        if (node === 'secondStop') lamps[POSTS.length] = t < times.secondStop - OFF_BEFORE ? flicker(t, 5) : 0;
        if (node === 'secondDown') zoom = ZOOM.second;
        if (node === 'secondFlash' || node === 'secondJump') {
            const now = this.step(t, node === 'secondFlash' ? 0 : 3);
            const gap = Math.min(STEP_GAP, STEPS[now.post] * 0.2);
            if (now.into >= gap && now.into < STEPS[now.post] - gap) {
                lamps[1 + now.post] = reduced ? LAMP_STEADY : now.into < gap + STUTTER ? flickerAt(this.seed + now.post, now.into) : LAMP_ON;
                seen[1 + now.post] = 1;
                tear = reduced ? 0 : TEARS[now.post];
            }
            zoom = ZOOM.posts[now.post];
        }
        return { lamps, seen, tear, zoom };
    };

    /** Which post he is under `t` seconds into a node that begins at post `first`, and how far into his time there. */
    private step = (t: number, first: number) => {
        let [post, into] = [first, t];
        while (post < STEPS.length - 1 && into >= STEPS[post]) into -= STEPS[post++];
        return { post, into };
    };

    /** Whether the first alley's lamp is over with its flicker and settled: it stands at its after. */
    private get firstLampDone() {
        return ['firstBack', 'firstRelease', 'secondStop', 'secondDown', 'secondFlash', 'secondJump', 'secondDecoy', 'secondLookback', 'secondGone', 'done'].includes(this.node);
    }
}

/** The nodes of the first alley. */
const FIRST: readonly WalkNode[] = ['firstStop', 'firstKnock', 'firstFlicker', 'firstEyes', 'firstAway', 'firstBack', 'firstRelease'];

/** The beats before the street's own, in which the walk is only waiting. */
const PRE: readonly string[] = ['ride', 'platform'];
