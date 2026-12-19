import { describe, expect, it } from 'vitest';
import { seededRandom } from '#lib/_test/random';
import { BELLS, CHORDS, chordSeconds, nextChord, odds, pitch, strays } from './score';

describe('score', () => {
    it('tunes A above middle C to 440', () => {
        expect(pitch(69)).toBe(440);
        expect(pitch(81)).toBeCloseTo(880);
    });

    it('never repeats a chord, visits them all and keeps coming home', () => {
        const random = seededRandom(1);
        const seen: number[] = [0];
        for (let i = 0; i < 400; i++) seen.push(nextChord(seen.at(-1)!, random));
        seen.slice(1).forEach((chord, i) => expect(chord).not.toBe(seen[i]));
        expect(new Set(seen).size).toBe(CHORDS.length);
        expect(seen.filter((c) => c === 0).length).toBeGreaterThan(seen.length / 4);
    });

    it('moves faster and swells more under tension', () => {
        expect(chordSeconds(1)).toBeLessThan(chordSeconds(0));
        expect(odds(1).swell).toBeGreaterThan(odds(0).swell);
        for (const chance of Object.values(odds(1))) expect(chance).toBeGreaterThan(0);
    });

    it('scatters stray sounds sparingly', () => {
        const random = seededRandom(2);
        const events = Array.from({ length: 600 }, () => strays(0, random)).flat();
        expect(events.length).toBeGreaterThan(60);
        expect(events.length).toBeLessThan(300);
        for (const e of events) if (e.kind === 'bell') expect(BELLS).toContain(e.note);
    });
});
