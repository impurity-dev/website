/**
 * The mouth that pursues (plan 06, `MOUTH-*` in docs/machines/opening.md): how far behind you it
 * is, a number the story owns (`gap`), and what it is doing, a state per node. Hits close the
 * gap; kills and clean dodges open it again; a leg's run closes it slowly. The world draws it
 * from what is told (`pursued`) and never moves it. A missed word never ends the visit: the gap has
 * a floor. Nothing runs on a clock under reduced motion. Pure.
 */
import { State, StateMachine, type Handlers } from '#lib/core/machine/state-machine';
import { gapAfter, gapClosed, GAP, MOUTH_TIMES, SEEN_IN } from '#lib/visit/street';
import type { PursuedPhase, StoryFact } from '#lib/visit/story/story-types';

export type MouthPhase = PursuedPhase;

type MouthEvent =
    /** A beat of the story begins (the nodes `SEEN` to `GROUND-FALL` are its beats). */
    | { type: 'beat'; beat: string }
    /** Time passing on the wall's clock. */
    | { type: 'tick'; dt: number }
    /** You were hit, or won a stretch by a kill or a clean dodge. */
    | { type: 'hit' }
    | { type: 'won' };

/** The legs of the chase where it is drawn over the street, and those out of sight (the alley, the climb). */
const HIDDEN = ['chase4'];
/** The turn into the alley: where you look back and see it eat past you along the street, and then it is gone from sight. */
const TURN = 'chase3';
const GONE = ['cliff', 'fall', 'through'];
const LATER = ['chase6', 'chase7'];
const STREET_LEGS = ['chase1', 'chase2'];

/** The phase a beat puts the pursuit in (none: it keeps its own). */
const phaseOf = (beat: string, now: MouthPhase): MouthPhase | undefined => {
    if (beat === 'seen') return 'opening';
    if (STREET_LEGS.includes(beat)) return now === 'opening' ? undefined : 'gaining';
    if (beat === TURN) return 'lookback';
    if (HIDDEN.includes(beat)) return 'hidden';
    if (beat === 'chase5') return 'returning';
    if (LATER.includes(beat)) return 'gnashing';
    if (GONE.includes(beat)) return 'gone';
    if (beat === 'turned') return now === 'shut' ? 'gnashing' : undefined;
    return now === 'shut' ? undefined : 'shut';
};

type MouthBody = { pursuit: Pursuit };

/** Every phase but one. */
const others = (not: MouthPhase): readonly MouthPhase[] =>
    (['shut', 'opening', 'gnashing', 'gaining', 'lookback', 'hidden', 'returning', 'gone'] as const).filter((p) => p !== not);

type MouthStateProps = MouthBody & {
    phase: MouthPhase;
    /** What a hit and a win do to the phase. */
    hit?: MouthPhase;
    won?: MouthPhase;
    /** What time does to it: moves it on, or nothing. */
    tick?: (pursuit: Pursuit, dt: number) => MouthPhase | undefined;
};

/** One phase of it: what a beat does to it, and what a hit and a win do, are the same everywhere. */
class MouthState extends State<MouthPhase, MouthEvent> {
    readonly to: readonly MouthPhase[];
    override on: Handlers<MouthPhase, MouthEvent>;

    constructor(private readonly props: MouthStateProps) {
        super();
        const { pursuit, phase, hit, won, tick } = props;
        this.to = others(phase);
        this.on = {
            beat: ({ beat }) => pursuit.arrive(beat, phase),
            tick: ({ dt }) => tick?.(pursuit, dt),
            hit: () => hit,
            won: () => won
        };
    }

    override enter() {
        this.props.pursuit.since = 0;
    }
}

type MouthMachineProps = MouthBody;

class MouthMachine extends StateMachine<MouthPhase, MouthEvent> {
    constructor(props: MouthMachineProps) {
        const s = (phase: MouthPhase, more: Omit<ConstructorParameters<typeof MouthState>[0], 'pursuit' | 'phase'> = {}) =>
            new MouthState({ pursuit: props.pursuit, phase, ...more });
        super({
            id: 'mouth',
            initial: 'shut',
            states: {
                shut: s('shut'),
                opening: s('opening', { tick: (p, dt) => ((p.since += dt) >= MOUTH_TIMES.opening ? 'gnashing' : undefined) }),
                gnashing: s('gnashing', { hit: 'gaining', tick: (p, dt) => void p.close(dt) }),
                gaining: s('gaining', { won: 'gnashing', tick: (p, dt) => void p.close(dt, GAP.rush) }),
                lookback: s('lookback', { tick: (p, dt) => ((p.since += dt) >= MOUTH_TIMES.look ? 'hidden' : undefined) }),
                hidden: s('hidden'),
                returning: s('returning', { tick: (p, dt) => ((p.since += dt) >= MOUTH_TIMES.returning ? 'gnashing' : undefined) }),
                gone: s('gone')
            }
        });
    }
}

export type PursuitProps = {
    /** Tells the world what the mouth does. */
    emit: (fact: StoryFact) => void;
    /** The story: whether anything runs against a clock (not under reduced motion). */
    story: { readonly clocked: boolean };
};

export class Pursuit {
    /** How far behind you it is, along the street. */
    gap: number = GAP.start;
    /** Seconds in the phase now, and into the leg's run. */
    since = 0;
    private beat = '';
    readonly machine: MouthMachine;

    constructor(private readonly props: PursuitProps) {
        this.machine = new MouthMachine({ pursuit: this });
        this.machine.start();
        this.machine.onChange(() => this.tell());
    }

    get phase() {
        return this.machine.state;
    }

    /** A new visit: it is shut again, the gap at its start. */
    begin = () => {
        this.gap = GAP.start;
        this.beat = '';
        if (this.machine.state !== 'shut') this.machine.force('shut');
        this.tell();
    };

    /** The phase a beat moves it to (none: it stays), as the beat is noted; under less motion there is no look back, it is just gone from sight. */
    arrive = (beat: string, now: MouthPhase): MouthPhase | undefined => {
        this.beat = beat;
        const next = phaseOf(beat, now);
        if (next === 'lookback' && !this.props.story.clocked) return now === 'hidden' ? undefined : 'hidden';
        return next === now ? undefined : next;
    };

    /** A beat of the story begins. */
    enter = (beat: string) => {
        const was = this.machine.state;
        this.machine.send({ type: 'beat', beat });
        // a move tells the world itself; a beat that moves nothing still changes what is drawn
        if (this.machine.state === was) this.tell();
    };

    /** Time passes (the wall's seconds): the run closes it, and the look back at the turn plays. */
    tick = (dt: number) => {
        if (!this.props.story.clocked) return;
        const before = this.gap;
        this.machine.send({ type: 'tick', dt });
        if (this.gap !== before) this.tell();
    };

    /** You were hit: it gains. */
    hit = () => {
        this.gap = gapAfter(this.gap, 'hit');
        this.machine.send({ type: 'hit' });
        this.tell();
    };

    /** A kill or a clean dodge: you gain a stretch. */
    win = (how: 'kill' | 'clean') => {
        this.gap = gapAfter(this.gap, how);
        this.machine.send({ type: 'won' });
        this.tell();
    };

    /** A run closes the gap (`rate` times as fast once it is gaining). */
    close = (dt: number, rate = 1) => void (this.gap = gapClosed(this.gap, dt * rate));

    /** What the world was last told: for one built late. */
    get told(): Extract<StoryFact, { type: 'pursued' }> {
        const phase = this.machine.state;
        const drawn = (['opening', 'gnashing', 'gaining', 'lookback'] as const).some((p) => p === phase) && (SEEN_IN as readonly string[]).includes(this.beat);
        return {
            type: 'pursued',
            phase,
            gap: this.gap,
            closing: this.props.story.clocked ? (({ gnashing: GAP.closing, gaining: GAP.closing * GAP.rush } as Partial<Record<MouthPhase, number>>)[phase] ?? 0) : 0,
            shown: drawn,
            running: this.beat.startsWith('chase')
        };
    }

    /** The world is told where it stands. */
    private tell = () => this.props.emit(this.told);
}
