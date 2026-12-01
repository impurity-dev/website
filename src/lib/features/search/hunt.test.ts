import { describe, expect, it, vi } from 'vitest';
import { DESTINATIONS } from '$lib/content/locations';
import { MERCY, SWEEP } from '$lib/features/stealth/sweep';
import { REWARDS } from '$lib/features/rewards/rewards';
import { createCollection } from '$lib/features/rewards/collection';
import { DISTRICTS, LANDMARK_NAMES } from './districts';
import { Hunt } from './hunt';

describe('the districts', () => {
	it('cover every destination, and each gives one reward', () => {
		const ids = DESTINATIONS.map((d) => d.id).sort();
		expect(DISTRICTS.map((d) => d.realm).sort()).toEqual(ids);
		expect(REWARDS.map((r) => r.realm).sort()).toEqual(ids);
	});

	it('mark the right way with something named in the clue, unlike the others', () => {
		for (const district of DISTRICTS) {
			for (const fork of district.forks) {
				const landmarks = fork.ways.map((w) => w.landmark);
				expect(new Set(landmarks).size).toBe(landmarks.length);
				const right = fork.ways.find((w) => w.side === fork.right)!;
				const noun = LANDMARK_NAMES[right.landmark].split(' ').at(-1)!;
				expect(fork.clue.toLowerCase(), `${district.name}: ${fork.clue}`).toContain(noun);
			}
		}
	});
});

describe('searching for a door', () => {
	const searching = () => {
		const search = new Hunt();
		const events = vi.fn();
		search.on(events);
		search.start('experience');
		return { search, events };
	};
	const route = (search: Hunt) => search.district!.forks.map((f) => f.right);

	it('ends at the door after three right turns', () => {
		const { search, events } = searching();
		for (const side of route(search)) expect(search.walk(side).error).toBeUndefined();
		expect(events).toHaveBeenLastCalledWith({ type: 'found', realm: 'experience' });
		expect(search.active).toBe(false);
	});

	it('costs nothing but the walk back for a wrong turn', () => {
		const { search } = searching();
		expect(search.walk('left').lines?.[0]).toContain('dead end');
		expect(search.snapshot().step).toBe(0);
	});

	it('catches a move made while watched, and forgives after a few', () => {
		const { search, events } = searching();
		const watched = () => {
			// frame by frame, as the clock gives it
			for (let t = 0; t < SWEEP.clear + SWEEP.turning + 1; t += 0.1) search.tick(0.1);
		};
		for (let i = 0; i < MERCY; i++) {
			watched();
			expect(search.walk('right').error).toContain('saw');
		}
		watched();
		expect(search.walk('right').error).toBeUndefined();
		expect(events.mock.calls.filter(([e]) => e.type === 'caught')).toHaveLength(MERCY);
	});

	it('never catches a ghost, and listening is always safe', () => {
		const { search } = searching();
		for (let t = 0; t < SWEEP.clear + SWEEP.turning + 1; t += 0.1) search.tick(0.1);
		expect(search.listen().lines?.[0]).toContain('right');
		expect(search.walk('right', true).error).toBeUndefined();
	});

	it('can be left, and refuses what makes no sense', () => {
		const { search } = searching();
		expect(search.walk('up').error).toBeDefined();
		search.leave();
		expect(search.active).toBe(false);
		expect(search.walk('left').error).toBeDefined();
		expect(search.start('nowhere')).toBe(false);
	});
});

describe('the collection', () => {
	it('takes each district’s reward once', () => {
		const collection = createCollection();
		expect(collection.take('experience')?.id).toBe('lens');
		expect(collection.take('experience')).toBeUndefined();
		expect(collection.take('hub')).toBeUndefined();
		expect(collection.held()).toEqual(['lens']);
		collection.reset();
		expect(collection.held()).toEqual([]);
	});
});
