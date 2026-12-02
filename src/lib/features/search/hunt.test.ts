import { describe, expect, it, vi } from 'vitest';
import { DESTINATIONS } from '$lib/content/locations';
import { MERCY, SWEEP } from '$lib/features/stealth/sweep';
import { REWARDS } from '$lib/features/rewards/rewards';
import { createCollection } from '$lib/features/rewards/collection';
import { DISTRICTS } from './districts';
import { Hunt } from './hunt';
import { compass, neighbours, wayTo } from '$lib/features/topology';

describe('the districts', () => {
	it('cover every destination, and each gives one reward', () => {
		const ids = DESTINATIONS.map((d) => d.id).sort();
		expect(DISTRICTS.map((d) => d.realm).sort()).toEqual(ids);
		expect(REWARDS.map((r) => r.realm).sort()).toEqual(ids);
	});

	it('name the building, and every building can be walked to from the harbour', () => {
		for (const district of DISTRICTS) {
			expect(district.clue, district.realm).toContain(district.name);
			expect(wayTo('harbour', district.ward), district.realm).toBeDefined();
		}
	});
});

describe('searching for a door', () => {
	const searching = (realm = 'experience', from: Parameters<Hunt['start']>[1] = 'harbour') => {
		const search = new Hunt();
		const events = vi.fn();
		search.on(events);
		search.start(realm, from);
		return { search, events };
	};
	const way = (search: Hunt) => wayTo(search.snapshot().at!, search.district!.ward)!;
	const watched = (search: Hunt) => {
		// frame by frame, as the clock gives it
		for (let t = 0; t < SWEEP.clear + SWEEP.turning + 1; t += 0.1) search.tick(0.1);
	};

	it('ends at the door when the ward that holds the building is reached', () => {
		const { search, events } = searching();
		for (const ward of way(search)) expect(search.walk(ward).error).toBeUndefined();
		expect(events).toHaveBeenLastCalledWith({ type: 'found', realm: 'experience' });
		expect(search.active).toBe(false);
	});

	it('is over at once when you already stand in the building’s ward', () => {
		const { search, events } = searching('about', 'edge');
		expect(search.active).toBe(false);
		expect(events).toHaveBeenCalledWith({ type: 'found', realm: 'about' });
	});

	it('costs nothing but the walk back for a street the signal did not point along', () => {
		const { search } = searching('experience', 'edge');
		const wrong = neighbours('edge').find((id) => id !== way(search)[0])!;
		expect(search.walk(wrong).error).toBeUndefined();
		expect(search.active).toBe(true);
		expect(search.snapshot().at).toBe(wrong);
		expect(way(search).length).toBeGreaterThan(0);
	});

	it('walks only along a street from where you stand', () => {
		const { search } = searching();
		const far = search.district!.ward;
		expect(search.walk(far).error).toContain('walk: from Harbour go edge');
		expect(search.walk('nowhere').error).toBeDefined();
		expect(search.snapshot().step).toBe(0);
	});

	it('points the signal along the first street of the shortest way', () => {
		const { search } = searching('experience', 'service-row');
		const next = way(search)[0];
		const lines = search.listen().lines!;
		expect(lines[0]).toContain(compass('service-row', next));
		expect(search.snapshot().heard).toBe(next);
		// walking on lets the signal be listened for afresh
		search.walk(next);
		expect(search.snapshot().heard).toBeUndefined();
	});

	it('catches a move made while watched, and forgives after a few', () => {
		const { search, events } = searching();
		const next = way(search)[0];
		for (let i = 0; i < MERCY; i++) {
			watched(search);
			expect(search.walk(next).error).toContain('saw');
		}
		watched(search);
		expect(search.walk(next).error).toBeUndefined();
		expect(events.mock.calls.filter(([e]) => e.type === 'caught')).toHaveLength(MERCY);
	});

	it('never catches a ghost, and listening is always safe', () => {
		const { search } = searching();
		watched(search);
		expect(search.listen().lines?.[0]).toContain('signal');
		expect(search.walk(way(search)[0], true).error).toBeUndefined();
	});

	it('can be left, and refuses what makes no sense', () => {
		const { search } = searching();
		expect(search.walk('up').error).toBeDefined();
		search.leave();
		expect(search.active).toBe(false);
		expect(search.walk('edge').error).toBeDefined();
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
