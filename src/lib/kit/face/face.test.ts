import { describe, expect, it } from 'vitest';
import { EMOTIONS, Expression, LOOKS } from './expression';
import { FaceActor } from './gaze';
import { DEFAULT_VOICE, voiceOf } from './speakers';

describe('an expression', () => {
    it('moves to any emotion and stays put when asked for the one it has', () => {
        const face = new Expression();
        const seen: string[] = [];
        face.subscribe((e) => seen.push(e));
        face.feel('afraid');
        face.feel('afraid');
        face.feel('relieved');
        expect(face.emotion).toBe('relieved');
        expect(seen).toEqual(['calm', 'afraid', 'relieved']);
    });

    it('has a look for every emotion, and alarm widens the eyes', () => {
        expect(Object.keys(LOOKS).sort()).toEqual([...EMOTIONS].sort());
        expect(LOOKS.afraid.pupil).toBeGreaterThan(LOOKS.calm.pupil);
        expect(LOOKS.angry.tilt).toBeGreaterThan(0);
        expect(LOOKS.afraid.tilt).toBeLessThan(0);
    });
});

describe('a face’s life', () => {
    const run = (seed: number, talking: boolean) => {
        const life = new FaceActor({ seed });
        return Array.from({ length: 200 }, () => life.step(0.05, 1, talking));
    };

    it('is the same for the same seed and different for another', () => {
        expect(run(3, true)).toEqual(run(3, true));
        expect(run(3, true)).not.toEqual(run(4, true));
    });

    it('blinks, glances and keeps its eyes in range', () => {
        const frames = run(1, false);
        expect(frames.some((f) => f.blink < 1)).toBe(true);
        expect(frames.some((f) => Math.abs(f.x) > 0.1)).toBe(true);
        for (const f of frames) expect(Math.abs(f.x)).toBeLessThanOrEqual(1);
    });

    it('moves the mouth only while talking', () => {
        expect(Math.max(...run(1, true).map((f) => f.mouth))).toBeGreaterThan(0.3);
        expect(Math.max(...run(1, false).map((f) => f.mouth))).toBe(0);
    });
});

describe('voices', () => {
    it('gives each speaker a pitch of their own and a default to the rest', () => {
        expect(voiceOf('vesper').pitch).not.toBe(voiceOf('orin').pitch);
        expect(voiceOf('overrun').pitch).toBeLessThan(voiceOf('butler').pitch);
        expect(voiceOf('nobody')).toBe(DEFAULT_VOICE);
    });
});
