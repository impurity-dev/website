/**
 * A thing hurled at you on a run (`RUN-HURL`, docs/machines/opening.md "A run"): it waits for its
 * moment, is told (`RUN-TELL`: seen, heard, its word shown), then is open for its window
 * (`RUN-DODGE`). The right word in time clears it as a parkour move (`RUN-CLEAN`); a wrong word, or
 * none, and it hits you (`RUN-HIT`: signal lost, never below the floor). The deck may shoot it out
 * of the air instead. Run on past it (`cd`) and it is gone. On the wall's clock: the story slows the
 * world while it is on, so a short run is not over before it lands. None is thrown under reduced
 * motion. Pure: the story says what it means, the world shows it.
 */
import { State, StateMachine, type Handlers } from '#lib/core/machine/state-machine';
import type { ChaseWay, Hurl, HurlPhase } from '#lib/visit/street';

export type DodgePhase = HurlPhase;

export type DodgeEvent =
    /** Time passing, on the wall's clock. */
    | { type: 'tick'; wall: number; left?: number }
    /** A dodge word typed while it is on: the right one clears it, any other is a miss. */
    | { type: 'typed'; word: string }
    /** The deck took it in the air. */
    | { type: 'shot' }
    /** You ran on (or the run is over) before it came. */
    | { type: 'left' };

export type DodgeProps = {
    hurl: Hurl;
    /** The way it is thrown on (none: the first, before the first ways). */
    way: ChaseWay | undefined;
    /** Its moment: `after` seconds (the wall's) from when it was made, or once the run has `left` seconds or fewer (the chase says so on each tick). */
    moment: { after: number } | { left: number };
};

type DodgeBody = { dodge: Dodge };

type DodgeWaitingStateProps = DodgeBody;

/** Before its moment. */
class DodgeWaitingState extends State<DodgePhase, DodgeEvent> {
    readonly to = ['telling', 'gone'] as const;
    override on: Handlers<DodgePhase, DodgeEvent>;

    constructor(props: DodgeWaitingStateProps) {
        super();
        const { dodge } = props;
        this.on = {
            tick: ({ wall, left }) => {
                dodge.clock += wall;
                const { moment } = dodge.props;
                const due = 'after' in moment ? dodge.clock >= moment.after : left !== undefined && left <= moment.left;
                return due ? 'telling' : undefined;
            },
            left: () => 'gone'
        };
    }
}

type DodgeLiveStateProps = DodgeBody & { next: DodgePhase; seconds: number };

/** Told or open: the word clears it, any other dodge word misses, and its time running out hits. */
class DodgeLiveState extends State<DodgePhase, DodgeEvent> {
    readonly to: readonly DodgePhase[];
    override on: Handlers<DodgePhase, DodgeEvent>;

    constructor(private readonly props: DodgeLiveStateProps) {
        super();
        const { dodge, next, seconds } = props;
        this.to = [next, 'cleared', 'hit', 'shot', 'gone'].filter((p, i, all) => all.indexOf(p) === i) as DodgePhase[];
        this.on = {
            tick: ({ wall }) => ((dodge.since += wall) >= seconds ? next : undefined),
            typed: ({ word }) => (word === dodge.props.hurl.word ? 'cleared' : 'hit'),
            shot: () => 'shot',
            left: () => 'gone'
        };
    }

    override enter() {
        this.props.dodge.since = 0;
    }
}

/** Over: cleared, hit, shot, or gone past. */
class DodgeOverState extends State<DodgePhase, DodgeEvent> {
    readonly to = [] as const;
}

type DodgeMachineProps = DodgeBody;

class DodgeMachine extends StateMachine<DodgePhase, DodgeEvent> {
    constructor(props: DodgeMachineProps) {
        const { hurl } = props.dodge.props;
        super({
            id: `dodge:${hurl.kind}`,
            initial: 'waiting',
            states: {
                waiting: new DodgeWaitingState(props),
                telling: new DodgeLiveState({ ...props, next: 'open', seconds: hurl.tell }),
                open: new DodgeLiveState({ ...props, next: 'hit', seconds: hurl.window }),
                cleared: new DodgeOverState(),
                hit: new DodgeOverState(),
                shot: new DodgeOverState(),
                gone: new DodgeOverState()
            }
        });
    }
}

export class Dodge {
    readonly machine: DodgeMachine;
    /** Seconds into what it is doing now, and since it was made (the wall's). */
    since = 0;
    clock = 0;

    constructor(readonly props: DodgeProps) {
        this.machine = new DodgeMachine({ dodge: this });
        this.machine.start();
    }

    get hurl() {
        return this.props.hurl;
    }

    /** Told or open: it is coming, and can still be cleared, shot or land. */
    get live() {
        return this.machine.is('telling', 'open');
    }

    /** Seconds until it reaches you, and how long it takes from first being told. */
    get left() {
        const { tell, window } = this.hurl;
        return Math.max(0, (this.machine.is('telling') ? tell + window : window) - this.since);
    }

    /** Its window, for the screen: how long is left of how long (only while open). */
    get window(): { left: number; seconds: number } | undefined {
        return this.machine.is('open') ? { left: this.left, seconds: this.hurl.window } : undefined;
    }

    send = (event: DodgeEvent) => this.machine.send(event);
}
