/**
 * The Watcher in a place: two machines (`core/machine/state-machine.ts`), pure and driven by what you do there.
 *
 * - `PlaceHunt`: `quiet → sensed → hunting → cornered`. Listing things (`ls`, a ping) is sensed;
 *   a read (`cat`) while it is sensed is hunted; `hide` goes back to sensed; the last place of the
 *   room (the Archive's sealed core) is cornered, and there the fight begins. Left alone, it
 *   quiets again. Nothing locks: every phase takes every command.
 * - `PlaceFight`: three moves, each a word you type as the eye turns (`cat` parries its beam, `cd`
 *   grounds a tendril, `ls` seals the core). A wrong word or a missed turn is a strike; three
 *   strikes lose it, which costs signal and a landmark, never the place. Winning gives no reward.
 */
import { State, StateMachine, type Handlers } from '#lib/core/machine/state-machine';

export type Phase = 'quiet' | 'sensed' | 'hunting' | 'cornered';
type PlaceHuntEvent = { type: 'listed' } | { type: 'read' } | { type: 'hid' } | { type: 'cornered' } | { type: 'tick'; dt: number } | { type: 'over' } | { type: 'left' };

/** Seconds until a sensed or hunting Watcher loses you, and the lull it gives you after a fight. */
export const HUNT = { lull: 25, calm: 12 } as const;

type HuntBody = { hunt: PlaceHunt };

type PlaceHuntQuietStateProps = HuntBody;

/** Nothing is looking. */
class PlaceHuntQuietState extends State<Phase, PlaceHuntEvent> {
    readonly to = ['sensed'] as const;
    override on = { listed: () => 'sensed' as const };

    constructor(private readonly props: PlaceHuntQuietStateProps) {
        super();
    }

    override enter() {
        this.props.hunt.idle = 0;
    }
}

type PlaceHuntSensedStateProps = HuntBody;

/** It senses you: listing things is enough. */
class PlaceHuntSensedState extends State<Phase, PlaceHuntEvent> {
    readonly to = ['quiet', 'hunting', 'cornered'] as const;
    override on: Handlers<Phase, PlaceHuntEvent>;

    constructor(private readonly props: PlaceHuntSensedStateProps) {
        super();
        const { hunt } = props;
        this.on = {
            read: () => 'hunting',
            cornered: () => 'cornered',
            listed: () => void (hunt.idle = 0),
            tick: ({ dt }) => ((hunt.idle += dt) >= HUNT.lull ? 'quiet' : undefined),
            left: () => 'quiet'
        };
    }

    override enter() {
        this.props.hunt.idle = 0;
    }
}

type PlaceHuntHuntingStateProps = HuntBody;

/** It hunts you: a read while it is sensed. */
class PlaceHuntHuntingState extends State<Phase, PlaceHuntEvent> {
    readonly to = ['sensed', 'quiet', 'cornered'] as const;
    override on: Handlers<Phase, PlaceHuntEvent>;

    constructor(private readonly props: PlaceHuntHuntingStateProps) {
        super();
        const { hunt } = props;
        this.on = {
            hid: () => 'sensed',
            cornered: () => 'cornered',
            tick: ({ dt }) => ((hunt.idle += dt) >= HUNT.lull * 2 ? 'sensed' : undefined),
            left: () => 'quiet'
        };
    }

    override enter() {
        this.props.hunt.idle = 0;
    }
}

/** Cornered: the fight begins. */
class PlaceHuntCorneredState extends State<Phase, PlaceHuntEvent> {
    readonly to = ['sensed', 'quiet'] as const;
    override on = { over: () => 'sensed' as const, left: () => 'quiet' as const };
}

type PlaceHuntMachineProps = HuntBody;

/** How much the Watcher knows of you in a place. */
class PlaceHuntMachine extends StateMachine<Phase, PlaceHuntEvent> {
    constructor(props: PlaceHuntMachineProps) {
        super({
            id: 'hunt',
            initial: 'quiet',
            states: {
                quiet: new PlaceHuntQuietState(props),
                sensed: new PlaceHuntSensedState(props),
                hunting: new PlaceHuntHuntingState(props),
                cornered: new PlaceHuntCorneredState()
            }
        });
    }
}

export class PlaceHunt {
    idle = 0;
    private readonly machine = new PlaceHuntMachine({ hunt: this });

    constructor() {
        this.machine.start();
    }

    get phase(): Phase {
        return this.machine.state;
    }
    listed = () => this.machine.send({ type: 'listed' });
    read = () => this.machine.send({ type: 'read' });
    hid = () => this.machine.send({ type: 'hid' });
    cornered = () => this.machine.send({ type: 'cornered' });
    over = () => this.machine.send({ type: 'over' });
    left = () => this.machine.send({ type: 'left' });
    tick = (dt: number) => this.machine.send({ type: 'tick', dt });
    dispose = () => this.machine.stop();
}

/** The words of the fight, in order: what each is for, and the command that does it. */
export const MOVES = [
    { id: 'parry', word: 'cat' },
    { id: 'ground', word: 'cd' },
    { id: 'seal', word: 'ls' }
] as const;
type Word = (typeof MOVES)[number]['word'];

/** Seconds the eye gives to each move, strikes that lose it, and what losing costs. */
export const FIGHT = { window: 6, strikes: 3, loss: { signal: 20, landmarks: 1 } } as const;

export type PlaceFightState = 'idle' | 'parry' | 'ground' | 'seal' | 'won' | 'lost';
type PlaceFightEvent = { type: 'begin' } | { type: 'reset' } | { type: 'typed'; word: string } | { type: 'tick'; dt: number };

type FightBody = { fight: PlaceFight };

/** Before it begins, or once it is over: a reset goes back to the start. */
class PlaceFightIdleState extends State<PlaceFightState, PlaceFightEvent> {
    readonly to = ['parry'] as const;
    override on = { begin: () => 'parry' as const };
}

class PlaceFightEndedState extends State<PlaceFightState, PlaceFightEvent> {
    readonly to = ['idle'] as const;
    override on = { reset: () => 'idle' as const };
}

type PlaceFightMoveStateProps = FightBody & { id: 'parry' | 'ground' | 'seal'; word: Word; next: PlaceFightState };

/** A move waiting for its word: right goes on, wrong or late is a strike. */
class PlaceFightMoveState extends State<PlaceFightState, PlaceFightEvent> {
    readonly to: readonly PlaceFightState[] = ['parry', 'ground', 'seal', 'won', 'lost'];
    override on: Handlers<PlaceFightState, PlaceFightEvent>;

    constructor(private readonly props: PlaceFightMoveStateProps) {
        super();
        const { fight, id, word, next } = props;
        const strike = (): PlaceFightState => {
            fight.left = FIGHT.window;
            return ++fight.strikes >= FIGHT.strikes ? 'lost' : id;
        };
        this.on = {
            typed: ({ word: typed }) => (typed === word ? next : strike()),
            tick: ({ dt }) => ((fight.left -= dt) <= 0 ? strike() : undefined)
        };
    }

    override enter() {
        this.props.fight.left = FIGHT.window;
    }
}

type PlaceFightMachineProps = FightBody;

/** The fight in a place: idle, three moves, won or lost. */
class PlaceFightMachine extends StateMachine<PlaceFightState, PlaceFightEvent> {
    constructor(props: PlaceFightMachineProps) {
        super({
            id: 'fight',
            initial: 'idle',
            states: {
                idle: new PlaceFightIdleState(),
                parry: new PlaceFightMoveState({ ...props, id: 'parry', word: 'cat', next: 'ground' }),
                ground: new PlaceFightMoveState({ ...props, id: 'ground', word: 'cd', next: 'seal' }),
                seal: new PlaceFightMoveState({ ...props, id: 'seal', word: 'ls', next: 'won' }),
                won: new PlaceFightEndedState(),
                lost: new PlaceFightEndedState()
            }
        });
    }
}

export class PlaceFight {
    /** Strikes taken, and seconds left on this move. */
    strikes = 0;
    left: number = FIGHT.window;
    private readonly machine: PlaceFightMachine;

    constructor() {
        this.machine = new PlaceFightMachine({ fight: this });
        this.machine.start();
    }

    get state(): PlaceFightState {
        return this.machine.state;
    }
    /** Whether a move is waiting for a word. */
    get live() {
        return ['parry', 'ground', 'seal'].includes(this.state);
    }
    begin = () => this.machine.send({ type: 'begin' });
    typed = (word: string) => this.machine.send({ type: 'typed', word });
    tick = (dt: number) => this.machine.send({ type: 'tick', dt });
    /** Back to the start once it is over, for the next time. */
    reset = () => {
        this.machine.send({ type: 'reset' });
        this.strikes = 0;
        this.left = FIGHT.window;
    };
    dispose = () => this.machine.stop();
}
