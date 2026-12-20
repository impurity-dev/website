/**
 * A fight in a leg of the chase (docs/machines/watcher-and-fight.md): one of those after you
 * comes for you, and the deck can put it down in time. It waits for its moment on the leg's
 * clock (the wall's), comes (a husk is picked and gets ready; from here it is on the world's
 * clock, which the story puts back to full speed), and is open for its window: killed in it, it is
 * over; let the window run out and it has you (signal lost, never below the floor); run on (`cd`)
 * and you are gone before it lands. Never against a clock under reduced motion: there it is
 * evaded as it begins. Pure: the story says what it means, the world shows it.
 */
import { State, StateMachine, type Handlers } from '#lib/core/machine/state-machine';
import { POUNCE, RUSH, slideInReach } from '#lib/visit/street';

/**
 * The kinds of fight. A pounce: one leaps at you, and `sudo kill <pid>` takes it in the air. A
 * strike: one gets inside your reach, and `strike` (the right hand) throws it back. A swarm: they
 * all come at once, and only `sudo pkill husk` takes them. An ambush is several at once, slowed.
 * A block: one stands in the way you are running, the world all but stopped; either word takes it,
 * and it is timed on the wall's clock.
 */
export type ChaseFightKind = 'pounce' | 'strike' | 'swarm' | 'block' | 'slide';

/**
 * A slide (the wrecked car): one slides back and forth along the aisle behind you, and
 * `sudo kill <pid>` shoots it only while it is in reach (a shot out of reach is lost: the car is
 * no worse for it, and nothing locks). One shot kills it; there are `SLIDERS` of them, one after
 * another, each a different one (owner, 2026-12-17: not three hits on the one).
 */
export const SLIDERS = 3;

/**
 * A fight of a leg: its kind, seconds into the leg (on the wall's clock), what is seen as it
 * comes, and how fast the world runs while it is on (an ambush slows it; else full speed).
 */
export type ChaseFightSpec = { kind: ChaseFightKind; at: number; coming: string; slow?: number };

export type ChaseFightState = 'waiting' | 'coming' | 'open' | 'killed' | 'struck' | 'evaded';

export type ChaseFightEvent =
    /** Time passing: on the world's clock (`dt`, which may be slowed) and the wall's. */
    | { type: 'tick'; dt: number; wall: number }
    /** One of them killed (by its place among the processes); `many`: all at once (`pkill`). */
    | { type: 'killed'; slot: number; many?: boolean }
    /** One in your reach struck with the right hand. */
    | { type: 'smote'; slot: number }
    /** You ran on: whatever was coming lands where you were. */
    | { type: 'left' };

/** The one it is, once picked: its place among the processes, and its PID (what to kill). */
export type Fighter = { slot: number; pid: number };

/** Seconds each part of a fight takes, by kind: getting ready, then the window. */
export const FIGHT_SECONDS: Readonly<Record<ChaseFightKind, { coming: number; open: number }>> = {
    pounce: { coming: POUNCE.crouch, open: POUNCE.flight },
    strike: { coming: RUSH.close, open: 3 },
    swarm: { coming: 1, open: 5 },
    block: { coming: 0.3, open: 4 },
    slide: { coming: 0.4, open: 14 }
};

/** The kinds the right hand can end: those within its reach. */
const REACHED: readonly ChaseFightKind[] = ['strike', 'block'];

/** What to type to end each kind of fight, for the one it is. */
const WORDS: Readonly<Record<ChaseFightKind, (pid: number) => string>> = {
    pounce: (pid) => `sudo kill ${pid}`,
    strike: () => 'strike',
    swarm: () => 'sudo pkill husk',
    block: (pid) => `sudo kill ${pid}`,
    slide: (pid) => `sudo kill ${pid}`
};

/** What a fight asks of the world it is fought in. */
export type ChaseFightWorld = {
    /** The one to come for you now, if any of them can. */
    pick: () => Fighter | undefined;
    /** Whether anything runs against a clock (not under reduced motion). */
    readonly clocked: boolean;
};

export type ChaseFightProps = {
    spec: ChaseFightSpec;
    world: ChaseFightWorld;
    /** The share of its usual time each part takes (quicker later in the chase). */
    quickness?: number;
};

type ChaseBody = { fight: ChaseFight };

/** Before it comes: the leg's clock runs until it is time, if it can be. */
class ChaseWaitingState extends State<ChaseFightState, ChaseFightEvent> {
    readonly to = ['coming', 'evaded'] as const;
    override on: Handlers<ChaseFightState, ChaseFightEvent>;

    constructor(props: ChaseBody) {
        super();
        const { fight } = props;
        this.on = {
            tick: ({ wall }) => {
                fight.clock += wall;
                if (fight.clock < fight.spec.at) return;
                if (!fight.world.clocked) return 'evaded';
                fight.fighter = fight.world.pick();
                return fight.fighter ? 'coming' : undefined;
            },
            left: () => 'evaded'
        };
    }
}

/** Coming (`coming`) or open to be struck at (`open`): it can be killed, or reach you. */
class ChaseLiveState extends State<ChaseFightState, ChaseFightEvent> {
    readonly to: readonly ChaseFightState[];
    override on: Handlers<ChaseFightState, ChaseFightEvent>;

    constructor(private readonly props: ChaseBody & { next: ChaseFightState; seconds: number; to: readonly ChaseFightState[] }) {
        super();
        const { fight, next, seconds } = props;
        this.to = props.to;
        this.on = {
            tick: (e) => ((fight.since += fight.passed(e)) >= seconds ? next : undefined),
            killed: (e) => (fight.ends(e) ? 'killed' : undefined),
            smote: ({ slot }) => (fight.smites(slot) ? 'killed' : undefined),
            left: () => 'evaded'
        };
    }

    override enter() {
        this.props.fight.since = 0;
    }
}

/** Over: killed, struck or evaded. */
class ChaseOverState extends State<ChaseFightState, ChaseFightEvent> {
    readonly to = [] as const;
}

/** One chase fight, from waiting to its end. */
class ChaseFightMachine extends StateMachine<ChaseFightState, ChaseFightEvent> {
    constructor(props: ChaseBody) {
        const { fight } = props;
        const usual = FIGHT_SECONDS[fight.spec.kind];
        const seconds = { coming: usual.coming * fight.quickness, open: usual.open * fight.quickness };
        super({
            id: `fight:${fight.spec.kind}`,
            initial: 'waiting',
            states: {
                waiting: new ChaseWaitingState(props),
                coming: new ChaseLiveState({ ...props, next: 'open', seconds: seconds.coming, to: ['open', 'killed', 'evaded'] }),
                open: new ChaseLiveState({ ...props, next: 'struck', seconds: seconds.open, to: ['killed', 'struck', 'evaded'] }),
                killed: new ChaseOverState(),
                struck: new ChaseOverState(),
                evaded: new ChaseOverState()
            }
        });
    }
}

export class ChaseFight {
    readonly machine: ChaseFightMachine;
    /** Seconds into the leg, on the wall's clock (the world is slowed while ways are offered). */
    clock = 0;
    /** Seconds into what it is doing now. */
    since = 0;
    fighter: Fighter | undefined;

    readonly spec: ChaseFightSpec;
    readonly world: ChaseFightWorld;
    readonly quickness: number;

    constructor(props: ChaseFightProps) {
        const { spec, world, quickness = 1 } = props;
        this.spec = spec;
        this.world = world;
        this.quickness = quickness;
        this.machine = new ChaseFightMachine({ fight: this });
        this.machine.start();
    }

    /** Seconds left in its window, and how long the window is (only while open). */
    get window(): { left: number; seconds: number } | undefined {
        if (!this.machine.is('open')) return undefined;
        const open = FIGHT_SECONDS[this.spec.kind].open * this.quickness;
        return { left: Math.max(0, open - this.since), seconds: open };
    }

    /** Coming or open: it can still be killed, or still have you. */
    get live() {
        return this.machine.is('coming', 'open');
    }

    /** What to type to put it down. */
    get word() {
        return this.fighter ? WORDS[this.spec.kind](this.fighter.pid) : undefined;
    }

    /** Whether the one sliding is in reach now (a slide, once open). */
    get inReach() {
        if (this.spec.kind !== 'slide' || !this.machine.is('open')) return false;
        const usual = FIGHT_SECONDS.slide;
        // it began sliding as it came: the world's clock, `quickness` shorter
        return slideInReach(usual.coming + this.since / this.quickness);
    }

    /** A shot at a slide: lost out of reach, or it hits and puts it down. */
    shoot = (): 'miss' | 'hit' => (this.inReach ? 'hit' : 'miss');

    /** Whether a kill puts this fight down: a swarm only all at once; the rest, the one it is. */
    ends = ({ slot, many }: { slot: number; many?: boolean }) => (this.spec.kind === 'swarm' ? !!many : slot === this.fighter?.slot);

    smites = (slot: number) => REACHED.includes(this.spec.kind) && slot === this.fighter?.slot && this.machine.is('open');

    /** The time a tick is to this fight: the world's, but a block's is the wall's (the world stands). */
    passed = ({ dt, wall }: { dt: number; wall: number }) => (this.spec.kind === 'block' ? wall : dt);

    send = (event: ChaseFightEvent) => this.machine.send(event);
}
