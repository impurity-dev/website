import { createExplorer } from '#lib/kit/explore';
import { describe, expect, it } from 'vitest';
import { ArcadeFloor, NUDGE_SECONDS, QUORUM_PHRASE, QUORUM_SECONDS, STUMBLES, type Taught } from './floor';
import { LESSON_IDS, LESSONS } from '#lib/visit/arcade/cabinets/lessons';
import { tellDef } from '#lib/visit/arcade/play/tells';
import { RESUME } from '#lib/content/resume';

/** A floor walked in, with all it taught kept: `type` a line (`via` Tab or history). */
const floor = () => {
    const taught: Taught[] = [];
    const said: string[] = [];
    const f = new ArcadeFloor({
        explorers: createExplorer,
        report: (r) => said.push(...r.lines, ...(r.error ? [r.error] : [])),
        teach: (t) => {
            taught.push(t);
            if (t.type === 'said') said.push(...t.lines, ...(t.error ? [t.error] : []));
        }
    });
    f.start();
    const type = (line: string, via?: 'tab' | 'history') => f.offer({ type: 'input', line, via });
    const spoken = () => taught.flatMap((t) => (t.type === 'speak' || t.type === 'cleared' ? [t.say] : []));
    const tickets = () => taught.filter((t) => t.type === 'cleared').length;
    return { f, type, taught, said, spoken, tickets };
};

/** Every lesson, the way the attendant asks for them. */
const playAll = (type: (line: string, via?: 'tab' | 'history') => boolean) => {
    for (const line of ['ls', 'look doors', 'cd wall', 'cat scores', 'cd row']) type(line);
    type('play packet-run', 'tab');
    type('play quorum');
    type(QUORUM_PHRASE);
    for (const line of ['cd change', 'use changer', 'use changer', 'take token', 'cd claw', 'use claw', 'use claw', 'take prize', 'cd booth', 'whoami', 'use booth', 'take strip'])
        type(line);
};

describe('the arcade’s lessons', () => {
    it('starts at the first, and offers them in order as each is done', () => {
        const { f, type, spoken } = floor();
        expect(f.lessons.state).toBe('look');
        type('ls');
        // a step of the lesson done: the attendant says what is next
        expect(spoken().at(-1)).toBe(LESSONS[0].steps[1].say);
        expect(f.path()).toContain('puzzle:look');
        type('look doors');
        expect(f.lessons.state).toBe('scores');
        expect(spoken().at(-1)).toBe(LESSONS[1].steps[0].say);
        expect(f.state.tickets).toBe(1);
    });

    it('gives a ticket for each of the six, and is done', () => {
        const { f, type, tickets, spoken } = floor();
        playAll(type);
        expect(tickets()).toBe(6);
        expect(f.learned).toEqual({ done: 6, of: 6 });
        expect(f.lessons.state).toBe('done');
        expect(spoken().at(-1)).toBe(LESSONS.at(-1)!.cleared);
        // each lesson named once as it comes up, never again once it is done
        expect(spoken().filter((line) => /high score wall is where/.test(line))).toHaveLength(1);
        expect(spoken().some((line) => /^Welcome to FOUR NINES/.test(line))).toBe(false);
    });

    it('counts a lesson done out of turn', () => {
        const { f, type } = floor();
        for (const line of ['cd booth', 'whoami', 'use booth', 'take strip']) type(line);
        expect(f.learned.done).toBe(1);
        // the one on offer is still the first
        expect(f.lessons.state).toBe('look');
    });

    it('never asks twice for a walk already made, after walking away again', () => {
        const { type, spoken } = floor();
        type('skip lesson');
        type('skip lesson');
        type('cd row');
        type('cd counter');
        type('cd row');
        type('cd door');
        expect(spoken().filter((line) => /down the row, lit for no one/.test(line))).toHaveLength(1);
    });

    it('wants the machine to do the typing in the aisle', () => {
        const { f, type } = floor();
        type('cd row');
        type('play packet-run');
        expect(f.learned.done).toBe(0);
        type('play packet-run', 'history');
        expect(f.learned.done).toBe(1);
    });

    it('takes QUORUM’s vote, or a skip, and never fails you out', () => {
        const { f, type, said } = floor();
        type('cd row');
        type('play quorum');
        expect(said.join(' ')).toContain(QUORUM_PHRASE);
        // anything else lets the vote lapse, and is taken as it is
        type('look quorum');
        expect(f.learned.done).toBe(1);
        type('play quorum');
        type('skip');
        expect(f.voting).toBeUndefined();
        expect(f.learned.done).toBe(2);
        // the phrase is the owner's own skill
        expect(RESUME.skills.flatMap((g) => g.items).map((i) => i.toLowerCase())).toContain(QUORUM_PHRASE);
    });

    it('runs QUORUM’s vote against a slow clock that lapses as gently as a skip', () => {
        const { f, type } = floor();
        const tick = (dt: number) => f.offer({ type: 'tick', dt } as never);
        type('cd row');
        type('play quorum');
        expect(f.voting).toEqual({ phrase: QUORUM_PHRASE, left: QUORUM_SECONDS });
        // time passes for everyone else too: the floor never keeps a tick to itself
        expect(tick(QUORUM_SECONDS / 2)).toBe(false);
        expect(f.voting?.left).toBeCloseTo(QUORUM_SECONDS / 2);
        tick(QUORUM_SECONDS);
        expect(f.voting).toBeUndefined();
        // never a failure: it counts as joined, and the lesson is done
        expect(f.learned.done).toBeGreaterThanOrEqual(1);
        expect(f.lessons.state).not.toBe('quorum');
    });

    it('has no clock on QUORUM under reduced motion, and ends the vote when it is answered', () => {
        const { f, type } = floor();
        f.clocked = false;
        type('cd row');
        type('play quorum');
        expect(f.voting).toEqual({ phrase: QUORUM_PHRASE, left: undefined });
        f.offer({ type: 'tick', dt: 600 } as never);
        expect(f.voting).toBeDefined();
        type(QUORUM_PHRASE);
        expect(f.voting).toBeUndefined();
    });

    it('climbs a hint ladder to the exact line, and lets a lesson be skipped for its ticket', () => {
        const { f, type, said } = floor();
        type('hint');
        type('hint');
        expect(said.at(-1)).toBe('type: ls');
        type('hint');
        expect(said.at(-1)).toBe('type: ls');
        type('skip lesson');
        expect(f.lessons.state).toBe('scores');
        expect(f.state.tickets).toBe(1);
        type('skip booth');
        expect(f.learned.done).toBe(2);
        // a lesson there is not: taken, refused, and nothing is done for it
        expect(type('skip nothing')).toBe(true);
        expect(f.learned.done).toBe(2);
        // a bare skip is the tutorial's, not the floor's
        expect(type('skip')).toBe(false);
        expect(type('skip tutorial')).toBe(false);
    });

    it('lights up the line only once a hint was needed, and not past that step', () => {
        const { f, type } = floor();
        expect(f.suggest()).toBeUndefined();
        type('hint');
        expect(f.suggest()).toBe('ls');
        type('ls');
        expect(f.suggest()).toBeUndefined();
        type('hint');
        expect(f.suggest()).toBe('look doors');
    });

    it('can be played to the end on nothing but the lines lit up', () => {
        const { f, type } = floor();
        f.clocked = false;
        for (let i = 0; i < 60 && f.lessons.state !== 'done'; i++) {
            if (f.voting) type(QUORUM_PHRASE);
            else if (f.suggest()) type(f.suggest()!, 'tab');
            else type('hint');
        }
        expect(f.learned.done).toBe(f.learned.of);
    });

    it('says once, after the first line, that hint is there', () => {
        const { type, said } = floor();
        type('ls');
        type('ls');
        expect(said.filter((l) => l.includes('type hint for a nudge'))).toHaveLength(1);
        // asking for one is its own answer
        const asked = floor();
        asked.type('hint');
        asked.type('ls');
        expect(asked.said.filter((l) => l.includes('type hint for a nudge'))).toHaveLength(1);
    });

    it('offers the next hint unasked when you go quiet, and again each time, climbing the ladder', () => {
        const { f, type, said } = floor();
        const tick = (dt: number) => f.offer({ type: 'tick', dt } as never);
        type('ls');
        const before = said.length;
        tick(NUDGE_SECONDS - 1);
        expect(said.length).toBe(before);
        tick(2);
        expect(said.at(-1)).toMatch(/^hint: /);
        // typing resets the wait
        type('ls');
        const mid = said.length;
        tick(NUDGE_SECONDS - 1);
        expect(said.length).toBe(mid);
        // a second nudge is the next rung, the exact line, from the lesson on offer
        tick(NUDGE_SECONDS);
        tick(NUDGE_SECONDS);
        expect(said.at(-1)).toMatch(/^hint: type: /);
    });

    it('does not nudge over QUORUM’s vote, nor once every lesson is done', () => {
        const a = floor();
        a.f.clocked = false;
        a.type('cd row');
        a.type('play quorum');
        const n = a.said.length;
        a.f.offer({ type: 'tick', dt: NUDGE_SECONDS * 3 } as never);
        expect(a.said.length).toBe(n);
        const b = floor();
        playAll(b.type);
        const m = b.said.length;
        b.f.offer({ type: 'tick', dt: NUDGE_SECONDS * 3 } as never);
        expect(b.said.length).toBe(m);
    });

    it('offers a hint unasked after lines the room could not follow, and not for ones it could', () => {
        const { type, said } = floor();
        type('ls');
        const base = said.filter((l) => l.startsWith('hint: ')).length;
        for (let i = 0; i < STUMBLES - 1; i++) type('use nonsense');
        expect(said.filter((l) => l.startsWith('hint: ')).length).toBe(base);
        type('ls');
        type('use nonsense');
        expect(said.filter((l) => l.startsWith('hint: ')).length).toBe(base);
        for (let i = 0; i < STUMBLES; i++) type('use nonsense');
        expect(said.filter((l) => l.startsWith('hint: ')).length).toBe(base + 1);
    });

    it('leaves shell words to the shell, but notes them', () => {
        const { type } = floor();
        expect(type('whoami')).toBe(false);
        expect(type('theme nord')).toBe(false);
    });

    it('prints a fact of the owner’s on every ticket, each from the résumé and each its own', () => {
        const { f, type, taught } = floor();
        playAll(type);
        const facts = taught.flatMap((t) => (t.type === 'cleared' ? [t.fact] : []));
        expect(facts).toHaveLength(6);
        expect(new Set(facts).size).toBe(6);
        expect(f.state.stubs).toEqual(facts);
        // every word is the résumé's own, never typed into the game
        const true_ = [
            RESUME.profile.focus,
            ...RESUME.metrics.map((m) => `${m.value} ${m.label}`),
            ...RESUME.distributed.map((d) => `${d.title}: ${d.detail}`),
            ...RESUME.experience.map((j) => `${j.role}, ${j.company}`)
        ];
        for (const fact of facts) expect(true_).toContain(fact);
        // the distributed-systems expert is never lost
        expect(facts.join(' ')).toContain(RESUME.profile.focus);
        type('cd counter');
        expect(f.room.facing('cat ticket')).toBeDefined();
    });

    it('prints the fact on a skipped lesson’s ticket too', () => {
        const { f, type, taught } = floor();
        type('skip quorum');
        const cleared = taught.find((t) => t.type === 'cleared');
        expect(cleared).toMatchObject({ lesson: 'quorum' });
        expect(f.state.stubs).toHaveLength(1);
    });

    it('turns the tickets in at the slot for a grant of root in the glove, with or without tickets', () => {
        const broke = floor();
        broke.type('cd counter');
        broke.type('use slot');
        expect(broke.f.state.carried).toEqual(['glove', 'sudo']);
        expect(broke.said.join('\n')).toMatch(/approvals: 0\/6/);
        const { f, type, said } = floor();
        playAll(type);
        type('cd counter');
        type('take glove');
        expect(said.at(-1)).toMatch(/no grant loaded/);
        type('use slot');
        expect(f.state.carried.filter((c) => c === 'glove')).toHaveLength(1);
        expect(f.state.carried).toContain('sudo');
        expect(f.state.tickets).toBe(0);
        expect(said.join('\n')).toMatch(/approvals: 6\/6 tickets/);
        expect(said.join('\n')).toMatch(/access request #11408/);
        // once is enough
        type('use slot');
        expect(said.at(-1)).toMatch(/already/);
        expect(f.state.carried.filter((c) => c === 'sudo')).toHaveLength(1);
    });

    it('grants it unasked as well, as VESPER does if you never went to the counter', () => {
        const { f } = floor();
        f.grant();
        expect(f.state.carried).toContain('sudo');
        f.grant();
        expect(f.state.carried.filter((c) => c === 'sudo')).toHaveLength(1);
    });

    it('points to the slot at the bell once all six are done', () => {
        const { type, spoken } = floor();
        playAll(type);
        type('cd counter');
        type('use bell');
        expect(spoken().at(-1)).toMatch(/use slot/);
    });

    it('brings the attendant to the bell', () => {
        const { type, spoken } = floor();
        type('cd counter');
        type('use bell');
        expect(spoken().at(-1)).toMatch(/^Can I help\?/);
    });

    it('starts over for a new visit', () => {
        const { f, type } = floor();
        playAll(type);
        f.stop();
        f.start();
        expect(f.learned.done).toBe(0);
        expect(f.state.tickets).toBe(0);
        expect(f.path()).toEqual(['arcade:door', 'lessons:look', 'puzzle:list']);
    });

    it('never names what watches, nor says plainly that you are watched', async () => {
        const { LESSONS } = await import('#lib/visit/arcade/cabinets/lessons');
        const words = LESSONS.flatMap((l) => [l.cleared, ...l.steps.flatMap((s) => [s.say, ...s.hints])])
            .join(' ')
            .toLowerCase();
        expect(words).not.toMatch(/watcher|watching you|being watched/);
        expect(LESSON_IDS).toHaveLength(6);
    });
});

describe('the arcade’s tells', () => {
    const glimpsed = (taught: Taught[]) => taught.flatMap((t) => (t.type === 'glimpsed' ? [t.tell] : []));

    it('shows each once, in the order the lessons bring you to them, the receipt last', () => {
        const { f, type, taught } = floor();
        playAll(type);
        type('cd counter');
        expect(glimpsed(taught)).toEqual(['scores', 'demo', 'quorum', 'claw', 'photo', 'receipt']);
        type('cat scores');
        type('cd claw');
        expect(glimpsed(taught)).toHaveLength(6);
        expect(f.tells).toHaveLength(6);
    });

    it('holds one back until its lesson comes: no receipt for walking straight to the counter', () => {
        const { type, taught } = floor();
        type('cd counter');
        type('cd claw');
        type('cd booth');
        expect(glimpsed(taught)).toEqual([]);
    });

    it('shows at most one while a lesson is on offer', () => {
        const { f, type, taught } = floor();
        for (let i = 0; i < 3; i++) type('skip lesson');
        expect(f.lessons.state).toBe('quorum');
        type('cd row');
        type('play packet-run');
        type('play quorum');
        expect(glimpsed(taught)).toEqual(['demo']);
    });

    it('knows your name, though you never gave it', () => {
        const { f, type, said } = floor();
        f.call('void_saint.e1');
        // the board's tell comes with its own lesson
        type('skip lesson');
        type('cd wall');
        type('cat scores');
        expect(said.join('\n')).toContain('0. VOID_SAINT.E1');
        type('cd booth');
        type('use booth');
        type('take strip');
        type('cat strip');
        expect(said.at(-1)).toContain('VOID_SAINT.E1');
    });

    it('rewards looking twice, once, and looking again after a tell', () => {
        const { f, type, taught, said } = floor();
        type('cd claw');
        type('look claw');
        expect(taught.some((t) => t.type === 'noticed')).toBe(false);
        type('look claw');
        expect(taught.filter((t) => t.type === 'noticed')).toEqual([{ type: 'noticed', hidden: 'claw-pile' }]);
        type('look claw');
        expect(taught.filter((t) => t.type === 'noticed')).toHaveLength(1);
        // after the claw's tell, it is back where it was. was it?
        for (let i = 0; i < 4; i++) type('skip lesson');
        type('cd change');
        type('cd claw');
        expect(f.tells).toContain('claw');
        type('look claw');
        expect(said.at(-1)).toBe(tellDef('claw').after!.line);
    });

    it('forgets what was seen and noticed for a new visit', () => {
        const { f, type, taught } = floor();
        playAll(type);
        f.stop();
        f.start();
        expect(f.tells).toEqual([]);
        type('look claw');
        type('look claw');
        expect(taught.filter((t) => t.type === 'noticed')).toHaveLength(1);
    });
});
