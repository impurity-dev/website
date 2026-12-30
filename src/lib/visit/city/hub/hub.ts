/**
 * The hub's machine: one state machine across the whole of the city's journey.
 *
 *   hub:     arriving → chapter ⇄ at-door | finale (the tower's summit)
 *   chapter: here → investigating → solved → emerging → crossing → there → (the next chapter: here)
 *            (investigating holds the puzzle's own machine: its steps)
 *
 * The chapter's machine runs beside the hub's, not inside one of its states: going to a door or
 * up the tower must not forget the crossing in hand.
 *
 * A chapter is a crossing from one place to the next with a puzzle in the way; fixing the puzzle
 * makes the way rise out of the water, and the visitor may then walk it. Nothing here draws:
 * `rising` (city/terrain.ts) says how far each way has come, and the city draws it.
 */
import { token } from '#lib/core/lifecycle/scope';
import { Tally } from '#lib/core/data/tally';
import { State, StateMachine, type Handlers, type Part } from '#lib/core/machine/state-machine';
import { hops, landmark, lengthOfWay, rising, sinkAll, TERRAIN, type CityWay } from '#lib/visit/city/metropolis/index';
import { BUILDINGS, type WardId } from '#lib/sims/topology';
import { CHAPTERS, FINALE, WARD_TALK, type Chapter } from './chapters';
import { Puzzle } from '#lib/kit/puzzle';
import { HubBox, owns, type Reply } from './box';

type ChapterState = 'here' | 'investigating' | 'solved' | 'emerging' | 'crossing' | 'there';
type ChapterEvent = { type: 'begin' } | { type: 'ran' } | { type: 'skip' } | { type: 'tick' } | { type: 'depart' } | { type: 'arrived' } | { type: 'next' };

type HubState = 'arriving' | 'chapter' | 'at-door' | 'finale';
type HubEvent = { type: 'begin' } | { type: 'arrive'; node: string } | { type: 'depart' };

export type Told = { lines: string[]; error?: string; said?: string[] };

/** Where an arrival takes the hub: a door, the summit, or on along the road. */
const arrivedAt = (node: string): HubState => {
    const { kind } = landmark(node);
    return kind === 'door' ? 'at-door' : kind === 'summit' ? 'finale' : 'chapter';
};

/** Which chapters a way from one landmark to another has to cross, in order. */
const crossings = (from: string, to: string): Chapter[] => {
    const path = hops(from, to) ?? [];
    const out: Chapter[] = [];
    for (let i = 1; i < path.length; i++) {
        const c = CHAPTERS.find((x) => (x.from === path[i - 1] && x.to === path[i]) || (x.to === path[i - 1] && x.from === path[i]));
        if (c) out.push(c);
    }
    return out;
};

export type HubProps = {
    /** The Watcher, as far as the journey asks of it (read live). */
    watcher?: { readonly ghost: boolean };
};

/** The city's journey: the hub's machine and the chapter in hand beside it (see the top). */
type HubBody = { hub: Hub };

type ChapterPuzzleProps = HubBody;

/** The puzzle of the chapter in hand, run as the part inside `investigating`: its steps show in the path. */
class ChapterPuzzle implements Part {
    constructor(private readonly props: ChapterPuzzleProps) {}

    start = () => {
        const { hub } = this.props;
        const c = hub.currentChapter();
        if (!c) return;
        hub.current_ = new Puzzle({ spec: c.puzzle, world: hub.world });
        hub.current_.start();
        // a way opened already has nothing to say about what is in it
        if (hub.opened(c)) return;
        const line = hub.current_.say();
        hub.speak([...c.intro, ...(line ? [line] : [])]);
    };

    stop = () => this.props.hub.current_?.stop();
    path = () => this.props.hub.current_?.machine.path() ?? [];
}

/** At a landmark, with its crossing yet to look into. */
class ChapterHereState extends State<ChapterState, ChapterEvent> {
    readonly to = ['investigating'] as const;
    override on = { begin: () => 'investigating' as const, ran: () => 'investigating' as const };
}

type ChapterInvestigatingStateProps = HubBody;

/** Looking into what is in the way: the puzzle runs inside. */
class ChapterInvestigatingState extends State<ChapterState, ChapterEvent> {
    readonly to = ['solved'] as const;
    override readonly child: Part;
    override on: Handlers<ChapterState, ChapterEvent>;

    constructor(props: ChapterInvestigatingStateProps) {
        super();
        const { hub } = props;
        this.child = new ChapterPuzzle(props);
        this.on = {
            ran: () => {
                hub.current_?.check();
                return hub.current_?.solved ? 'solved' : undefined;
            },
            skip: () => {
                hub.current_?.solve();
                return 'solved';
            }
        };
    }
}

type ChapterSolvedStateProps = HubBody;

/** What was in the way is fixed: the way opens. */
class ChapterSolvedState extends State<ChapterState, ChapterEvent> {
    readonly to = ['emerging', 'crossing', 'there'] as const;
    override on = { tick: () => 'emerging' as const, depart: () => 'crossing' as const, arrived: () => 'there' as const };

    constructor(private readonly props: ChapterSolvedStateProps) {
        super();
    }

    override enter() {
        const { hub } = this.props;
        const c = hub.currentChapter();
        if (!c) return;
        hub.open(c);
        if (hub.behind) return;
        hub.speak(c.solved);
        hub.fixes.forEach((f) => f(landmark(c.to).names[0]));
    }
}

class ChapterEmergingState extends State<ChapterState, ChapterEvent> {
    readonly to = ['crossing', 'there'] as const;
    override on = { depart: () => 'crossing' as const, arrived: () => 'there' as const };
}

class ChapterCrossingState extends State<ChapterState, ChapterEvent> {
    readonly to = ['there'] as const;
    override on = { arrived: () => 'there' as const };
}

type ChapterThereStateProps = HubBody;

/** Arrived: the next crossing, if there is one, begins where this ended. */
class ChapterThereState extends State<ChapterState, ChapterEvent> {
    readonly to = ['here'] as const;
    override on: Handlers<ChapterState, ChapterEvent>;

    constructor(props: ChapterThereStateProps) {
        super();
        this.on = { next: () => (CHAPTERS[props.hub.index] ? 'here' : undefined) };
    }
}

type ChapterMachineProps = HubBody;

/** The crossing in hand: here, investigating, solved, emerging, crossing, there. */
class ChapterMachine extends StateMachine<ChapterState, ChapterEvent> {
    constructor(props: ChapterMachineProps) {
        super({
            id: 'chapter',
            initial: 'here',
            states: {
                here: new ChapterHereState(),
                investigating: new ChapterInvestigatingState(props),
                solved: new ChapterSolvedState(props),
                emerging: new ChapterEmergingState(),
                crossing: new ChapterCrossingState(),
                there: new ChapterThereState(props)
            }
        });
    }
}

const arrive =
    (hub: Hub): Handlers<HubState, HubEvent>['arrive'] =>
    ({ node }) => {
        const next = arrivedAt(node);
        return next === hub.machine.state ? undefined : next;
    };

const depart = (hub: Hub) => () => (hub.machine.is('chapter') ? undefined : 'chapter');

/** What the states that stand off the way answer: another landmark, or leaving for the chapter. */
const onWay = (hub: Hub): Handlers<HubState, HubEvent> => ({ arrive: arrive(hub), depart: depart(hub) });

class HubArrivingState extends State<HubState, HubEvent> {
    readonly to = ['chapter'] as const;
    override on = { begin: () => 'chapter' as const };
}

type HubChapterStateProps = HubBody;

class HubChapterState extends State<HubState, HubEvent> {
    readonly to = ['at-door', 'finale'] as const;
    override on: Handlers<HubState, HubEvent>;

    constructor(props: HubChapterStateProps) {
        super();
        this.on = { arrive: arrive(props.hub) };
    }
}

type HubAtDoorStateProps = HubBody;

/** At a door: the ground that is up sinks while you wait, so that nothing stands in front of it. */
class HubAtDoorState extends State<HubState, HubEvent> {
    readonly to = ['chapter', 'finale'] as const;
    override on: Handlers<HubState, HubEvent>;

    constructor(private readonly props: HubAtDoorStateProps) {
        super();
        this.on = onWay(props.hub);
    }

    override enter() {
        for (const way of this.props.hub.waves.names()) rising[way].aside = true;
    }

    override exit() {
        for (const way of this.props.hub.waves.names()) rising[way].aside = false;
    }
}

type HubFinaleStateProps = HubBody;

/** The view from the top: everything opened stands out of the water at once. */
class HubFinaleState extends State<HubState, HubEvent> {
    readonly to = ['chapter', 'at-door'] as const;
    override on: Handlers<HubState, HubEvent>;

    constructor(private readonly props: HubFinaleStateProps) {
        super();
        this.on = onWay(props.hub);
    }

    override enter() {
        const { hub } = this.props;
        hub.climbed = true;
        for (const way of hub.waves.names()) rising[way].whole = true;
        hub.speak(FINALE);
    }

    override exit() {
        for (const way of this.props.hub.waves.names()) rising[way].whole = false;
    }
}

type HubMachineProps = HubBody;

/** Where the visitor is in the hub: arriving, at a chapter, at a door, at the finale. */
class HubMachine extends StateMachine<HubState, HubEvent> {
    constructor(props: HubMachineProps) {
        super({
            id: 'hub',
            initial: 'arriving',
            states: { arriving: new HubArrivingState(), chapter: new HubChapterState(props), 'at-door': new HubAtDoorState(props), finale: new HubFinaleState(props) }
        });
    }
}

/** The city's journey: one per visit scope. */
export const HUB = token<Hub>('hub');

export class Hub {
    readonly world: InstanceType<typeof HubBox>;
    readonly chapter: ChapterMachine;
    readonly machine: HubMachine;
    readonly owns = owns;
    private readonly watcher: { readonly ghost: boolean };
    index = 0;
    current_: Puzzle<HubBox> | undefined;
    /** The ways that have been opened, and how far each one's wave has come. */
    readonly waves = new Tally<CityWay>();
    private said: string[] = [];
    private since = 0;
    private readonly spoken = new Set<(lines: string[]) => void>();
    readonly fixes = new Set<(toward: string) => void>();
    /** While a command is being answered its lines go in the reply, not out to the listeners. */
    private quiet = false;
    /** The sections whose buildings the crew has pointed out. */
    private readonly shown = new Set<string>();
    /** The wards the crew has had its say about. */
    private readonly talked = new Set<WardId>();
    /** Whether the top was reached. */
    climbed = false;
    /** The chapter being begun was opened before the visitor came to it. */
    behind = false;

    constructor(props: HubProps = {}) {
        this.world = new HubBox();
        this.watcher = props.watcher ?? { ghost: false };
        this.chapter = new ChapterMachine({ hub: this });
        this.machine = new HubMachine({ hub: this });
    }

    get puzzle() {
        return this.current_;
    }

    /** Where it is: the hub, then the chapter in hand and its puzzle. */
    path = () => [...this.machine.path(), ...this.chapter.path()];

    start = () => {
        this.machine.start();
        this.chapter.start();
        this.machine.send({ type: 'begin' });
    };

    stop = () => {
        this.chapter.stop();
        this.machine.stop();
    };

    reset = () => {
        this.stop();
        this.world.reset();
        this.index = 0;
        this.current_ = undefined;
        this.waves.clear();
        sinkAll();
        this.said = [];
        this.since = 0;
        this.shown.clear();
        this.talked.clear();
        this.climbed = false;
        this.start();
    };

    /**
     * Stand at a landmark as if the journey had led there (the admin map): from a fresh
     * start, every crossing on the way is done.
     */
    jump = (node: string) => {
        this.reset();
        this.quietly(() => {
            this.advance(CHAPTERS.indexOf(crossings(CHAPTERS[0].from, node).at(-1)!) + 1);
            this.arrived(node);
        });
        this.said = [];
    };

    /** The crew's lines since last asked for. */
    drain = () => {
        const out = this.said;
        this.said = [];
        return out;
    };

    /** Told when what was in the way is fixed, with where the way leads. */
    onSolved = (f: (toward: string) => void) => {
        this.fixes.add(f);
        return () => void this.fixes.delete(f);
    };

    onSaid = (f: (lines: string[]) => void) => {
        this.spoken.add(f);
        return () => void this.spoken.delete(f);
    };

    /** Time passes: every way that has been opened rises in a wave from its start. */
    tick = (dt: number) => {
        this.world.tick(dt);
        // a puzzle can be solved by waiting (a backlog draining): look at the world now and then
        this.since += dt;
        if (this.since >= 0.5 && this.chapter.is('investigating')) {
            this.since = 0;
            this.chapter.send({ type: 'ran' });
        }
        this.chapter.send({ type: 'tick' });
        for (const [id, wave] of this.waves) {
            const length = lengthOfWay(id);
            const next = Math.min(length + TERRAIN.ahead, wave + TERRAIN.wave * dt);
            this.waves.set(id, next);
            rising[id].revealed = next;
        }
    };

    /** Whether the way from one landmark to another is open: undefined, or why not. */
    gate = (from: string | undefined, to: string): string | undefined => {
        if (!from) return undefined;
        const shut = crossings(from, to).filter((c) => !this.opened(c));
        if (!shut.length) return undefined;
        if (this.watcher.ghost) {
            shut.forEach(this.forceOpen);
            return undefined;
        }
        const first = shut[0];
        const name = landmark(first.to).names[0];
        if (first !== this.currentChapter()) return `go: the way on to ${name} is shut. first, go as far as ${landmark(first.from).names[0]}.`;
        return `go: the way to ${name} is under the water. ${this.current_?.say() ?? ''} (type 'hint' for help, 'skip puzzle' to skip it)`.trim();
    };

    /** The visitor has welcomed to the hub: the crew says what is in the way. */
    welcome = () => void this.chapter.send({ type: 'begin' });

    skip = (): string[] =>
        this.quietly(() => {
            const c = this.currentChapter();
            if (!c || !this.chapter.is('here', 'investigating')) return ['there is nothing to skip here.'];
            this.forceOpen(c);
            return ['you wave a hand and the machine fixes itself. (skipped)', ...this.drain()];
        });

    hint = (): string[] => {
        const puzzle = this.current_;
        if (!puzzle || puzzle.solved || !this.chapter.is('investigating')) return ['no hint: nothing is wrong here now.'];
        return [puzzle.hint()];
    };

    /** The visitor set off from a landmark: the ways from it stop showing all of themselves. */
    departed = (from: string | undefined) => {
        this.machine.send({ type: 'depart' });
        this.chapter.send({ type: 'depart' });
        for (const c of CHAPTERS) if (c.from === from || c.to === from) rising[c.way].whole = false;
    };

    /** The visitor has come to a landmark. */
    arrived = (node: string) => {
        const { kind, ward } = landmark(node);
        let c = this.currentChapter();
        // a ghost may go through several ways at once: every crossing behind the visitor is done
        while (c && this.opened(c) && !this.chapter.is('there')) {
            const next = CHAPTERS[this.index + 1];
            // a door in the ward the way leads to is as good as its plaza
            const reached = ward === landmark(c.to).ward;
            if (!reached && !(next && this.opened(next))) break;
            this.chapter.send({ type: 'arrived' });
            if (reached) this.speak(c.arrived ?? []);
            if (!next) break;
            this.index++;
            this.chapter.send({ type: 'next' });
            this.begin();
            c = this.currentChapter();
        }
        if (kind === 'plaza') this.pointOut(ward);
        this.machine.send({ type: 'arrive', node });
    };

    /** The ward the journey leads to next, for the signal; nothing once it has all been seen. */
    next = (): WardId | undefined => {
        const c = this.currentChapter();
        if (!c || this.chapter.is('there')) return this.climbed ? undefined : 'tower';
        return landmark(this.opened(c) ? c.to : c.from).ward;
    };

    /** A command of the machine's own shell, or ls/cat of one of its paths. */
    exec = (name: string, args: string[]): Told =>
        this.quietly(() => {
            const { world } = this;
            let reply: Reply;
            if (name === 'ls') reply = world.ls(args.find((a) => a !== '-l') ?? '/', args.includes('-l'));
            else if (name === 'cat') reply = world.cat(args[0] ?? '');
            else if (name === 'mount') reply = world.mount(args);
            else if (name === 'umount') reply = world.umount(args);
            else if (name === 'lsblk') reply = world.lsblk();
            else if (name === 'df') reply = world.df();
            else if (name === 'systemctl') reply = world.systemctl(args);
            else if (name === 'journalctl') reply = world.journalctl(args);
            else if (name === 'ss') reply = world.ss();
            else if (name === 'curl') reply = world.curl(args);
            else if (name === 'chmod') reply = world.chmod(args);
            else if (name === 'ssh') reply = world.ssh(args);
            else if (name === 'replay') reply = world.replay(args);
            else reply = { lines: [], error: `${name}: command not found` };
            this.chapter.send({ type: 'ran' });
            return { ...reply, said: this.drain() };
        });

    speak = (lines: string[]) => {
        if (!lines.length) return;
        if (this.quiet) this.said.push(...lines);
        else this.spoken.forEach((f) => f(lines));
    };

    private quietly = <T>(f: () => T): T => {
        this.quiet = true;
        try {
            return f();
        } finally {
            this.quiet = false;
        }
    };

    currentChapter = (): Chapter | undefined => CHAPTERS[this.index];
    opened = (c: Chapter) => this.waves.has(c.way);
    open = (c: Chapter) => {
        if (!this.waves.has(c.way)) this.waves.set(c.way, 0);
    };

    /** Start the chapter in hand: the crew says what is in its way. */
    private begin = () => {
        const c = this.currentChapter();
        // opened already (a ghost went through): nothing left to puzzle over, or to say
        this.behind = !!c && this.opened(c);
        this.chapter.send({ type: 'begin' });
        if (this.behind) this.chapter.send({ type: 'skip' });
        this.behind = false;
    };

    /** Point out the buildings of a ward the first time the visitor comes to it. */
    private pointOut = (ward: WardId) => {
        const talk = WARD_TALK[ward];
        if (talk && !this.talked.has(ward)) {
            this.talked.add(ward);
            this.speak([talk]);
        }
        for (const [section, building] of Object.entries(BUILDINGS)) {
            if (this.shown.has(section) || landmark(`door:${section}`).ward !== ward) continue;
            this.shown.add(section);
            this.speak([`[ORIN] You can reach ${building.name} from here (${building.why}). 'go ${section}' takes you to it.`]);
        }
    };

    /** Leave a chapter solved at once (ghost, skip): its way will rise. */
    forceOpen = (c: Chapter) => {
        this.open(c);
        if (c === this.currentChapter() && this.chapter.is('here', 'investigating')) {
            this.chapter.send({ type: 'begin' });
            this.chapter.send({ type: 'skip' });
        }
    };

    /** Everything before chapter `count` done, its ways risen, and that one still to begin. */
    private advance = (count: number) => {
        for (const c of CHAPTERS.slice(0, count)) {
            this.waves.set(c.way, lengthOfWay(c.way) + TERRAIN.ahead);
            rising[c.way].revealed = this.waves.get(c.way)!;
        }
        while (this.index < count) {
            this.begin();
            this.chapter.send({ type: 'arrived' });
            if (!CHAPTERS[this.index + 1]) break;
            this.index++;
            this.chapter.send({ type: 'next' });
        }
    };
}
