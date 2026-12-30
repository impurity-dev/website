/**
 * Incoming calls, as the player sees them, like calls in an old console game: each buzzes in from
 * the bottom of the stack, its speaker talks while the line types, it is held for a timed moment
 * to be read, and then it swipes away and the ones below slide up. Several may be up at once; a
 * fourth sends the oldest away. A `Call` is one machine; the `CallStack` keeps them. Time arrives
 * as `tick`; what would be heard goes out through `onSound`.
 */
import type { Speaker } from '#lib/content/speakers';
import { writable } from 'svelte/store';
import { State, StateMachine, type Handlers } from '#lib/core/machine/state-machine';
import { voiceOf } from '#lib/kit/face';
import type { BeatId } from './story-script';

/** `beat`: the beat it was said in, for how the speaker felt (none: after the opening). */
export type Line = { who: Speaker; text: string; serial: number; beat?: BeatId };
/** `text` cut into runs, those that are one of the `ways` (as a whole word) marked. */
export const parts = (text: string, ways: readonly string[]): { text: string; way: boolean }[] => {
    if (!ways.length) return [{ text, way: false }];
    const word = new RegExp(`\\b(${ways.join('|')})\\b`, 'g');
    const out: { text: string; way: boolean }[] = [];
    let at = 0;
    for (const hit of text.matchAll(word)) {
        if (hit.index > at) out.push({ text: text.slice(at, hit.index), way: false });
        out.push({ text: hit[0], way: true });
        at = hit.index + hit[0].length;
    }
    if (at < text.length || !out.length) out.push({ text: text.slice(at), way: false });
    return out;
};

export type CallState = 'incoming' | 'talking' | 'lingering' | 'leaving' | 'gone';

type Input = { type: 'tick'; dt: number } | { type: 'skip' } | { type: 'end' };

export type CallSnapshot = {
    /** Never reused: what the screen keys its slides by. */
    id: number;
    state: CallState;
    line: Line;
    /** How many characters of the line are typed. */
    typed: number;
    /** Seconds until it goes, while it is being held (its timer); none otherwise. */
    left: number | undefined;
    /** How long it is held in all. */
    hold: number;
};

export type TransmissionSound = { kind: 'in' | 'out' | 'blip'; who: Speaker };

/** Seconds the call buzzes before the speaker comes through. */
const OPENING = 0.55;
/** Seconds the swipe away takes. */
const LEAVING = 0.35;
/** Characters a second as a line is typed. */
const TYPE_SPEED = 75;
/** Seconds a line is held after it is typed: at least this, longer for longer lines. */
const HOLD = { least: 3, perCharacter: 0.04 } as const;
/** The most calls up at once; the oldest is sent away for a new one. */
export const MOST_SHOWN = 3;

export const holdFor = (text: string) => Math.max(HOLD.least, text.length * HOLD.perCharacter);

export type CallProps = {
    id: number;
    line: Line;
    onSound?: (sound: TransmissionSound) => void;
};

type CallBody = { call: Call };

const end = () => 'leaving' as const;

type CallIncomingStateProps = CallBody;

/** The line is coming in. */
class CallIncomingState extends State<CallState, Input> {
    readonly to = ['talking', 'leaving'] as const;
    override on: Handlers<CallState, Input>;

    constructor(private readonly props: CallIncomingStateProps) {
        super();
        const { call } = props;
        this.on = {
            end,
            skip: () => 'talking',
            tick: ({ dt }) => {
                call.age += dt;
                if (call.instant || call.age >= OPENING) return 'talking';
            }
        };
    }

    override enter() {
        const { call } = this.props;
        call.onSound({ kind: 'in', who: call.line.who });
    }
}

type CallTalkingStateProps = CallBody;

/** The line is being typed out. */
class CallTalkingState extends State<CallState, Input> {
    readonly to = ['lingering', 'leaving'] as const;
    override on: Handlers<CallState, Input>;

    constructor(props: CallTalkingStateProps) {
        super();
        const { call } = props;
        this.on = {
            end,
            skip: () => call.finish(),
            tick: ({ dt }) => {
                const length = call.line.text.length;
                call.typed = call.instant ? length : Math.min(length, call.typed + dt * TYPE_SPEED);
                call.blip();
                if (call.typed >= length) return call.finish();
            }
        };
    }
}

type CallLingeringStateProps = CallBody;

/** The line stays up long enough to read. */
class CallLingeringState extends State<CallState, Input> {
    readonly to = ['leaving'] as const;
    override on: Handlers<CallState, Input>;

    constructor(private readonly props: CallLingeringStateProps) {
        super();
        const { call } = props;
        this.on = {
            end,
            skip: end,
            tick: ({ dt }) => {
                call.age += dt;
                if (call.age >= call.hold) return 'leaving';
            }
        };
    }

    override enter() {
        this.props.call.age = 0;
    }
}

type CallLeavingStateProps = CallBody;

class CallLeavingState extends State<CallState, Input> {
    readonly to = ['gone'] as const;
    override on: Handlers<CallState, Input>;

    constructor(private readonly props: CallLeavingStateProps) {
        super();
        const { call } = props;
        this.on = {
            tick: ({ dt }) => {
                call.age += dt;
                if (call.instant || call.age >= LEAVING) return 'gone';
            }
        };
    }

    override enter() {
        const { call } = this.props;
        call.age = 0;
        call.onSound({ kind: 'out', who: call.line.who });
    }
}

class CallGoneState extends State<CallState, Input> {
    readonly to = [] as const;
}

type CallMachineProps = CallBody;

/** One call: incoming, talking, lingering, leaving, gone. */
class CallMachine extends StateMachine<CallState, Input> {
    constructor(props: CallMachineProps) {
        super({
            id: 'call',
            initial: 'incoming',
            states: {
                incoming: new CallIncomingState(props),
                talking: new CallTalkingState(props),
                lingering: new CallLingeringState(props),
                leaving: new CallLeavingState(props),
                gone: new CallGoneState()
            }
        });
    }
}

/** One call: buzzing in, talking, held (timed), leaving, gone. */
export class Call {
    private readonly machine: CallMachine;
    readonly hold: number;
    age = 0;
    typed = 0;
    private blipped = 0;
    /** Under reduced motion: the line is shown whole, at once. */
    instant = false;

    readonly id: number;
    readonly line: Line;
    readonly onSound: (sound: TransmissionSound) => void;

    constructor(props: CallProps) {
        const { id, line, onSound = () => {} } = props;
        this.id = id;
        this.line = line;
        this.onSound = onSound;
        this.hold = holdFor(line.text);
        this.machine = new CallMachine({ call: this });
        this.machine.start();
    }

    get state() {
        return this.machine.state;
    }

    tick = (dt: number) => void this.machine.send({ type: 'tick', dt });

    /** Show the rest of the line, or send the call away if it is all shown. */
    skip = () => void this.machine.send({ type: 'skip' });

    /** Send the call away now (it swipes off). */
    end = () => void this.machine.send({ type: 'end' });

    snapshot = (): CallSnapshot => ({
        id: this.id,
        state: this.machine.state,
        line: this.line,
        typed: Math.floor(this.typed),
        left: this.machine.is('lingering') ? Math.max(0, this.hold - this.age) : undefined,
        hold: this.hold
    });

    finish = () => {
        this.typed = this.line.text.length;
        return 'lingering' as const;
    };

    blip = () => {
        if (this.instant) return;
        const { every } = voiceOf(this.line.who);
        const due = Math.floor(this.typed / every);
        if (due > this.blipped) {
            this.blipped = due;
            if (!/\s/.test(this.line.text[Math.floor(this.typed) - 1] ?? ' ')) this.onSound({ kind: 'blip', who: this.line.who });
        }
    };
}

export type CallStackProps = {
    onSound?: (sound: TransmissionSound) => void;
};

/** The calls on show, oldest at the top and newest at the bottom. */
export class CallStack {
    private calls: Call[] = [];
    private next = 0;
    private shown = '';
    private readonly store = writable<{ calls: readonly CallSnapshot[] }>({ calls: [] });
    readonly subscribe = this.store.subscribe;
    instant = false;

    private readonly onSound: (sound: TransmissionSound) => void;

    constructor(props: CallStackProps = {}) {
        const { onSound = () => {} } = props;
        this.onSound = onSound;
    }

    /** A new line comes in at the bottom of the stack. */
    say = (line: Line) => {
        const live = this.calls.filter((c) => c.state !== 'leaving' && c.state !== 'gone');
        while (live.length >= MOST_SHOWN) live.shift()!.end();
        const call = new Call({
            id: ++this.next,
            line,
            onSound: (sound) => {
                // only the newest voice is heard typing: two at once would be noise
                if (sound.kind === 'blip' && this.calls.at(-1) !== call) return;
                this.onSound(sound);
            }
        });
        call.instant = this.instant;
        this.calls.push(call);
        this.publish();
    };

    /** Move on `dt` seconds. Calls that have gone are taken out, and the rest close up. */
    tick = (dt: number) => {
        for (const call of [...this.calls]) call.tick(dt);
        this.calls = this.calls.filter((c) => c.state !== 'gone');
        this.publish();
    };

    /** Show the rest of the newest line being typed, or send the newest held call away. */
    skip = () => {
        this.calls.findLast((c) => c.state !== 'leaving')?.skip();
        this.publish();
    };

    /** Put one call away (the visitor's dismiss). */
    dismiss = (id: number) => {
        this.calls.find((c) => c.id === id)?.end();
        this.publish();
    };

    /** Send every call away. */
    clear = () => {
        for (const call of this.calls) call.end();
        this.publish();
    };

    private publish = () => {
        const calls = this.calls.map((c) => c.snapshot());
        // only what a screen shows: the state, the typed letters, the whole seconds left
        const key = calls.map((c) => `${c.id}:${c.state}:${c.typed}:${c.left === undefined ? '' : Math.ceil(c.left)}`).join('|');
        if (key === this.shown) return;
        this.shown = key;
        this.store.set({ calls });
    };
}

/**
 * How far down a call's words are to be scrolled, from `scrolled`, for the typing (ending
 * `typedTo` down them) to be seen in a window `view` high. Never back up.
 */
export const following = (scrolled: number, view: number, typedTo: number) => Math.max(scrolled, typedTo - view);
