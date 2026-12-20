import { describe, expect, it } from 'vitest';
import { fakeAudio } from '#lib/_test/audio-context';
import { seededRandom } from '#lib/_test/random';
import { INTERFACE_EFFECTS } from './effects-interface';
import { Primitives } from '#lib/kit/audio/synth/primitives';

describe('INTERFACE_EFFECTS', () => {
    it('is a table of effects that each play without trouble and make some sound or are a family alone', () => {
        const names = Object.keys(INTERFACE_EFFECTS);

        expect(names.length).toBeGreaterThan(0);
        for (const [name, play] of Object.entries(INTERFACE_EFFECTS) as [string, (p: Primitives, at: number, voice: number) => void][]) {
            const { context, node, calls, buffer } = fakeAudio();
            const p = new Primitives({ context, effects: node, details: node, reverb: node, noise: buffer, random: seededRandom(1) });

            expect(() => play(p, 2, 1), name).not.toThrow();
            expect(calls.length === 0 || calls.some((c) => c.name.endsWith('.start')), name).toBe(true);
        }
    });
});
