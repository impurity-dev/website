import { describe, expect, it } from 'vitest';
import { SPEED, WAYS } from '$lib/features/city/nav';
import { createAvatar } from '$lib/features/city/avatar';
import { exposure, WATCH_GLOW, WATCH_ROOM, watchedCells } from '$lib/features/city/exposure';
import { SWEEP } from '$lib/features/stealth';
import type { Ambush } from '$lib/features/watcher';
import { timeLimit } from '$lib/features/watcher/rules';
import type { Vec3Tuple } from '$lib/engine/shared/math';
import { APPROACH, createAmbush, DRONE_PHRASES, LINES, STUMBLE } from './ambush';
import { sweepBeam } from './beam';
import { RADIUS, zones, type Zone } from './zones';

const EYE: Zone = {
	id: 'eye:a',
	way: 'lift',
	hunter: 'eye',
	at: [200, 0, 0],
	radius: RADIUS,
	line: [],
	cover: false
};
const DRONE: Zone = { ...EYE, id: 'drone:b', way: 'gateway', hunter: 'drone', cover: true };

/** A straight walk along x, with a host that remembers what it was asked. */
const build = (zone: Zone = EYE, more: Parameters<typeof createAmbush>[1] = {}) => {
	const asked: Ambush[] = [];
	const said: string[] = [];
	const holds: boolean[] = [];
	let knocked = 0;
	let allow = true;
	let ghost = false;
	const ambush = createAmbush(
		{
			raise: (challenge) => {
				if (allow) asked.push(challenge);
				return allow;
			},
			hold: (on) => holds.push(on),
			knockBack: () => {
				knocked++;
				return 'edge';
			},
			say: (lines) => said.push(...lines)
		},
		{ zones: () => [zone], random: () => 0.99, ghost: () => ghost, ...more }
	);
	let x = 100;
	const step = (going: boolean, speed: number = SPEED.walk, dt = 0.05) => {
		if (going && !holds.at(-1)) x += speed * dt;
		ambush.tick(dt, { at: [x, 0, 0], going });
	};
	/** Walk until something happens or `to` is reached. */
	const walkTo = (to: number, speed: number = SPEED.walk) => {
		while (x < to && !ambush.machine.is('challenged')) step(true, speed);
	};
	const wait = (seconds: number) => {
		for (let t = 0; t < seconds; t += 0.05) step(false);
	};
	const untilClear = () => {
		while (ambush.snapshot().sight !== 'clear') step(false);
	};
	return {
		ambush,
		asked,
		said,
		holds,
		step,
		walkTo,
		wait,
		untilClear,
		get x() {
			return x;
		},
		set x(v: number) {
			x = v;
		},
		get knocked() {
			return knocked;
		},
		refuse: () => (allow = false),
		haunt: () => (ghost = true)
	};
};
/** Where a stretch is first noticed, and where it begins. */
const EDGE = 200 - RADIUS;
const SHORT = EDGE - APPROACH / 3;

describe('the eye over an open stretch', () => {
	it('is noticed short of the stretch, and taught the first time', () => {
		const t = build();
		t.walkTo(EDGE - APPROACH - 2);
		expect(t.ambush.snapshot().hunter).toBeUndefined();
		t.walkTo(SHORT);
		expect(t.ambush.snapshot().hunter).toBe('eye');
		expect(t.said).toEqual([...LINES.eyeFirst]);
		expect(exposure.at).toEqual(EYE.at);
	});

	it('catches whoever walks straight in, at a walk or a run', () => {
		for (const speed of [SPEED.walk, SPEED.run]) {
			const t = build();
			t.walkTo(300, speed);
			expect(t.ambush.machine.state, `at ${speed}`).toBe('challenged');
			expect(t.asked[0]).toMatchObject({ source: 'eye', also: ['skip'], timed: true });
			expect(t.holds).toEqual([true]);
		}
	});

	it('lets by whoever stops short and goes when it looks away', () => {
		const t = build();
		t.walkTo(SHORT);
		t.untilClear();
		expect(t.said).toContain(LINES.away[0]);
		t.walkTo(300);
		expect(t.asked).toEqual([]);
		expect(t.ambush.snapshot().hunter).toBeUndefined();
		expect(exposure.at).toBeUndefined();
	});

	it('never sees anyone who is standing still, even inside it', () => {
		const t = build();
		t.walkTo(SHORT);
		t.untilClear();
		t.walkTo(200);
		t.wait(20);
		expect(t.asked).toEqual([]);
		// moving again while it looks is another matter
		while (t.ambush.snapshot().sight !== 'sweeping') t.step(false);
		t.walkTo(215);
		expect(t.asked).toHaveLength(1);
	});

	it('says it has looked away once for each time it does', () => {
		const t = build();
		t.walkTo(SHORT);
		t.wait((SWEEP.clear + SWEEP.turning + SWEEP.sweeping) * 2);
		expect(t.said.filter((line) => line === LINES.away[0])).toHaveLength(2);
	});

	it('throws a failure back to the last landmark, and leaves the way open', () => {
		const t = build();
		t.walkTo(300);
		t.ambush.outcome('seen');
		expect(t.knocked).toBe(1);
		expect(t.holds.at(-1)).toBe(false);
		expect(t.said.at(-1)).toBe(LINES.thrown('edge'));
		// the very next try at it is left alone
		t.x = 100;
		t.step(false);
		t.walkTo(300);
		expect(t.asked).toHaveLength(1);
		expect(t.x).toBeGreaterThanOrEqual(300);
	});

	it('lets you go on from where you are when you get out of it', () => {
		for (const what of ['evaded', 'escaped', 'dropped'] as const) {
			const t = build();
			t.walkTo(300);
			t.ambush.outcome(what);
			expect(t.knocked).toBe(0);
			expect(t.holds.at(-1)).toBe(false);
			t.walkTo(300);
			expect(t.asked, what).toHaveLength(1);
		}
	});

	it('has no clock where less motion is asked for', () => {
		const t = build(EYE, { reduced: () => true });
		t.walkTo(300);
		expect(t.asked[0].timed).toBe(false);
	});

	it('leaves a ghost alone, and drops what it had in hand', () => {
		const t = build();
		t.walkTo(300);
		t.haunt();
		t.step(true);
		expect(t.holds.at(-1)).toBe(false);
		expect(t.ambush.snapshot().hunter).toBeUndefined();
		t.walkTo(300);
		expect(t.asked).toHaveLength(1);
	});

	it('warns of nothing while the Watcher is leaving the visitor be, and counts nothing', () => {
		let quiet = true;
		const t = build(EYE, { sheltered: () => quiet });
		t.walkTo(300);
		expect(t.said).toEqual([]);
		quiet = false;
		t.x = 100;
		t.step(false);
		t.walkTo(SHORT);
		expect(t.said).toEqual([...LINES.eyeFirst]);
	});

	it('walks on where nothing may be asked just now', () => {
		const t = build();
		t.refuse();
		t.walkTo(300);
		expect(t.x).toBeGreaterThanOrEqual(300);
		expect(t.holds).toEqual([]);
	});

	it('forgets the stretch when you turn back', () => {
		const t = build();
		t.walkTo(SHORT);
		t.x = 0;
		t.step(true);
		expect(t.ambush.snapshot().hunter).toBeUndefined();
		expect(exposure.at).toBeUndefined();
	});
});

describe('how often', () => {
	/** How many of `trips` walks through the stretch are watched. */
	const watched = (random: () => number, trips: number) => {
		const t = build(DRONE, { random });
		for (let i = 0; i < trips; i++) {
			t.x = 100;
			t.step(false);
			t.walkTo(300);
			if (t.ambush.machine.is('challenged')) t.ambush.outcome('evaded');
		}
		return t.asked.length;
	};

	it('always the first time, never twice running, and never long without', () => {
		expect(watched(() => 0.99, 1)).toBe(1);
		expect(watched(() => 0, 2)).toBe(1);
		expect(watched(() => 0, 4)).toBe(2);
		expect(watched(() => 0.99, 9)).toBe(3);
	});

	it('starts over with a new visit', () => {
		const t = build();
		t.walkTo(300);
		t.ambush.reset();
		t.x = 100;
		t.step(false);
		t.walkTo(300);
		expect(t.asked).toHaveLength(2);
		expect(t.said.filter((line) => line === LINES.eyeFirst[0])).toHaveLength(2);
	});
});

describe('a drone on an open stretch', () => {
	it('dives as soon as you are inside, with somewhere to hide', () => {
		const t = build(DRONE);
		t.walkTo(300);
		expect(t.x).toBeGreaterThanOrEqual(EDGE);
		expect(t.x).toBeLessThan(EDGE + 2);
		expect(t.asked[0]).toMatchObject({ source: 'drone', also: ['hide', 'skip'] });
		expect(t.asked[0].phrases).toEqual(DRONE_PHRASES);
		expect(exposure.at).toBeUndefined();
	});

	it('offers no hiding where there is nothing to hide behind', () => {
		const t = build({ ...DRONE, cover: false });
		t.walkTo(300);
		expect(t.asked[0].also).toEqual(['skip']);
	});

	it('leaves you reeling a moment when it hits, but moves you nowhere', () => {
		const t = build(DRONE);
		t.walkTo(300);
		t.ambush.outcome('seen');
		expect(t.knocked).toBe(0);
		expect(t.holds).toEqual([true]);
		t.wait(STUMBLE - 0.2);
		expect(t.holds).toEqual([true]);
		t.wait(0.4);
		expect(t.holds).toEqual([true, false]);
		t.walkTo(300);
		expect(t.asked).toHaveLength(1);
	});

	it('keeps every phrase quick enough to type', () => {
		for (const phrase of DRONE_PHRASES) expect(timeLimit(phrase)).toBeLessThan(8);
	});
});

describe('where the stretches are', () => {
	it('leaves the causeway alone, and puts one of each on the road after it', () => {
		expect(zones().map((z) => z.way)).not.toContain('causeway');
		expect(zones().find((z) => z.way === 'lift')?.hunter).toBe('eye');
		expect(zones().find((z) => z.way === 'gateway')?.hunter).toBe('drone');
	});

	it('meets the eye and then a drone on foot from the Edge to the market', () => {
		const body = createAvatar('plaza:edge');
		const met: string[] = [];
		const ambush = createAmbush(
			{
				raise: ({ source }) => {
					met.push(source);
					return true;
				},
				hold: (on) => body.hold(on),
				knockBack: () => undefined,
				say: () => {}
			},
			{ random: () => 0.99 }
		);
		expect(body.go('cache-market').ok).toBe(true);
		for (let i = 0; i < 4000 && !body.node; i++) {
			body.step(0.05);
			const going = !body.node && body.state !== 'idle';
			ambush.tick(0.05, { at: body.at, going, riding: body.state === 'riding' });
			if (ambush.machine.is('challenged')) ambush.outcome('evaded');
		}
		expect(met).toEqual(['eye', 'drone']);
	});

	it('can be stopped short of: each is first noticed on foot, with ground still to spare', () => {
		for (const zone of zones()) {
			const { from, to } = WAYS.find((w) => w.id === zone.way)!;
			const body = createAvatar(from);
			let noticed: { riding: boolean; short: number } | undefined;
			const ambush = createAmbush(
				{ raise: () => false, hold: () => {}, knockBack: () => undefined, say: () => {} },
				{ zones: () => [zone] }
			);
			body.go(to);
			for (let i = 0; i < 4000 && !body.node && !noticed; i++) {
				body.step(0.05);
				const going = !body.node && body.state !== 'idle';
				ambush.tick(0.05, { at: body.at, going, riding: body.state === 'riding' });
				if (ambush.zone)
					noticed = {
						riding: body.state === 'riding',
						short: Math.hypot(...body.at.map((v, k) => v - zone.at[k])) - zone.radius
					};
			}
			expect(noticed?.riding, zone.id).toBe(false);
			expect(noticed!.short, zone.id).toBeGreaterThan(10);
		}
	});
});

describe('a watched stretch, marked out', () => {
	it('has a rail down both sides from end to end, and a post at each corner', () => {
		for (const zone of zones()) {
			const cells = watchedCells(zone.line);
			expect(cells.length, zone.id).toBeLessThanOrEqual(WATCH_ROOM);
			const [first, last] = [zone.line[0].at, zone.line.at(-1)!.at];
			expect(Math.hypot(last[0] - first[0], last[2] - first[2])).toBeGreaterThan(RADIUS * 1.7);
			// at each end, on each side, a post standing well above the deck
			for (const end of [first, last]) {
				const high = cells.filter(
					(c) => Math.hypot(c.at[0] - end[0], c.at[2] - end[2]) < 7 && c.at[1] > end[1] + 4
				);
				expect(high.length, zone.id).toBeGreaterThanOrEqual(2);
			}
			// and nothing is marked down the middle, where you walk
			for (const mark of zone.line)
				expect(
					cells.some((c) => Math.hypot(c.at[0] - mark.at[0], c.at[2] - mark.at[2]) < 2),
					zone.id
				).toBe(false);
		}
	});

	it('glows to say go, make ready, or wait', () => {
		expect(WATCH_GLOW.clear[1]).toBeGreaterThan(WATCH_GLOW.clear[0]);
		expect(WATCH_GLOW.sweeping[0]).toBeGreaterThan(WATCH_GLOW.sweeping[1] * 5);
		expect(WATCH_GLOW.turning[1]).toBeGreaterThan(WATCH_GLOW.sweeping[1]);
	});
});

describe('the eye’s beam on a stretch', () => {
	const base = { at: [100, 70, 0] as Vec3Tuple, radius: 18, since: 0, line: [] };
	const eye: Vec3Tuple = [0, 200, 0];

	it('is not there while it looks away, or with no stretch', () => {
		expect(sweepBeam({ ...base, sight: 'clear' }, eye)).toBeUndefined();
		expect(sweepBeam({ ...base, at: undefined, sight: 'sweeping' }, eye)).toBeUndefined();
	});

	it('comes round from the side as it turns, and stays on the stretch while it looks', () => {
		const off = (sight: 'turning' | 'sweeping', since: number) =>
			Math.hypot(
				sweepBeam({ ...base, sight, since }, eye)!.tip[0] - 100,
				sweepBeam({ ...base, sight, since }, eye)!.tip[2]
			);
		expect(off('turning', 0)).toBeGreaterThan(base.radius * 3);
		expect(off('turning', SWEEP.turning)).toBeCloseTo(0);
		for (let since = 0; since < SWEEP.sweeping; since += 0.1)
			expect(off('sweeping', since)).toBeLessThan(base.radius);
		expect(sweepBeam({ ...base, sight: 'sweeping' }, eye)!.power).toBeGreaterThan(
			sweepBeam({ ...base, sight: 'turning' }, eye)!.power
		);
	});
});
