import { audioRepository } from '#lib/_test/repositories';
import { describe, expect, it } from 'vitest';
import { seededRandom } from '#lib/_test/random';
import { introSnapshot } from '#lib/visit/city/metropolis/intro';
import { AudioEngine } from './engine';
import { soundMood } from './mood';
import { BEDS } from './beds';
import { MACHINES, MACHINE_CEILING } from './machines';
import { DRIFT, EFFECT_FAMILY, familyParts, SIGNATURE } from './family';
import { tuneNote } from './room';
import { BELLS, CHORDS, chordSeconds, nextChord, odds, pitch, strays } from './score';

describe('soundMood', () => {
    it('is calm and has no heartbeat when nothing is looking', () => {
        expect(soundMood(undefined)).toEqual({ tension: 0, heart: 0, closeness: 0 });
    });

    it('tightens and quickens the heart as it closes in', () => {
        const searching = soundMood(introSnapshot('searching'));
        const locked = soundMood(introSnapshot('locked'));
        expect(searching.heart).toBeGreaterThan(0);
        expect(locked.tension).toBeGreaterThan(searching.tension);
        expect(locked.heart).toBeGreaterThan(searching.heart);
    });

    it('flat-lines when traced', () => {
        expect(soundMood({ ...introSnapshot('locked'), traced: true }).heart).toBe(0);
    });

    it('lets you hear your pulse when one miss from the end', () => {
        const weak = soundMood({ ...introSnapshot(undefined), integrity: 30 });
        expect(weak.heart).toBeGreaterThan(0);
    });
});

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

describe('SoundEngine', () => {
    it('does nothing, safely, before it is started or without audio support', () => {
        const engine = new AudioEngine({ repository: audioRepository() });
        engine.play('key');
        engine.setMood(soundMood(undefined));
        engine.start();
        expect(engine.started).toBe(false);
        engine.stop();
    });

    it('remembers settings and keeps the volume in range', () => {
        const engine = new AudioEngine({ repository: audioRepository() });
        engine.configure({ volume: 7, muted: true });
        expect(engine.config).toEqual({ volume: 1, muted: true });
    });
});

describe('families of big sounds', () => {
    const families = ['explosion', 'attack', 'glitch'] as const;

    it('puts each big effect in one family, and the new ones are only their family', () => {
        for (const [, kin] of Object.entries(EFFECT_FAMILY)) {
            expect(families).toContain(kin.family);
            expect(kin.size).toBeGreaterThan(0);
            expect(kin.size).toBeLessThanOrEqual(1);
        }
        expect(EFFECT_FAMILY.blast?.family).toBe('explosion');
        expect(EFFECT_FAMILY.glitch?.family).toBe('glitch');
        expect(EFFECT_FAMILY.crack?.family).toBe('explosion');
        expect(EFFECT_FAMILY.swoop?.family).toBe('attack');
        expect(EFFECT_FAMILY.error?.family).toBe('glitch');
    });

    it('keeps a family’s fundamental at any size, within the drift', () => {
        for (const family of families) {
            for (const size of [0, 0.5, 1]) {
                for (const drift of [0, 0.5, 1]) {
                    const tones = familyParts(family, size, drift).filter((p) => p.kind === 'tone');
                    const first = tones[0];
                    expect(first.from / SIGNATURE[family]).toBeGreaterThanOrEqual(1 - DRIFT - 1e-9);
                    expect(first.from / SIGNATURE[family]).toBeLessThanOrEqual(1 + DRIFT + 1e-9);
                }
            }
        }
    });

    it('grows with size: a bigger explosion is longer and louder', () => {
        const small = familyParts('explosion', 0.1);
        const large = familyParts('explosion', 1);
        expect(large[0].length).toBeGreaterThan(small[0].length);
        expect(large[0].level).toBeGreaterThan(small[0].level);
    });
});

describe('beds and soft machines', () => {
    it('keeps every machine under the ceiling, and every bed with something to play', () => {
        for (const machine of Object.values(MACHINES)) {
            expect(machine.level).toBeLessThanOrEqual(MACHINE_CEILING);
        }
        for (const bed of Object.values(BEDS)) {
            expect('noise' in bed || 'tones' in bed).toBe(true);
            expect(bed.level).toBeGreaterThan(0);
            expect(bed.level).toBeLessThanOrEqual(1);
        }
    });

    it('plays no tune from a bed', () => {
        expect(tuneNote({ id: 'x', gain: 1, pan: 0, sound: { bed: 'hall' } }, 0)).toBeUndefined();
    });
});
