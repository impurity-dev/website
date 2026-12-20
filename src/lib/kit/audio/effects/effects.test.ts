import { describe, expect, it } from 'vitest';
import { fakeAudio } from '#lib/_test/audio-context';
import { seededRandom } from '#lib/_test/random';
import { EFFECTS } from './effects';
import { Primitives } from '#lib/kit/audio/synth/primitives';

const primitives = () => {
    const { context, node, calls, buffer } = fakeAudio();
    return { calls, primitives: new Primitives({ context, effects: node, details: node, reverb: node, noise: buffer, random: seededRandom(5) }) };
};

describe('EFFECTS', () => {
    it('plays every effect without trouble, at any voice', () => {
        for (const [name, play] of Object.entries(EFFECTS)) {
            for (const voice of [0.5, 1, 2]) {
                const { primitives: p } = primitives();

                expect(() => play(p, 3, voice), name).not.toThrow();
            }
        }
    });

    it('sounds the same twice, from the same seed', () => {
        for (const [name, play] of Object.entries(EFFECTS)) {
            const [a, b] = [primitives(), primitives()];
            play(a.primitives, 1, 1);
            play(b.primitives, 1, 1);

            const numbers = (calls: typeof a.calls) => calls.map((c) => [c.name, ...c.args.filter((x) => typeof x === 'number')]);

            expect(numbers(a.calls), name).toEqual(numbers(b.calls));
        }
    });

    it('schedules nothing before it was asked to', () => {
        for (const [name, play] of Object.entries(EFFECTS)) {
            const { primitives: p, calls } = primitives();
            play(p, 10, 1);
            const starts = calls.filter((c) => c.name.endsWith('.start')).map((c) => c.args[0]);

            expect(
                starts.every((t) => typeof t !== 'number' || t >= 10),
                name
            ).toBe(true);
        }
    });
});
