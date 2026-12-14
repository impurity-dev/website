import { describe, expect, it } from 'vitest';
import { HANDOFF } from '#lib/visit/breakin/dive';
import { WARP_IN } from '#lib/engine/scene/transition';
import { SWEEP_SECONDS } from '#lib/kit/identity/sounds';
import { DIVE_RUSH, SCAN_PASS } from './synth';

import {
	BREAKIN,
	DROP_STEP,
	SCENE_LEVELS,
	sectionOf,
	STEPS_PER_BAR,
	STRAYS,
	stepEvents,
	DRIVE,
	TEMPOS,
	type Scene
} from './groove';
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
		expect(degrees('horror', 'locrian', 81)).toEqual(home);
		const [first, fifth] = tune(16, 'horror');
		expect(fifth.note - first.note).toBe(6);
	});

	it('keeps each mood to its own voice and pace', () => {
		const voices = (scene: Scene) => [...new Set(tune(12, scene).map((e) => e.voice))];
		expect(voices('groove')).toEqual(['saw']);
		expect(voices('calm')).toEqual(['bell']);
		expect(voices('arcade')).toEqual(['chip']);
		expect(voices('eerie')).toEqual(['glass']);
		expect(voices('horror')).toEqual(['box']);
		expect(tune(4, 'eerie').length).toBeLessThan(tune(4, 'calm').length);
		expect(tune(4, 'calm').length).toBeLessThan(tune(4, 'chase').length);
	});
});

describe('the arrangements', () => {
	it('keeps one pace to the turn, runs faster in the chase and slow in the horror', () => {
		expect(new Set([TEMPOS.groove, TEMPOS.calm, TEMPOS.falter])).toEqual(
			new Set([TEMPOS.groove])
		);
		expect(TEMPOS.chase).toBeGreaterThan(TEMPOS.groove);
		expect(TEMPOS.horror).toBeLessThan(80);
	});

	it('opens the break-in on an impact with no backbeat yet', () => {
		const intro = bars(BREAKIN.intro, 'groove');
		expect(intro[0]).toContainEqual({ kind: 'impact' });
		expect(count(intro, 'snare')).toBe(0);
		expect(count(intro, 'lead')).toBe(0);
		expect(count(intro, 'pad')).toBe(BREAKIN.intro);
	});

	it('builds, then drops: four on the floor, a backbeat, and the tune', () => {
		const build = bars(BREAKIN.build, 'groove', BREAKIN.intro * STEPS_PER_BAR);
		expect(count(build, 'riser')).toBe(1);
		expect(count(build, 'lead')).toBe(0);
		const drop = bars(1, 'groove', DROP_STEP);
		expect(drop.map((s) => s.some((e) => e.kind === 'kick'))).toEqual(
			Array.from({ length: 16 }, (_, i) => i % 4 === 0)
		);
		expect(count(drop, 'snare')).toBe(2);
		expect(count(drop, 'bass')).toBe(16);
		expect(count(drop, 'lead')).toBeGreaterThan(0);
	});

	it('goes round build, drop, peak and rest, the intro heard only once', () => {
		const heard = Array.from({ length: 52 }, (_, bar) => sectionOf(bar).section);
		expect(heard.filter((s) => s === 'intro')).toHaveLength(BREAKIN.intro);
		const round = BREAKIN.build + BREAKIN.drop + BREAKIN.rest;
		expect(heard.slice(4, 4 + round)).toEqual(heard.slice(4 + round, 4 + round * 2));
		expect([...new Set(heard)]).toEqual(['intro', 'build', 'drop', 'peak', 'rest']);
	});

	it('holds its breath while you are scanned: a pulse and a climb, no backbeat, no tune', () => {
		const scan = Array.from({ length: STEPS_PER_BAR * 8 }, (_, i) =>
			stepEvents(DROP_STEP + i, 'groove', 1, { scanning: true })
		);
		expect(count(scan, 'snare') + count(scan, 'hat') + count(scan, 'lead')).toBe(0);
		expect(count(scan, 'riser')).toBe(4);
		expect(count(scan, 'kick')).toBe(16);
	});

	it('plays on under the warp, to be faded out, and the warp’s rush ends as the dive’s light comes', () => {
		expect(bars(1, 'warp')).toEqual(bars(1, 'groove'));
		expect(SCENE_LEVELS.warp).toMatchObject({ groove: 0, score: 0, ambience: 0 });
		expect(DIVE_RUSH).toBeCloseTo(HANDOFF + WARP_IN.cut);
	});

	it('wonders on the train: major, a light beat, no snare, wide chords two bars long', () => {
		const steps = bars(2, 'calm');
		expect(count(steps, 'snare')).toBe(0);
		expect(count(steps, 'kick')).toBe(8);
		expect(steps[0]).toContainEqual({ kind: 'pad', notes: [57, 61, 64, 69], bars: 2 });
		expect(count(steps, 'pad')).toBe(1);
		expect(SCENE_LEVELS.calm).toMatchObject({ score: 0, ambience: 0 });
	});

	it('turns without losing the beat, and builds: bass, then backbeat and the tune', () => {
		const bar = (n: number) => bars(1, 'falter', n * STEPS_PER_BAR);
		for (let n = 0; n < 8; n++) expect(count(bar(n), 'kick')).toBe(4);
		expect(count(bar(0), 'bass')).toBeLessThan(count(bar(2), 'bass'));
		expect(count(bar(2), 'snare')).toBe(0);
		expect(count(bar(4), 'clap')).toBe(2);
		expect(count(bar(4), 'lead')).toBeGreaterThan(0);
		expect(count(bar(5), 'lead')).toBe(0);
	});

	it('drops at once in the chase, and nothing but the break-in’s drop drives it', () => {
		const first = bars(1, 'chase');
		expect(first[0]).toContainEqual({ kind: 'impact' });
		expect(count(first, 'kick')).toBe(4);
		expect(count(first, 'clap')).toBe(2);
		expect(count(first, 'bass')).toBe(16);
	});

	it('keeps no time in the horror: a choir, a drone, and things that creep in', () => {
		const steps = bars(16, 'horror');
		expect(count(steps, 'kick') + count(steps, 'snare') + count(steps, 'hat')).toBe(0);
		for (const kind of ['choir', 'drone', 'swell', 'scrape', 'shriek'])
			expect(count(steps, kind)).toBeGreaterThan(0);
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

describe('the chase building leg by leg', () => {
	const bars = (drive: number, hush = false) =>
		Array.from({ length: STEPS_PER_BAR * 16 }, (_, i) =>
			stepEvents(i, 'chase', 1, { drive, hush })
		).flat();
	const count = (events: ReturnType<typeof bars>, kind: string) =>
		events.filter((e) => e.kind === kind).length;

	it('adds to itself as it drives harder, and falls silent in the air', () => {
		const [low, mid, high] = [0, (DRIVE.full + DRIVE.lead) / 2, 1].map((d) => bars(d));
		expect(mid.length).toBeGreaterThan(low.length);
		expect(high.length).toBeGreaterThan(mid.length);
		expect(count(high, 'kick')).toBeGreaterThan(count(mid, 'kick'));
		expect(bars(1, true)).toEqual([]);
	});
});
