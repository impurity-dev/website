import { describe, expect, it } from 'vitest';
import { FLASH } from '$lib/visit/breakin/dive';
import { SWEEP_SECONDS } from '$lib/kit/identity/sounds';
import { DIVE_RUSH, SCAN_PASS } from './synth';
import { SCENE_LEVELS, STRAYS, STEP, STEPS_PER_BAR, stepEvents, TEMPO, type Scene } from './groove';
import { barIn, MODES, MOTIF, themeAt } from './theme';

const bars = (n: number, scene: Scene, start = 0) =>
	Array.from({ length: STEPS_PER_BAR * n }, (_, i) => stepEvents(start + i, scene));
const count = (steps: ReturnType<typeof bars>, kind: string) =>
	steps.flat().filter((e) => e.kind === kind).length;
const tune = (n: number, scene: Scene) =>
	bars(n, scene)
		.flat()
		.flatMap((e) => (e.kind === 'lead' ? [e] : []));

describe('the one song', () => {
	it('is four chords in A, dark in the minor', () => {
		expect([0, 1, 2, 3].map((i) => barIn('minor', i))).toEqual([
			{ root: 33, chord: [57, 60, 64] }, // A minor
			{ root: 29, chord: [53, 57, 60] }, // F
			{ root: 26, chord: [50, 53, 57] }, // D minor
			{ root: 28, chord: [52, 55, 59] } // E minor
		]);
		expect(barIn('major', 0).chord).toEqual([57, 61, 64]);
		expect(barIn('minor', 4)).toEqual(barIn('minor', 0));
	});

	it('has a tune of four bars that holds each note until the next, and loops', () => {
		expect(MOTIF).toHaveLength(32);
		expect(themeAt('minor', 0)).toEqual({ note: 69, steps: 4 });
		expect(themeAt('minor', 1)).toBeUndefined();
		expect(themeAt('minor', 2)).toBeUndefined();
		expect(themeAt('minor', 64)).toEqual(themeAt('minor', 0));
		expect(themeAt('minor', 8, 2)).toEqual({ note: 76, steps: 12 });
	});

	it('is the same tune in every mood, bent by the mode: its fifth a tritone in the horror', () => {
		const degrees = (scene: Scene, mode: keyof typeof MODES, base: number) =>
			tune(16, scene)
				.slice(0, 8)
				.map((e) => (MODES[mode] as readonly number[]).indexOf((e.note - base + 120) % 12));
		const home = degrees('groove', 'minor', 69);
		expect(degrees('calm', 'major', 69)).toEqual(home);
		expect(degrees('chase', 'phrygian', 69)).toEqual(home);
		expect(degrees('eerie', 'harmonic', 69)).toEqual(home);
		expect(degrees('horror', 'locrian', 57)).toEqual(home);
		const [first, fifth] = tune(16, 'horror');
		expect(fifth.note - first.note).toBe(6);
	});

	it('keeps each mood to its own voice and pace', () => {
		const voices = (scene: Scene) => [...new Set(tune(4, scene).map((e) => e.voice))];
		expect(voices('groove')).toEqual(['saw']);
		expect(voices('calm')).toEqual(['bell']);
		expect(voices('arcade')).toEqual(['chip']);
		expect(voices('eerie')).toEqual(['glass']);
		expect(voices('horror')).toEqual(['broken']);
		expect(tune(4, 'eerie').length).toBeLessThan(tune(4, 'calm').length);
		expect(tune(4, 'calm').length).toBeLessThan(tune(4, 'chase').length);
	});
});

describe('the arrangements', () => {
	it('is cool in the break-in: an unhurried tempo, a backbeat, a rolling bass under eighths', () => {
		expect(TEMPO).toBeGreaterThanOrEqual(90);
		expect(TEMPO).toBeLessThanOrEqual(108);
		expect(STEP).toBeCloseTo(60 / TEMPO / 4);
		const steps = bars(1, 'groove');
		expect(steps.map((s) => s.some((e) => e.kind === 'kick'))).toEqual(
			Array.from({ length: 16 }, (_, i) => [0, 8, 11].includes(i))
		);
		expect(count(steps, 'snare')).toBe(2);
		expect(count(steps, 'hat')).toBe(8);
		expect(count(steps, 'bass')).toBe(16);
		expect(count(steps, 'arp')).toBe(8);
		// the tune comes every other time round
		expect(count(bars(4, 'groove', 64), 'lead')).toBe(0);
	});

	it('plays on under the warp, to be faded out, and the warp’s rush ends as the dive’s light comes', () => {
		expect(bars(1, 'warp')).toEqual(bars(1, 'groove'));
		expect(SCENE_LEVELS.warp).toMatchObject({ groove: 0, score: 0, ambience: 0 });
		expect(DIVE_RUSH).toBe(FLASH);
	});

	it('wonders on the train: major, no snare, wide chords two bars long', () => {
		const steps = bars(2, 'calm');
		expect(count(steps, 'snare')).toBe(0);
		expect(steps[0]).toContainEqual({ kind: 'pad', notes: [57, 61, 64, 69], bars: 2 });
		expect(count(steps, 'pad')).toBe(1);
		expect(SCENE_LEVELS.calm).toMatchObject({ score: 0, ambience: 0 });
	});

	it('falters as something notices: minor now, the tune breaking off', () => {
		expect(bars(2, 'falter')[0]).toContainEqual({
			kind: 'pad',
			notes: [57, 60, 64, 69],
			bars: 2
		});
		expect(tune(8, 'falter').length).toBeLessThan(tune(8, 'calm').length);
		expect(count(bars(2, 'falter'), 'hat')).toBe(0);
	});

	it('has no drums in the safehouse, and the dread under it', () => {
		const steps = bars(16, 'eerie');
		expect(count(steps, 'kick') + count(steps, 'snare') + count(steps, 'hat')).toBe(0);
		expect(SCENE_LEVELS.eerie.score).toBeGreaterThan(0);
		expect(SCENE_LEVELS.eerie.score).toBeLessThan(SCENE_LEVELS.horror.score);
	});

	it('keeps all dread out of the break-in: no score, no rain, no strays', () => {
		expect(SCENE_LEVELS.groove).toMatchObject({ score: 0, ambience: 0 });
		expect(STRAYS).toMatchObject({
			groove: false,
			calm: false,
			arcade: false,
			eerie: true,
			horror: true
		});
	});
});

describe('the scanner', () => {
	it('is heard for exactly as long as each pass of its line', () => {
		expect(SCAN_PASS).toBe(SWEEP_SECONDS);
	});
});
