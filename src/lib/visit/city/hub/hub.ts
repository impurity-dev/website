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
import { construct, type Make } from '#lib/core/make';
import { token } from '#lib/core/scope';
import { Tally } from '#lib/core/tally';
import { StateMachine, type StateDef } from '#lib/core/state-machine';
import { hops, landmark, lengthOfWay, rising, sinkAll, TERRAIN } from '#lib/visit/city/metropolis/index';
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
    /** Makes the parts this builds for itself; the default calls `new`. */
    make?: Make;
    /** The Watcher, as far as the journey asks of it (read live). */
    watcher?: { readonly ghost: boolean };
};

/** The city's journey: the hub's machine and the chapter in hand beside it (see the top). */
/** The city's journey: one per visit scope. */
export const HUB = token<Hub>('hub');

export class Hub {
    protected readonly make: Make;
    readonly world: InstanceType<typeof HubBox>;
    readonly chapter: StateMachine<ChapterState, ChapterEvent>;
    readonly machine: StateMachine<HubState, HubEvent>;
    readonly owns = owns;
    private readonly watcher: { readonly ghost: boolean };
    private index = 0;
    private current_: Puzzle<HubBox> | undefined;
    /** The ways that have been opened, and how far each one's wave has come. */
    private readonly waves = new Tally();
    private said: string[] = [];
    private since = 0;
    private readonly spoken = new Set<(lines: string[]) => void>();
    private readonly fixes = new Set<(toward: string) => void>();
    /** While a command is being answered its lines go in the reply, not out to the listeners. */
    private quiet = false;
    /** The sections whose buildings the crew has pointed out. */
    private readonly shown = new Set<string>();
    /** The wards the crew has had its say about. */
    private readonly talked = new Set<WardId>();
    /** Whether the top was reached. */
    private climbed = false;
    /** The chapter being begun was opened before the visitor came to it. */
    private behind = false;

    constructor(props: HubProps = {}) {
        this.make = props.make ?? construct;
        this.world = this.make(HubBox);
        this.watcher = props.watcher ?? { ghost: false };
        this.chapter = new StateMachine<ChapterState, ChapterEvent>({
            id: 'chapter',
            initial: 'here',
            states: {
                here: {
                    to: ['investigating'],
                    on: { begin: () => 'investigating', ran: () => 'investigating' }
                },
                investigating: {
                    to: ['solved'],
                    // the puzzle's own machine lives inside: its steps show in the path
                    child: {
                        start: () => {
                            const c = this.currentChapter();
                            if (!c) return;
                            this.current_ = this.make(Puzzle, {
                                spec: c.puzzle,
                                world: this.world
                            });
                            this.current_.start();
                            // a way opened already has nothing to say about what is in it
                            if (this.opened(c)) return;
                            const line = this.current_.say();
                            this.speak([...c.intro, ...(line ? [line] : [])]);
                        },
                        stop: () => this.current_?.stop(),
                        path: () => this.current_?.machine.path() ?? []
                    },
                    on: {
                        ran: () => {
                            this.current_?.check();
                            return this.current_?.solved ? 'solved' : undefined;
                        },
                        skip: () => {
                            this.current_?.solve();
                            return 'solved';
                        }
                    }
                },
                solved: {
                    to: ['emerging', 'crossing', 'there'],
                    enter: () => {
                        const c = this.currentChapter();
                        if (!c) return;
                        this.open(c);
                        if (this.behind) return;
                        this.speak(c.solved);
                        this.fixes.forEach((f) => f(landmark(c.to).names[0]));
                    },
                    on: { tick: () => 'emerging', depart: () => 'crossing', arrived: () => 'there' }
                },
                emerging: {
                    to: ['crossing', 'there'],
                    on: { depart: () => 'crossing', arrived: () => 'there' }
                },
                crossing: { to: ['there'], on: { arrived: () => 'there' } },
                // arrived: the next crossing, if there is one, begins where this ended
                there: {
                    to: ['here'],
                    on: { next: () => (CHAPTERS[this.index] ? 'here' : undefined) }
                }
            }
        });
        const arrive = ({ node }: { node: string }) => {
            const next = arrivedAt(node);
            return next === this.machine.state ? undefined : next;
        };
        const depart = () => (this.machine.is('chapter') ? undefined : 'chapter');
        const states: Record<HubState, StateDef<HubState, HubEvent>> = {
            arriving: { to: ['chapter'], on: { begin: () => 'chapter' } },
            chapter: { to: ['at-door', 'finale'], on: { arrive } },
            'at-door': {
                to: ['chapter', 'finale'],
                // the ground that is up sinks while you wait, so that nothing stands in front of the door
                enter: () => {
                    for (const way of this.waves.names()) rising[way].aside = true;
                },
                exit: () => {
                    for (const way of this.waves.names()) rising[way].aside = false;
                },
                on: { arrive, depart }
            },
            finale: {
                to: ['chapter', 'at-door'],
                enter: () => {
                    this.climbed = true;
                    // the view from the top: everything opened stands out of the water at once
                    for (const way of this.waves.names()) rising[way].whole = true;
                    this.speak(FINALE);
                },
                exit: () => {
                    for (const way of this.waves.names()) rising[way].whole = false;
                },
                on: { arrive, depart }
            }
        };
        this.machine = new StateMachine<HubState, HubEvent>({
            id: 'hub',
            initial: 'arriving',
            states
        });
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

    private speak = (lines: string[]) => {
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

    private currentChapter = (): Chapter | undefined => CHAPTERS[this.index];
    private opened = (c: Chapter) => this.waves.has(c.way);
    private open = (c: Chapter) => {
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
    private forceOpen = (c: Chapter) => {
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
