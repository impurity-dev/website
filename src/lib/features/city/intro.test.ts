import { describe, expect, it, vi } from 'vitest';
import { DESTINATIONS } from '$lib/content/locations';
import { BUILDINGS } from './plan';
import { INTRO, PORTAL_COUNT, sampleIntro } from './intro';
import { EYE_HEIGHT, landmark } from './nav';

/** The first thing seen after the arrival: the harbour through the visitor's eyes. */
const harbour = () => {
	const { at, look } = landmark('plaza:harbour');
	return { position: [at[0], at[1] + EYE_HEIGHT, at[2]], target: look };
};

vi.mock('@babylonjs/lite', () => import('$lib/test/lite-mock'));

const frames = Array.from({ length: Math.ceil(INTRO.duration * 30) + 1 }, (_, i) =>
	sampleIntro(i / 30)
);

describe('sampleIntro', () => {
	it('opens in the dark and ends exactly on the hub view', () => {
		expect(frames[0].veil).toBeCloseTo(1);
		const last = sampleIntro(INTRO.duration);
		expect(last.done).toBe(true);
		expect(last.veil).toBe(0);
		harbour().position.forEach((v, i) => expect(last.pose.position[i]).toBeCloseTo(v));
		harbour().target.forEach((v, i) => expect(last.pose.target[i]).toBeCloseTo(v));
	});

	it('keeps the camera above the waves, under the clouds and clear of every building', () => {
		for (const { pose } of frames) {
			const [x, y, z] = pose.position;
			expect(y).toBeGreaterThanOrEqual(8);
			expect(y).toBeLessThan(50);
			// never through a building
			for (const b of BUILDINGS) {
				const inside =
					Math.abs(x - b.at[0]) < b.size / 2 + 2 && Math.abs(z - b.at[2]) < b.size / 2 + 2;
				if (inside) expect(y, b.machine).toBeGreaterThan(b.height);
			}
		}
	});

	it('only jumps the camera while the screen is black', () => {
		for (let i = 1; i < frames.length; i++) {
			const step = Math.hypot(
				...frames[i].pose.position.map((v, k) => v - frames[i - 1].pose.position[k])
			);
			if (step > 6) expect(frames[i].veil).toBeGreaterThan(0.8);
		}
	});

	it('lights every portal once, in order, after the eye has lost you', () => {
		expect(PORTAL_COUNT).toBe(DESTINATIONS.length);
		const counts = frames.map((f) => f.stage.portals);
		counts.forEach((n, i) => expect(n).toBeGreaterThanOrEqual(counts[i - 1] ?? 0));
		expect(counts.at(-1)).toBe(PORTAL_COUNT);
		expect(INTRO.firstPortal).toBeGreaterThan(INTRO.eyeLoses);
	});

	it('shows the eye shut, then open and staring, then idle again', () => {
		expect(sampleIntro(INTRO.eyeOpens - 0.1).stage.lid).toBe(0);
		expect(sampleIntro(INTRO.eyeFinds[1] - 0.1).stage).toMatchObject({ lid: 1, stare: 1 });
		expect(sampleIntro(INTRO.duration).stage).toMatchObject({ lid: 1, stare: 0 });
	});

	it('is only a short fade with reduced motion', () => {
		expect(sampleIntro(0, true).veil).toBe(1);
		expect(sampleIntro(0.5, true).pose).toEqual(harbour());
		expect(sampleIntro(INTRO.reducedDuration, true)).toMatchObject({ done: true, veil: 0 });
	});
});
