/**
 * The arcade's floor as the story holds it: the room to explore (`Explorer` over `ARCADE`), and
 * beside it the lessons (a machine with a state per lesson on offer, its puzzle inside), QUORUM's
 * vote while it waits for yours, and what has been done here for the lessons to judge.
 *
 * Offered a typed line, it takes the room's words, `hint`, `skip <lesson>` and an answer to
 * QUORUM; a line it leaves to the shell (`whoami`) it still notes, and where. It tells its owner
 * what the room said (`report`) and what the attendant says and gives (`teach`).
 */
import { construct, type Make } from '#lib/core/make';
import { Tally } from '#lib/core/tally';
import { StateMachine, type Part, type StateDef } from '#lib/core/state-machine';
import { RESUME } from '#lib/content/resume';
import { type Explorer, type ExplorerFactory, type Response } from '#lib/kit/explore';
import { Puzzle } from '#lib/kit/puzzle';
import { grant, type Floor } from '#lib/visit/arcade/acts';
import { TICKET_FACTS } from '#lib/visit/arcade/facts';
import { LESSON_IDS, LESSONS, learned, type LessonId, type Progress } from '#lib/visit/arcade/cabinets/lessons';
import { hiddenIn } from '#lib/visit/arcade/hidden';
import { ARCADE } from './place';
import { TELL_DEFS, type Tell } from '#lib/visit/arcade/tells';
import type { Spot } from './room';

/** The vote QUORUM asks for: a skill of the owner's, as plain words. */
export const QUORUM_PHRASE = (() => {
    const items = RESUME.skills[0]?.items ?? ['three agree'];
    return [...items].sort((a, b) => a.length - b.length)[0].toLowerCase();
})();

/** Seconds QUORUM waits for a vote before letting it go (never a failure: it lapses, as a skip). */
export const QUORUM_SECONDS = 20;

/** Seconds of quiet before the floor offers the lesson's next hint unasked, and again each time. */
export const NUDGE_SECONDS = 25;

/** Lines in a row the room could not follow before the floor offers a hint unasked. */
export const STUMBLES = 2;

/** QUORUM waiting for your vote: the phrase, and seconds left (none: no clock, for reduced motion). */
export type Vote = { phrase: string; left: number | undefined };

/** What the attendant says or gives, and what the floor says of its own. */
export type Taught =
    /** The attendant: a lesson on offer, or a step of it. */
    | { type: 'speak'; say: string }
    /** A lesson done: the attendant's word, and a ticket printed with a fact of the owner's. */
    | { type: 'cleared'; lesson: LessonId; say: string; tickets: number; fact: string }
    /** Lines of the floor's own (a hint, QUORUM's vote). */
    | { type: 'said'; lines: string[]; error?: string }
    /** Something a little too knowing, seen (`tells.ts`). */
    | { type: 'glimpsed'; tell: Tell }
    /** Something hidden, noticed by looking twice (`hidden.ts`). */
    | { type: 'noticed'; hidden: string }
    /** QUORUM's vote began, ticked on, or ended (`vote` none). */
    | { type: 'voting'; vote: Vote | undefined };

/** A line offered, and how it was typed (a word Tab finished, a line Up brought back). */
export type Offered = { type: 'input'; line: string; via?: 'tab' | 'history' };

type Lessoned = LessonId | 'done';
type Check = { type: 'check' };

export type ArcadeFloorProps = {
    /** Makes the parts this builds for itself; the default calls `new`. */
    make?: Make;
    /** Makes the room the floor is walked about in. */
    explorers: ExplorerFactory;
    report: (response: Response<Spot, Floor>) => void;
    teach: (taught: Taught) => void;
};

type NotesProps = { room: Explorer<Spot, Floor> };

/** What the lessons judge, read live from the room and the floor's notes. */
class Notes implements Progress {
    looked: string[] = [];
    played: string[] = [];
    visited: Spot[] = [];
    asked: string[] = [];
    helped = false;
    joined = false;

    constructor(private readonly props: NotesProps) {}

    get spot() {
        return this.props.room.spot;
    }
    get listed() {
        return this.props.room.done.listed;
    }
    get read() {
        return this.props.room.done.read;
    }
    get floor() {
        return this.props.room.state;
    }

    reset() {
        this.looked = [];
        this.played = [];
        this.visited = [];
        this.asked = [];
        this.helped = false;
        this.joined = false;
    }
}

export class ArcadeFloor implements Part {
    protected readonly make: Make;
    readonly room: Explorer<Spot, Floor>;
    readonly lessons: StateMachine<Lessoned, Check>;
    /** QUORUM waiting for a vote, and how long it will. */
    private vote: Vote | undefined;
    /** Whether QUORUM's vote runs against a clock (not under reduced motion). */
    clocked = true;
    private cleared = new Set<LessonId>();
    /** What the lessons judge: the room's, and the floor's own notes. */
    private readonly facts: Notes;
    /** What the room said to the line in hand. */
    private answered: Response<Spot, Floor> | undefined;
    private readonly puzzles: Record<LessonId, Puzzle<Progress>>;
    /** The tells seen this visit, and the lesson on offer when each was. */
    private glimpsed = new Map<Tell, Lessoned>();
    /** How often each thing has been looked at. */
    private looks = new Tally();
    /** Who the visitor is (the scan's alias), for what FOUR NINES prints. */
    private alias = 'GUEST';
    /** Seconds since the visitor last typed, and lines in a row the room could not follow. */
    private quiet = 0;
    private stumbled = 0;
    /** The step of a lesson last hinted at: its line is lit up at the prompt. */
    private hinted: string | undefined;
    /** Whether the visitor has been told that `hint` is there. */
    private introduced = false;

    private readonly teach: (taught: Taught) => void;

    constructor(props: ArcadeFloorProps) {
        this.make = props.make ?? construct;
        const { report, teach } = props;
        this.teach = teach;
        this.room = props.explorers({
            def: ARCADE,
            report: (r) => {
                this.answered = r;
                report(r);
            }
        });
        this.facts = this.make(Notes, { room: this.room });
        const progress: Progress = this.facts;
        this.puzzles = Object.fromEntries(LESSONS.map((lesson) => [lesson.id, this.make(Puzzle, { spec: lesson, world: progress })])) as Record<LessonId, Puzzle<Progress>>;
        for (const lesson of LESSONS)
            this.puzzles[lesson.id].onStep(() => {
                // a step of the lesson on offer done: the attendant says what is next
                // (a lesson done, or a puzzle stopping, which counts as going back to its start, says nothing)
                const puzzle = this.puzzles[lesson.id];
                if (this.lessons.is(lesson.id) && puzzle.machine.running && !puzzle.solved) this.say(this.puzzles[lesson.id].say());
            });
        const ids: Lessoned[] = [...LESSON_IDS, 'done'];
        this.lessons = new StateMachine<Lessoned, Check>({
            id: 'lessons',
            initial: 'look',
            states: Object.fromEntries(
                ids.map((id): [Lessoned, StateDef<Lessoned, Check>] => [
                    id,
                    {
                        to: ids.filter((other) => other !== id),
                        // the lesson on offer: the attendant names it, its puzzle follows the room
                        // (the first, as you come in, is the beat's own greeting)
                        enter: (from) => from !== undefined && id !== 'done' && this.say(this.puzzles[id].say()),
                        child:
                            id === 'done'
                                ? undefined
                                : {
                                      start: () => this.puzzles[id].start(),
                                      stop: () => this.puzzles[id].stop(),
                                      path: () => this.puzzles[id].machine.path()
                                  },
                        on: { check: () => (this.next() === id ? undefined : this.next()) }
                    }
                ])
            ) as Record<Lessoned, StateDef<Lessoned, Check>>
        });
    }

    /** Where you stand in the room. */
    get spot(): Spot {
        return this.room.spot;
    }

    /** The room's state: tickets, what you carry, what waits in its machines. */
    get state(): Floor {
        return this.room.state;
    }

    /** How many lessons are done, of how many. */
    get learned() {
        return { done: this.cleared.size, of: LESSONS.length };
    }

    /**
     * A line worth lighting up: what waits to be picked up, or, once a hint has been needed for
     * the step in hand, the line that does it.
     */
    suggest = () => this.room.suggest() ?? this.wanted()?.line;

    /** The step in hand, if it has been hinted at. */
    private wanted = () => {
        const lesson = LESSONS.find((l) => l.id === this.lessons.state);
        if (!lesson) return undefined;
        const step = lesson.steps.find((s) => s.id === this.puzzles[lesson.id].step);
        return step && this.hinted === `${lesson.id}:${step.id}` ? { line: step.line(this.facts) } : undefined;
    };

    /** The next rung of the lesson's hints; from here on its line is lit up too. */
    private hint = (lesson: LessonId) => {
        this.hinted = `${lesson}:${this.puzzles[lesson].step}`;
        return this.puzzles[lesson].hint();
    };

    facing = (line: string) => this.room.facing(line);

    /** The visitor's alias, from the scan: FOUR NINES knows it. */
    call = (alias: string) => {
        this.alias = alias.toUpperCase();
    };

    /** The tells seen so far this visit. */
    get tells(): Tell[] {
        return [...this.glimpsed.keys()];
    }

    /** Begin part way (the admin map): at a spot, with the lessons before `lesson` done. */
    jump = ({ spot, lesson }: { spot?: Spot; lesson?: LessonId }) => {
        if (spot) this.room.put(spot);
        if (!lesson) return;
        for (const id of LESSON_IDS.slice(0, LESSON_IDS.indexOf(lesson))) this.clear(id, '');
    };

    start = () => {
        this.glimpsed = new Map();
        this.looks = new Tally();
        this.cleared = new Set();
        this.facts.reset();
        this.vote = undefined;
        this.quiet = 0;
        this.stumbled = 0;
        this.introduced = false;
        this.hinted = undefined;
        this.room.start();
        this.lessons.start();
    };

    stop = () => {
        this.lessons.stop();
        this.room.stop();
    };

    path = () => [...this.room.path(), ...this.lessons.path()];

    /** FOUR NINES' grant written into the glove, as if the tickets had been turned in (VESPER's handover). */
    grant = () => {
        const outcome = grant(this.room.state);
        if (outcome.state) this.room.adjust(() => outcome.state!);
    };

    /** QUORUM's vote, while it waits for one. */
    get voting(): Vote | undefined {
        return this.vote;
    }

    offer = (event: Offered | { type: string; dt?: number }): boolean => {
        if (!this.room.machine.running) return false;
        // time passes for QUORUM's clock, and for everything else as well
        if (event.type === 'tick') {
            const dt = (event as { dt: number }).dt;
            this.wait(dt);
            this.hush(dt);
            return false;
        }
        if (event.type !== 'input') return false;
        const { line, via } = event as Offered;
        const [name = '', ...args] = line.trim().toLowerCase().split(/\s+/);
        this.quiet = 0;
        const taken = this.hear(name, args, line, via);
        this.judge();
        if (!this.introduced && name !== 'hint') this.introduce();
        return taken;
    };

    /** What a line does here; false if it is left to the shell (though it is noted). */
    private hear = (name: string, args: string[], line: string, via: Offered['via']) => {
        if (this.vote) {
            this.endVote();
            if (line.trim().toLowerCase() === QUORUM_PHRASE) {
                this.facts.joined = true;
                this.teach({
                    type: 'said',
                    lines: ['the third lamp lights. the gate opens. QUORUM: AGREED. it was not your vote it wanted.']
                });
                return true;
            }
            if (name === 'skip' && args[0] !== 'tutorial') {
                this.facts.joined = true;
                this.teach({
                    type: 'said',
                    lines: ['the third lamp stays dark. QUORUM will wait for whoever comes next.']
                });
                return true;
            }
            // anything else: the vote lapses, and the line is taken as it is
        }
        if (name === 'hint') {
            const lesson = this.lessons.state;
            this.teach({
                type: 'said',
                lines: [lesson === 'done' ? 'nothing left to learn in here. it knows.' : this.hint(lesson)]
            });
            return true;
        }
        // `skip <lesson>` (or `skip lesson`, the one on offer): done, ticket and all
        if (name === 'skip' && args.length && args[0] !== 'tutorial') {
            const id = args[0] === 'lesson' ? this.lessons.state : LESSON_IDS.find((l) => l === args[0] || l.startsWith(args[0]));
            if (!id || id === 'done') {
                this.teach({ type: 'said', lines: [], error: `skip: ${args[0]}: no such lesson` });
                return true;
            }
            this.clear(id, 'Fine. Ticket anyway. It will keep.');
            return true;
        }
        this.answered = undefined;
        const from = this.room.spot;
        const taken = this.room.offer({ type: 'input', line });
        const r = this.answered as Response<Spot, Floor> | undefined;
        if (this.room.spot !== from && !this.facts.visited.includes(this.room.spot)) this.facts.visited = [...this.facts.visited, this.room.spot];
        if (taken && r && !r.error) this.notice({ name, args, spot: this.room.spot, walked: this.room.spot !== from });
        if (taken && r) {
            // a line the room could not follow, again and again: a hint, unasked
            this.stumbled = r.error ? this.stumbled + 1 : 0;
            if (this.stumbled >= STUMBLES) this.nudge();
            if (name === 'look' && r.regard && !r.error) this.note('looked', r.regard);
            if (r.deed?.verb === 'play') {
                this.note('played', r.deed.thing);
                if (via) this.facts.helped = true;
                // QUORUM asks for a third vote, once its lesson is in hand
                if (r.deed.thing === 'quorum' && !this.facts.joined) {
                    this.vote = {
                        phrase: QUORUM_PHRASE,
                        left: this.clocked ? QUORUM_SECONDS : undefined
                    };
                    this.teach({ type: 'voting', vote: this.vote });
                    this.teach({
                        type: 'said',
                        lines: ['QUORUM: two lamps agree. the third has waited for you.', `type the vote to join: ${QUORUM_PHRASE}`, '(or skip)']
                    });
                }
            }
            if (r.deed?.verb === 'use' && r.deed.thing === 'bell') this.bell();
            return true;
        }
        if (!taken) this.note('asked', `${name}@${this.room.spot}`);
        return taken;
    };

    /**
     * After a line the room took: a tell, if this moment sets one off (once each, at most one
     * while a lesson is on offer); a thing looked at again; your name where FOUR NINES prints it.
     */
    private notice = (moment: { name: string; args: string[]; spot: Spot; walked: boolean }) => {
        const lesson = this.lessons.state;
        const quiet = lesson === 'done' || ![...this.glimpsed.values()].includes(lesson);
        const order: Lessoned[] = [...LESSON_IDS, 'done'];
        const tell = TELL_DEFS.find((t) => !this.glimpsed.has(t.id) && order.indexOf(lesson) >= order.indexOf(t.lesson) && t.when(moment));
        if (tell && quiet) {
            this.glimpsed.set(tell.id, lesson);
            this.teach({ type: 'said', lines: tell.lines(this.alias) });
            this.teach({ type: 'glimpsed', tell: tell.id });
        }
        const [thing] = moment.args;
        if (moment.name === 'look' && thing) {
            const times = this.looks.add(thing);
            const after = TELL_DEFS.find((t) => this.glimpsed.has(t.id) && t.after?.thing === thing);
            if (after && after !== tell) this.teach({ type: 'said', lines: [after.after!.line] });
            const hidden = hiddenIn(thing);
            if (hidden && times === 2) {
                this.teach({ type: 'said', lines: [hidden.second!] });
                this.teach({ type: 'noticed', hidden: hidden.id });
            }
        }
        if (moment.name === 'cat' && thing === 'strip') this.teach({ type: 'said', lines: [`printed small along the edge: ${this.alias}`] });
    };

    /** Said once, after the first line: that `hint` is there, and that the floor will offer one. */
    private introduce = () => {
        this.introduced = true;
        this.teach({
            type: 'said',
            lines: ['(stuck? type hint for a nudge, and again for the exact line. go quiet for a while and I will offer one.)']
        });
    };

    /** Time without a line typed: past `NUDGE_SECONDS` the lesson's next hint is offered unasked. */
    private hush = (dt: number) => {
        if (this.vote || this.lessons.state === 'done') {
            this.quiet = 0;
            return;
        }
        this.quiet += dt;
        if (this.quiet >= NUDGE_SECONDS) this.nudge();
    };

    /** The lesson's next hint, said unasked (the ladder climbs as it does for `hint`). */
    private nudge = () => {
        this.quiet = 0;
        this.stumbled = 0;
        const lesson = this.lessons.state;
        if (lesson === 'done' || this.vote) return;
        this.teach({ type: 'said', lines: [`hint: ${this.hint(lesson)}`] });
    };

    /** QUORUM's clock: down it runs, and at nothing the vote lapses, as gently as a skip. */
    private wait = (dt: number) => {
        const vote = this.vote;
        if (vote?.left === undefined) return;
        const left = vote.left - dt;
        if (left > 0) {
            const shown = Math.ceil(vote.left * 10) !== Math.ceil(left * 10);
            this.vote = { ...vote, left };
            if (shown) this.teach({ type: 'voting', vote: this.vote });
            return;
        }
        this.endVote();
        this.facts.joined = true;
        this.teach({
            type: 'said',
            lines: ['the clock runs out. the third lamp stays dark. QUORUM will wait for whoever comes next.']
        });
        this.judge();
    };

    private endVote = () => {
        this.vote = undefined;
        this.teach({ type: 'voting', vote: undefined });
    };

    private note = (list: 'looked' | 'played' | 'asked', item: string) => {
        if (!this.facts[list].includes(item)) this.facts[list] = [...this.facts[list], item];
    };

    /** The attendant comes to the bell. */
    private bell = () => {
        const lesson = this.lessons.state;
        if (lesson !== 'done') return this.say(`Can I help? ${this.puzzles[lesson].say() ?? ''}`.trim());
        this.say(
            this.state.carried.includes('sudo')
                ? 'Help yourself. Free play all night. All night.'
                : 'All done? Feed your tickets into the slot: use slot. Access is granted just in time.'
        );
    };

    /** See what the room has come to: lessons done (out of turn too), and the one on offer. */
    private judge = () => {
        const progress: Progress = this.facts;
        for (const lesson of LESSONS) if (!this.cleared.has(lesson.id) && learned(lesson, progress)) this.clear(lesson.id, lesson.cleared);
        for (const id of LESSON_IDS) this.puzzles[id].check();
        this.lessons.send({ type: 'check' });
    };

    /** A lesson done: a ticket for it, and the attendant's word. */
    private clear = (id: LessonId, say: string) => {
        if (this.cleared.has(id)) return;
        this.cleared.add(id);
        this.puzzles[id].solve();
        const fact = TICKET_FACTS[id];
        this.room.adjust((s) => ({ ...s, tickets: s.tickets + 1, stubs: [...s.stubs, fact] }));
        this.teach({ type: 'cleared', lesson: id, say, tickets: this.state.stubs.length, fact });
        this.lessons.send({ type: 'check' });
    };

    /** The first lesson not yet done, in the order they are offered. */
    private next = (): Lessoned => LESSON_IDS.find((id) => !this.cleared.has(id)) ?? 'done';

    private say = (say: string | undefined) => {
        if (say) this.teach({ type: 'speak', say });
    };
}
