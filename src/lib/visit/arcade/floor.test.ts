import { describe, expect, it } from 'vitest';
import { ArcadeFloor, QUORUM_PHRASE, type Taught } from './floor';
import { LESSON_IDS } from './lessons';
import { RESUME } from '$lib/content/resume';

/** A floor walked in, with all it taught kept: `type` a line (`via` Tab or history). */
const floor = () => {
	const taught: Taught[] = [];
	const said: string[] = [];
	const f = new ArcadeFloor(
		(r) => said.push(...r.lines, ...(r.error ? [r.error] : [])),
		(t) => {
			taught.push(t);
			if (t.type === 'said') said.push(...t.lines, ...(t.error ? [t.error] : []));
		}
	);
	f.start();
	const type = (line: string, via?: 'tab' | 'history') => f.offer({ type: 'input', line, via });
	const spoken = () =>
		taught.flatMap((t) => (t.type === 'speak' || t.type === 'cleared' ? [t.say] : []));
	const tickets = () => taught.filter((t) => t.type === 'cleared').length;
	return { f, type, taught, said, spoken, tickets };
};

/** Every lesson, the way the attendant asks for them. */
const playAll = (type: (line: string, via?: 'tab' | 'history') => boolean) => {
	for (const line of ['ls', 'look doors', 'cd wall', 'cat scores', 'cd row']) type(line);
	type('play packet-run', 'tab');
	type('play quorum');
	type(QUORUM_PHRASE);
	for (const line of [
		'cd change',
		'use changer',
		'use changer',
		'take token',
		'cd claw',
		'use claw',
		'use claw',
		'take prize',
		'cd booth',
		'whoami',
		'use booth',
		'take strip'
	])
		type(line);
};

describe('the arcade’s lessons', () => {
	it('starts at the first, and offers them in order as each is done', () => {
		const { f, type, spoken } = floor();
		expect(f.lessons.state).toBe('look');
		type('ls');
		// a step of the lesson done: the attendant says what is next
		expect(spoken().at(-1)).toMatch(/look at it/i);
		type('look doors');
		expect(f.lessons.state).toBe('scores');
		expect(spoken().at(-1)).toMatch(/cd wall/);
		expect(f.state.tickets).toBe(1);
	});

	it('gives a ticket for each of the six, and is done', () => {
		const { f, type, tickets, spoken } = floor();
		playAll(type);
		expect(tickets()).toBe(6);
		expect(f.learned).toEqual({ done: 6, of: 6 });
		expect(f.lessons.state).toBe('done');
		expect(spoken().at(-1)).toMatch(/all six/);
		// each lesson named once as it comes up, never again once it is done
		expect(spoken().filter((line) => /high score wall is worth/.test(line))).toHaveLength(1);
		expect(spoken().some((line) => /^Welcome to IRIS/.test(line))).toBe(false);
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
		expect(spoken().filter((line) => /down the row: cd row/.test(line))).toHaveLength(1);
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
		expect(said.at(-1)).toMatch(/whoever comes next/);
		expect(f.learned.done).toBe(2);
		// the phrase is the owner's own skill
		expect(RESUME.skills.flatMap((g) => g.items).map((i) => i.toLowerCase())).toContain(
			QUORUM_PHRASE
		);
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
		expect(type('skip nothing')).toBe(true);
		expect(said.at(-1)).toMatch(/no such lesson/);
		// a bare skip is the tutorial's, not the floor's
		expect(type('skip')).toBe(false);
		expect(type('skip tutorial')).toBe(false);
	});

	it('leaves shell words to the shell, but notes them', () => {
		const { type } = floor();
		expect(type('whoami')).toBe(false);
		expect(type('theme nord')).toBe(false);
	});

	it('swaps three tickets for a pin, and gives a joke one to someone with none', () => {
		const broke = floor();
		broke.type('cd counter');
		broke.type('take prizes');
		expect(broke.f.state.carried).toContain('paper-ring');
		const { f, type } = floor();
		playAll(type);
		type('cd counter');
		type('use bell');
		type('take prizes');
		expect(f.state.carried).toContain('pin');
		expect(f.state.tickets).toBe(3);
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
		const { LESSONS } = await import('./lessons');
		const words = LESSONS.flatMap((l) => [
			l.cleared,
			...l.steps.flatMap((s) => [s.say, ...s.hints])
		])
			.join(' ')
			.toLowerCase();
		expect(words).not.toMatch(/watcher|watching you|being watched/);
		expect(LESSON_IDS).toHaveLength(6);
	});
});

describe('the arcade’s tells', () => {
	const glimpsed = (taught: Taught[]) =>
		taught.flatMap((t) => (t.type === 'glimpsed' ? [t.tell] : []));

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
		expect(taught.filter((t) => t.type === 'noticed')).toEqual([
			{ type: 'noticed', hidden: 'claw-pile' }
		]);
		type('look claw');
		expect(taught.filter((t) => t.type === 'noticed')).toHaveLength(1);
		// after the claw's tell, it is back where it was. was it?
		for (let i = 0; i < 4; i++) type('skip lesson');
		type('cd change');
		type('cd claw');
		expect(f.tells).toContain('claw');
		type('look claw');
		expect(said.at(-1)).toMatch(/back in the middle/);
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
