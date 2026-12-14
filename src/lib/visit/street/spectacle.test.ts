import { describe, expect, it } from 'vitest';
import { LEGS } from './chase';
import { focusOf, SPECTACLES, spectacleAt, spectacleMovers } from './spectacle';
import { STREET_FEET, streetPoint } from './layout';

describe('the chase’s cinematic moments', () => {
	it('are sprinkled: at most one a leg, in legs of the chase, never more than a few seconds', () => {
		const legs = SPECTACLES.map((x) => x.leg);
		expect(new Set(legs).size).toBe(legs.length);
		expect(legs.length).toBeGreaterThanOrEqual(3);
		expect(legs.length).toBeLessThanOrEqual(LEGS.length);
		for (const x of SPECTACLES) {
			expect(LEGS.map((l) => l.id)).toContain(x.leg);
			expect(x.seconds).toBeLessThan(2.5);
			expect(x.what.length).toBeGreaterThan(10);
		}
	});

	it('plays each only in its window, and knows where the eyes go', () => {
		const [first] = SPECTACLES;
		expect(spectacleAt(first.leg, first.at - 0.1)).toBeUndefined();
		expect(spectacleAt(first.leg, first.at + 0.1)?.spectacle).toBe(first);
		expect(spectacleAt(first.leg, first.at + first.seconds + 0.1)).toBeUndefined();
		expect(spectacleAt('roam', first.at + 0.1)).toBeUndefined();
		// a flyer goes from one end to the other
		const fly = SPECTACLES.find((x) => x.kind === 'flyby')!;
		expect(focusOf(fly, 0)).not.toEqual(focusOf(fly, fly.seconds));
	});

	it('happens in view: within reach of the eyes from where the leg begins', () => {
		for (const x of SPECTACLES) {
			const leg = LEGS.find((l) => l.id === x.leg)!;
			const [u, s, lift = 0] = leg.from;
			const eyes = streetPoint(s, u, STREET_FEET + lift);
			const near = Math.min(
				...[0, 0.25, 0.5, 0.75, 1].map((k) => {
					const at = focusOf(x, k * x.seconds);
					return Math.hypot(at[0] - eyes[0], at[2] - eyes[2]);
				})
			);
			expect(near, x.what).toBeLessThan(60);
		}
	});

	it('flings a burst out and down, and flies a flyer across', () => {
		const movers = spectacleMovers();
		for (const [i, x] of SPECTACLES.entries()) {
			const own = movers.filter((m) => m.index === i);
			expect(own.length).toBe(x.kind === 'burst' ? 30 : 1);
			if (x.kind === 'burst')
				for (const { mover } of own)
					expect(mover.way.at(-1)![1]).toBeLessThan(mover.way[0][1]);
		}
	});
});
