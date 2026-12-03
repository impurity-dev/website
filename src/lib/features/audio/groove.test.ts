import { describe, expect, it } from 'vitest';
import { BARS, SCENE_LEVELS, STRAYS, STEP, STEPS_PER_BAR, stepEvents, TEMPO } from './groove';

const bar = (start: number, scene: Parameters<typeof stepEvents>[1] = 'groove') =>
	Array.from({ length: STEPS_PER_BAR }, (_, i) => stepEvents(start + i, scene));
const count = (steps: ReturnType<typeof bar>, kind: string) =>
	steps.flat().filter((e) => e.kind === kind).length;

describe('the groove', () => {
	it('is up-beat: four on the floor at a quick tempo, a backbeat, and busy hats', () => {
		expect(TEMPO).toBeGreaterThanOrEqual(115);
		expect(STEP).toBeCloseTo(60 / TEMPO / 4);
		const steps = bar(0);
		expect(steps.map((s) => s.some((e) => e.kind === 'kick'))).toEqual(
			Array.from({ length: 16 }, (_, i) => i % 4 === 0)
		);
		expect(count(steps, 'snare')).toBe(2);
		expect(count(steps, 'hat')).toBe(16);
		expect(count(steps, 'bass')).toBeGreaterThan(10);
		expect(count(steps, 'arp')).toBe(16);
	});

	it('plays the four bars round, each over its own root, from a chord on its first beat', () => {
		for (const [i, { root, chord }] of BARS.entries()) {
			const steps = bar(i * STEPS_PER_BAR);
			expect(steps[0]).toContainEqual({ kind: 'stab', notes: chord });
			expect(steps[0]).toContainEqual({ kind: 'bass', note: root });
			for (const e of steps.flat())
				if (e.kind === 'arp')
					expect([...chord, chord[0] + 12].map((n) => n + 12)).toContain(e.note);
		}
		expect(stepEvents(BARS.length * STEPS_PER_BAR, 'groove')).toEqual(stepEvents(0, 'groove'));
	});

	it('falters as something notices: the drums thin, the arpeggio halves', () => {
		const steps = bar(0, 'falter');
		expect(count(steps, 'snare') + count(steps, 'hat')).toBe(0);
		expect(count(steps, 'kick')).toBe(2);
		expect(count(steps, 'arp')).toBe(8);
		expect(SCENE_LEVELS.falter.brightness).toBeLessThan(SCENE_LEVELS.groove.brightness);
	});

	it('is gone once the eye has seen you, and the eerie score is back at full', () => {
		expect(bar(0, 'eerie').flat()).toEqual([]);
		expect(SCENE_LEVELS.eerie).toMatchObject({ groove: 0, score: 1 });
		// nothing spooky under the break-in: no score, no rain or wind
		expect(SCENE_LEVELS.groove).toMatchObject({ score: 0, ambience: 0 });
		expect(STRAYS).toEqual({ groove: false, falter: true, eerie: true });
	});
});
