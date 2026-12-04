import { describe, expect, it } from 'vitest';
import { STEPS_PER_BAR, stepEvents } from './groove';
import { bar, EERIE_LINE, GHOST_LOOP, JUKEBOX, stepOf, trackEvents } from './jukebox';
import { STEP } from './groove';

const barOf = (n: number, at = 0) =>
	Array.from({ length: STEPS_PER_BAR * 4 }, (_, i) => trackEvents(at + i, n)).flat();

describe('the jukebox', () => {
	it('has seven tracks, each with a title and its own groove', () => {
		expect(JUKEBOX).toHaveLength(7);
		const grooves = JUKEBOX.map((_, i) => JSON.stringify(barOf(i + 1)));
		expect(new Set(grooves).size).toBe(7);
		for (const [i] of JUKEBOX.entries()) {
			const events = barOf(i + 1);
			for (const kind of ['kick', 'bass', 'pad'])
				expect(
					events.some((e) => e.kind === kind),
					`${i + 1} ${kind}`
				).toBe(true);
		}
	});

	it('spells its chords right: minor thirds for minor, major for major, the bass under them', () => {
		expect(bar('Em')).toEqual({ root: 28, chord: [52, 55, 59] });
		expect(bar('F#m').chord[1] - bar('F#m').chord[0]).toBe(3);
		expect(bar('Bb').chord[1] - bar('Bb').chord[0]).toBe(4);
		for (const name of ['C', 'C#m', 'Ab', 'B'])
			expect(bar(name).root).toBeLessThan(bar(name).chord[0]);
		expect(() => bar('H')).toThrow();
	});

	it('is the arcade’s music, track by track, and loops', () => {
		expect(stepEvents(5, 'arcade', 3)).toEqual(trackEvents(5, 3));
		expect(stepEvents(5, 'arcade')).toEqual(trackEvents(5, 1));
		expect(trackEvents(STEPS_PER_BAR * 8, 2)).toEqual(trackEvents(0, 2));
	});

	it('runs one track at its own tempo and the rest at the groove’s', () => {
		expect(stepOf(1)).toBe(STEP);
		expect(stepOf(6)).toBeLessThan(STEP);
	});

	it('plays the eerie line backwards, quietly, at the end of Underpass’s loop and nowhere else', () => {
		const loop = Array.from({ length: GHOST_LOOP * STEPS_PER_BAR }, (_, s) =>
			trackEvents(s, 7)
		).flat();
		const ghosts = loop.flatMap((e) => (e.kind === 'ghost' ? [e.note] : []));
		expect(ghosts).toEqual([...EERIE_LINE].reverse());
		expect(barOf(7, 0).some((e) => e.kind === 'ghost')).toBe(false);
		for (let n = 1; n <= 6; n++) expect(barOf(n).some((e) => e.kind === 'ghost')).toBe(false);
	});
});
