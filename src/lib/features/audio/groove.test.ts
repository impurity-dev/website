import { describe, expect, it } from 'vitest';
import { FLASH } from '$lib/features/intrusion/dive';
import { DIVE_RUSH } from './synth';
import {
	BARS,
	CALM_BARS,
	SCENE_LEVELS,
	STRAYS,
	STEP,
	STEPS_PER_BAR,
	stepEvents,
	TEMPO
} from './groove';

const bar = (start: number, scene: Parameters<typeof stepEvents>[1] = 'groove') =>
	Array.from({ length: STEPS_PER_BAR }, (_, i) => stepEvents(start + i, scene));
const count = (steps: ReturnType<typeof bar>, kind: string) =>
	steps.flat().filter((e) => e.kind === kind).length;

describe('the groove', () => {
	it('is cool, not cheerful: an unhurried tempo, a backbeat, a rolling bass under eighths', () => {
		expect(TEMPO).toBeGreaterThanOrEqual(90);
		expect(TEMPO).toBeLessThanOrEqual(108);
		expect(STEP).toBeCloseTo(60 / TEMPO / 4);
		const steps = bar(0);
		expect(steps.map((s) => s.some((e) => e.kind === 'kick'))).toEqual(
			Array.from({ length: 16 }, (_, i) => [0, 8, 11].includes(i))
		);
		expect(count(steps, 'snare')).toBe(2);
		expect(count(steps, 'hat')).toBe(8);
		expect(count(steps, 'bass')).toBe(16);
		expect(count(steps, 'arp')).toBe(8);
	});

	it('stays in the dark: every chord is minor or the flat sixth, never a bright major turn', () => {
		const minor = ([a, b]: readonly number[]) => b - a === 3;
		const flatSixOfA = (chord: readonly number[]) => chord[0] % 12 === 5;
		for (const { chord } of BARS) expect(minor(chord) || flatSixOfA(chord)).toBe(true);
	});

	it('plays the four bars round, each over its own root, from a pad on its first beat', () => {
		for (const [i, { root, chord }] of BARS.entries()) {
			const steps = bar(i * STEPS_PER_BAR);
			expect(steps[0]).toContainEqual({ kind: 'pad', notes: chord });
			expect(steps[0]).toContainEqual({ kind: 'bass', note: root, accent: true });
			for (const e of steps.flat())
				if (e.kind === 'arp') expect([...chord, chord[0] + 12]).toContain(e.note);
		}
		expect(stepEvents(BARS.length * STEPS_PER_BAR, 'groove')).toEqual(stepEvents(0, 'groove'));
	});

	it('plays on under the warp, to be faded out, and the warp’s rush ends as the dive’s light comes', () => {
		expect(bar(0, 'warp')).toEqual(bar(0, 'groove'));
		expect(SCENE_LEVELS.warp).toMatchObject({ groove: 0, score: 0, ambience: 0 });
		expect(DIVE_RUSH).toBe(FLASH);
	});

	it('gives the calm city its own bright music: major chords, a quick arpeggio, four on the floor', () => {
		const steps = bar(0, 'calm');
		expect(count(steps, 'kick')).toBe(4);
		expect(count(steps, 'pluck')).toBe(16);
		expect(count(steps, 'arp')).toBe(0);
		expect(steps[0]).toContainEqual({ kind: 'pad', notes: CALM_BARS[0].chord });
		const major = ([a, b]: readonly number[]) => b - a === 4;
		expect(CALM_BARS.filter(({ chord }) => major(chord)).length).toBe(3);
		expect(SCENE_LEVELS.calm).toMatchObject({ groove: 1, score: 0, ambience: 0 });
		expect(STRAYS.calm).toBe(false);
	});

	it('falters as something notices: the calm music’s drums thin, its arpeggio halves', () => {
		const steps = bar(0, 'falter');
		expect(count(steps, 'snare') + count(steps, 'hat')).toBe(0);
		expect(count(steps, 'kick')).toBe(2);
		expect(count(steps, 'pluck')).toBe(8);
		expect(SCENE_LEVELS.falter.brightness).toBeLessThan(SCENE_LEVELS.groove.brightness);
	});

	it('is gone once the eye has seen you, and the eerie score is back at full', () => {
		expect(bar(0, 'eerie').flat()).toEqual([]);
		expect(SCENE_LEVELS.eerie).toMatchObject({ groove: 0, score: 1 });
		// nothing spooky under the break-in: no score, no rain or wind
		expect(SCENE_LEVELS.groove).toMatchObject({ score: 0, ambience: 0 });
		expect(STRAYS).toEqual({
			groove: false,
			warp: false,
			calm: false,
			falter: true,
			eerie: true,
			arcade: false
		});
	});

	it('has the arcade’s own music: night-drive synthwave, a gated snare, a running arpeggio and a lead', () => {
		const kinds = (scene: 'arcade') =>
			bar(0, scene)
				.flat()
				.map((e) => e.kind);
		const first = kinds('arcade');
		for (const kind of ['kick', 'snare', 'hat', 'bass', 'pluck', 'pad'])
			expect(first).toContain(kind);
		// the lead answers every other pair of bars
		const lead = (b: number) =>
			bar(b * STEPS_PER_BAR, 'arcade')
				.flat()
				.filter((e) => e.kind === 'arp').length;
		expect(lead(0)).toBe(0);
		expect(lead(2)).toBeGreaterThan(0);
		expect(SCENE_LEVELS.arcade).toMatchObject({ score: 0 });
		expect(STRAYS.arcade).toBe(false);
	});
});
