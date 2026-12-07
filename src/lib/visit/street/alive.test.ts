import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
	ALIVE,
	aliveAt,
	CLIFF,
	FALL,
	FATE_SALT,
	fateOf,
	HOLE,
	LONG_AGO,
	since,
	SPAN,
	STREET_HALF,
	STRETCHES
} from './alive';
import { CHASE_EDGE, LEGS } from './chase';
import { Material } from '$lib/engine/voxels/town';
import {
	ARCADE,
	BUILDINGS,
	FLOOR,
	GATE,
	HALF,
	LINE,
	RAIL,
	STANDS,
	streetBlocks,
	TRAIN
} from './street';
import { PASSAGES, SHOTENGAI } from './quarter';
import { WAYS } from './alive';

const chunk = readFileSync('src/lib/engine/shaders/wgsl/chunks/alive.wgsl', 'utf8');
const constant = (name: string) =>
	Number(new RegExp(`const ${name} = (-?[\\d.]+);`).exec(chunk)?.[1]);
const vector = (name: string) =>
	new RegExp(`const ${name} = vec4<f32>\\(([^)]*)\\);`).exec(chunk)?.[1].split(',').map(Number);

describe('the street coming alive', () => {
	it('keeps the shader’s numbers the same as its own', () => {
		expect(constant('ALIVE_FROM')).toBe(ALIVE.from);
		expect(constant('ALIVE_SPEED')).toBe(ALIVE.speed);
		expect(constant('ALIVE_RAMP')).toBe(ALIVE.ramp);
		expect(constant('ALIVE_HEAVE')).toBe(ALIVE.heave);
		expect(constant('ALIVE_LOW')).toBe(ALIVE.low);
		expect(constant('ALIVE_LOOSE')).toBe(ALIVE.loose);
		expect(constant('ALIVE_DECAY')).toBe(ALIVE.decay);
		expect(constant('STREET_HALF')).toBe(STREET_HALF);
		expect(constant('FATE_SALT')).toBe(FATE_SALT);
		expect(constant('FALL_SPEED')).toBe(FALL.speed);
		expect(constant('FALL_G')).toBe(FALL.g);
		expect(constant('FALL_GONE')).toBe(FALL.gone);
		// the first on the city's own clock, the rest on theirs
		expect(constant('FIRST_FOOT')).toBe(STRETCHES[0].foot);
		expect(constant('FIRST_TOP')).toBe(STRETCHES[0].top);
		expect(vector('FALL_FOOT')).toEqual(STRETCHES.slice(1).map((s) => s.foot));
		expect(vector('FALL_TOP')).toEqual(STRETCHES.slice(1).map((s) => s.top));
		expect(constant('SPAN_U0')).toBe(SPAN.u0);
		expect(constant('SPAN_U1')).toBe(SPAN.u1);
		expect(constant('SPAN_HALF')).toBe(SPAN.half);
		expect(constant('RAIL_S')).toBe(RAIL.s);
		expect(constant('CLIFF_NEAR')).toBe(CLIFF.near);
		expect(constant('CLIFF_BACK')).toBe(CLIFF.back);
		expect(constant('CLIFF_FAR')).toBe(CLIFF.far);
		expect(constant('CLIFF_HALF')).toBe(CLIFF.half);
		expect(constant('CLIFF_SINK')).toBe(CLIFF.sink);
		expect(constant('CLIFF_SHALLOW')).toBe(CLIFF.depth[0]);
		expect(constant('CLIFF_DEEP')).toBe(CLIFF.depth[1]);
		expect(constant('WAYS_U0')).toBe(WAYS.u0);
		expect(constant('WAYS_U1')).toBe(WAYS.u1);
		expect(constant('WAYS_S0')).toBe(WAYS.s0);
		expect(constant('WAYS_S1')).toBe(WAYS.s1);
		expect(constant('WAYS_SWAY')).toBe(WAYS.sway);
		// the fates' thresholds, as `fateOf` draws them
		expect(chunk).toMatch(/fateOf\(seed\) < 0\.4/);
	});

	it('holds still the walls of every way behind the row, and of the shopping street', () => {
		for (const p of PASSAGES) {
			expect(p.s0).toBeGreaterThan(WAYS.s0);
			expect(p.s1).toBeLessThan(WAYS.s1);
		}
		expect(WAYS.u1).toBeGreaterThanOrEqual(-STREET_HALF);
		expect(WAYS.u0).toBeLessThan(SHOTENGAI.u0 - 8);
		expect(WAYS.s0).toBeLessThan(SHOTENGAI.s0);
	});

	it('wakes at IRIS first, and down the street toward the shut end after', () => {
		expect(aliveAt(ARCADE.s)).toBe(0);
		expect(aliveAt(STANDS.out)).toBeLessThan(aliveAt(STANDS.stall));
		expect(aliveAt(GATE.s)).toBeGreaterThan(aliveAt(STANDS.mouth));
		// the ground is what is low inside the walls: a person, the stall, never a storey up
		expect(ALIVE.low).toBeLessThan(FLOOR + 10);
	});

	it('gives each building a fate by its seed, some of each', () => {
		const fates = new Set(BUILDINGS.map((b) => fateOf(b.seed)));
		expect(fates).toEqual(new Set(['decay', 'tentacles', 'twist']));
		expect(fateOf(0.5)).toBe(fateOf(0.5));
	});

	it('grows tentacles only out of the buildings whose fate it is', () => {
		const grown = new Set(
			streetBlocks()
				.filter((b) => b.material === Material.Tendril)
				.map((b) => b.seed)
		);
		const fated = BUILDINGS.filter((b) => fateOf(b.seed) === 'tentacles').map((b) => b.seed);
		expect(grown.size).toBeGreaterThan(0);
		expect([...grown].sort()).toEqual([...fated].sort());
	}, 60_000);

	it('is asleep until the eye has seen you, and every clock begins at its own beat', () => {
		for (const beat of ['ride', 'platform', 'roam', 'arcade', 'leave', 'stir', 'notice'])
			expect(since('seen', beat, 'turning')).toBeUndefined();
		expect(since('seen', 'seen', 'angry')).toBe(0);
		expect(since('seen', 'chase2', 'angry')).toBe(LONG_AGO);
		expect(since('chase2', 'chase1', 'angry')).toBeUndefined();
		expect(since('cliff', 'cliff', 'angry')).toBe(0);
		// after the opening: all of it, in an angry world; none of it, calm
		expect(since('cliff', 'safe', 'angry')).toBe(LONG_AGO);
		expect(since('cliff', undefined, 'angry')).toBe(LONG_AGO);
		expect(since('seen', undefined, 'calm')).toBeUndefined();
	});
});

describe('the street falling away behind you', () => {
	it('goes a stretch at a time, end to end, from IRIS down to the edge, never IRIS itself', () => {
		expect(STRETCHES[0].top).toBeLessThan(ARCADE.s);
		for (let i = 1; i < STRETCHES.length; i++) expect(STRETCHES[i].top).toBe(STRETCHES[i - 1].foot);
		expect(STRETCHES.at(-1)!.foot).toBeGreaterThan(CHASE_EDGE[1]);
	});

	it('never under you: each stretch begins to fall as you leave it, ahead of where you stand', () => {
		// the first goes as the city wakes, while you stand turned to it, short of it
		expect(STRETCHES[0].at).toBe('seen');
		expect(STRETCHES[0].foot).toBeGreaterThan(LEGS[0].from[1]);
		for (const stretch of STRETCHES.slice(1)) {
			const leg = LEGS.find((l) => l.id === stretch.at);
			if (!leg) continue;
			// where you wait for the leg, and everything you run through in it, is short of it
			expect(stretch.foot).toBeGreaterThan(leg.from[1]);
			const points = [
				...Object.values(leg.ways),
				...Object.values(leg.tools ?? {}).map((t) => t.via)
			];
			for (const [, s] of points.flat()) expect(s).toBeLessThan(stretch.foot);
		}
		// the last goes as you reach the edge, which stands; and the station stands till then,
		// since you come back down through it
		expect(STRETCHES.at(-1)!.at).toBe('cliff');
		expect(STRETCHES.at(-2)!.foot).toBeGreaterThan(RAIL.s + TRAIN.half + 1.5);
	});

	it('ends at a sheer drop past the shutter: the barrier and the edge stand, the building goes', () => {
		// you stand at the edge before the barrier; the shutter's building is past the cliff
		expect(CHASE_EDGE[1]).toBeGreaterThan(CLIFF.near);
		expect(GATE.s + 3).toBeGreaterThan(CLIFF.near);
		expect(GATE.s).toBeLessThan(CLIFF.near);
		expect(CLIFF.back).toBe(GATE.s - GATE.deep);
		// beyond it the city sinks into a chasm, out of the way of the line and its calm city
		expect(CLIFF.far).toBeLessThan(CLIFF.back);
		expect(CLIFF.half).toBeLessThan(LINE.tunnel);
	});

	it('stands over the dark: the city’s sea is not drawn under the street or the chasm', () => {
		expect(HOLE.s0).toBeLessThan(CLIFF.far);
		expect(HOLE.s1).toBeGreaterThan(ARCADE.s);
		expect(HOLE.half).toBeGreaterThanOrEqual(CLIFF.half);
		expect(HOLE.half).toBeGreaterThan(HALF);
		// never under the calm city the train comes in past
		expect(HOLE.half).toBeLessThan(LINE.tunnel);
	});
});
