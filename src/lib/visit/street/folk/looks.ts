/**
 * The arcade people's looks (owner, 2026-12-21): now and then, one of those waiting by the arcade turns to look
 * at you with bright yellow eyes, does not move, then tears in glitching cubes and is a normal person again;
 * WINSLOW, the first time, says it is odd. A layer of the street's first walk, seeded like it, one person
 * at a time, a few times a visit, never while the walk holds you at an alley, and only on the street's own beat. Pure.
 */
import { rng } from '#lib/core/data/rng';
import { State, StateMachine, statesOf, type Handlers } from '#lib/core/machine/state-machine';
import { inView } from '#lib/engine/cameras/head';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { ARCADE_FOLK, PEOPLE } from '#lib/visit/street/folk/people';
import { EYES, streetPoint } from '#lib/visit/street/layout';

/** The beats in which they look: on the street, before the arcade (never after it: then the husks take over). */
export const LOOK_BEATS: readonly string[] = ['roam'];

/** Who of those by the arcade is in view of a head at `eye` resting on `gaze` (indices of the street's regulars). */
export const lookersAt = (eye: Vec3Tuple, gaze: Vec3Tuple | undefined): number[] =>
    gaze
        ? ARCADE_FOLK.filter((i) => {
              const [u, y, s] = PEOPLE[i].at;
              return inView(eye, gaze, streetPoint(s, u, y + EYES));
          })
        : [];

/** Whether looks may begin or go on: on the street's own beat, once the first walk is under way, and not at a stop of it. */
export const looksAllowed = (beat: string | undefined, walk: { node: string; holding: boolean }) => !!beat && LOOK_BEATS.includes(beat) && walk.node !== 'start' && !walk.holding;

/** What WINSLOW says the first time he sees one: a draft, no new résumé claim. */
export const ODD_LINE = 'That’s odd. Must be a bug.';

const NODES = ['normal', 'turning', 'staring', 'glitching', 'noticed'] as const;
type LookNode = (typeof NODES)[number];

/** How long (seconds) each takes, and how long the gaps between are. */
export const LOOK_TIMES = {
    turn: 0.5,
    stare: [1.2, 2.2],
    tear: 0.5,
    /** WINSLOW's line is on the channel this long before the look is done with. */
    noticed: 3,
    /** Between looks, and before the first. */
    gap: [14, 30],
    first: [5, 10],
    /** The most in a visit. */
    most: [3, 5]
} as const;

/** What is asked of the machine each frame. */
export type LookAsk = {
    dt: number;
    /** Whether the walk lets looks begin or go on now: on the street's own beat, off its stops. */
    allowed: boolean;
    /** Who is in the head's view and by the arcade now (indices of the street's regulars). */
    options: readonly number[];
    /** A line is being typed. */
    typing: boolean;
};

type LookInput = { type: 'tick'; ask: LookAsk };

type LookBody = {
    since: number;
    /** Seconds until the next look begins. */
    gap: number;
    /** Looks the visit has left. */
    left: number;
    person: number | undefined;
    /** How long this one stares. */
    stare: number;
    reduced: boolean;
    /** WINSLOW has said his line, and whether it is waiting to be taken. */
    noticedOnce: boolean;
    pending: boolean;
    random: () => number;
};

const between = (body: LookBody, [from, to]: readonly [number, number] | readonly number[]) => from + (to - from) * body.random();

const NEXT: Record<LookNode, LookNode | undefined> = { normal: 'turning', turning: 'staring', staring: 'glitching', glitching: 'normal', noticed: 'normal' };

type LookStateProps = { node: LookNode; body: LookBody };

/** One of the ways a person is with you: a normal one, or a look at some part of its course. */
class LookState extends State<LookNode, LookInput> {
    readonly to: readonly LookNode[];
    override on: Handlers<LookNode, LookInput>;
    private readonly body: LookBody;
    private readonly node: LookNode;

    constructor(props: LookStateProps) {
        super();
        const { node, body } = props;
        [this.node, this.body] = [node, body];
        this.to = node === 'glitching' ? ['normal', 'noticed'] : node === 'normal' ? ['turning'] : ['normal', ...(NEXT[node] && NEXT[node] !== 'normal' ? [NEXT[node]!] : [])];
        this.on = {
            tick: ({ ask }) => {
                const { dt, allowed, options, typing } = ask;
                // never in view of the walk's stops, nor off the street's own beat: it ends where it stands
                if (node !== 'normal' && !allowed) return 'normal';
                if (node === 'normal') {
                    if (!allowed) return undefined;
                    body.gap -= dt;
                    if (body.gap > 0 || body.left <= 0 || !options.length) return undefined;
                    body.person = options[Math.floor(body.random() * options.length)];
                    body.left--;
                    return 'turning';
                }
                // his line waits until nothing is being typed
                if (node === 'noticed' && !body.pending && !body.noticedOnce) {
                    if (!typing) [body.noticedOnce, body.pending] = [true, true];
                    return undefined;
                }
                body.since += dt;
                const limit =
                    node === 'turning'
                        ? body.reduced
                            ? 0
                            : LOOK_TIMES.turn
                        : node === 'staring'
                          ? body.stare
                          : node === 'glitching'
                            ? body.reduced
                                ? 0.15
                                : LOOK_TIMES.tear
                            : LOOK_TIMES.noticed;
                if (body.since < limit) return undefined;
                // the first time one is seen, he says so; any others pass unremarked
                if (node === 'glitching') return body.noticedOnce || typing ? 'normal' : 'noticed';
                return NEXT[node];
            }
        };
    }

    override enter(from: LookNode | undefined) {
        const { body } = this;
        body.since = 0;
        if (this.node === 'staring') body.stare = between(body, LOOK_TIMES.stare);
        if (this.node !== 'normal') return;
        body.person = undefined;
        // back to normal after one: the gap to the next (the first gap is set as the visit begins)
        if (from) body.gap = between(body, LOOK_TIMES.gap);
    }
}

type LookBackMachineProps = { body: LookBody };

/** How a look is going. */
class LookBackMachine extends StateMachine<LookNode, LookInput> {
    constructor(props: LookBackMachineProps) {
        super({ id: 'looks', initial: 'normal', states: statesOf(NODES, (node) => new LookState({ node, body: props.body })) });
    }
}

/** What the world draws of it this frame. */
export type LookView = {
    /** Which regular is looking (none: nobody). */
    person: number | undefined;
    /** How far round their head has come to you (0..1). */
    turn: number;
    /** Their eyes are the figure's bright yellow. */
    yellow: boolean;
    /** How hard they are torn (0..1): nothing under reduced motion. */
    tear: number;
};

export type LooksProps = {
    seed: number;
    reduced: boolean;
};

/** The arcade people's looks, as the street's world asks them. */
export class Looks {
    readonly machine: LookBackMachine;
    private readonly body: LookBody;

    constructor(props: LooksProps) {
        const random = rng(props.seed);
        this.body = { since: 0, gap: Infinity, left: 0, person: undefined, stare: 1.5, reduced: props.reduced, noticedOnce: false, pending: false, random };
        this.body.left = Math.round(between(this.body, LOOK_TIMES.most));
        this.machine = new LookBackMachine({ body: this.body });
        this.machine.start();
        // the first begins a little after the walk lets them
        this.body.gap = between(this.body, LOOK_TIMES.first);
    }

    get node() {
        return this.machine.state;
    }

    /** Looks left this visit. */
    get left() {
        return this.body.left;
    }

    tick = (ask: LookAsk) => void this.machine.send({ type: 'tick', ask });

    /** WINSLOW's line, once, the first time one is seen. */
    takeLine = (): string | undefined => {
        if (!this.body.pending) return undefined;
        this.body.pending = false;
        return ODD_LINE;
    };

    view = (): LookView => {
        const { node } = this;
        const { person, since, reduced } = this.body;
        if (node === 'normal' || node === 'noticed' || person === undefined) return { person: undefined, turn: 0, yellow: false, tear: 0 };
        if (node === 'turning') return { person, turn: reduced ? 1 : Math.min(1, since / LOOK_TIMES.turn), yellow: false, tear: 0 };
        if (node === 'staring') return { person, turn: 1, yellow: true, tear: 0 };
        // torn: the first half still looking, then back as they were; the tear is what hides the change
        if (reduced) return { person: undefined, turn: 0, yellow: false, tear: 0 };
        return { person, turn: since < LOOK_TIMES.tear / 2 ? 1 : 0, yellow: since < LOOK_TIMES.tear / 2, tear: 1 };
    };
}
