import { describe, expect, it } from 'vitest';
import { fakeAudio } from '#lib/_test/audio-context';
import { seededRandom } from '#lib/_test/random';
import { filterNode, gainNode, pannerNode, Primitives } from './primitives';
import type { ScoreEvent } from '#lib/kit/audio/beds/score';

const make = () => {
    const audio = fakeAudio();
    const primitives = new Primitives({ context: audio.context, effects: audio.node, details: audio.node, reverb: audio.node, noise: audio.buffer, random: seededRandom(2) });
    return { ...audio, primitives };
};
const starts = (calls: { name: string; args: unknown[] }[]) => calls.filter((c) => c.name.endsWith('.start')).map((c) => c.args[0] as number);

describe('node helpers', () => {
    it('make a node with its value set and connect it on', () => {
        const { context, node, calls } = fakeAudio();
        gainNode(context, 0.5, node);
        filterNode(context, 'lowpass', 800, 2, node);
        pannerNode(context, -1, node);

        expect(calls.filter((c) => c.name.endsWith('connect'))).toHaveLength(3);
    });
});

describe('Primitives', () => {
    it('draws its random from the seed it was given', () => {
        expect(make().primitives.random()).toBe(make().primitives.random());
    });

    it('starts a tone at the time asked and lets it go after its length', () => {
        const { primitives, calls } = make();
        primitives.tone({ at: 4, from: 440, length: 0.5, level: 0.2 });

        expect(starts(calls)).toEqual([4]);
        expect(calls.some((c) => c.name.endsWith('.stop') && (c.args[0] as number) > 4.4)).toBe(true);
    });

    it('slides a tone in pitch only when given somewhere to go', () => {
        const slid = (to?: number) => {
            const { primitives, calls } = make();
            primitives.tone({ at: 0, from: 440, to, length: 1, level: 0.2 });
            return calls.filter((c) => c.name.includes('frequency.exponentialRampToValueAtTime')).length;
        };

        expect(slid(880)).toBeGreaterThan(slid(undefined));
    });

    it('bursts noise into a band, from somewhere in the loop', () => {
        const { primitives, calls } = make();
        primitives.burst({ at: 1, band: 'bandpass', from: 1000, length: 0.3, level: 0.3 });

        expect(starts(calls)).toEqual([1]);
    });

    it('plays the scanner’s line from the time asked', () => {
        const { primitives, calls } = make();
        primitives.laser(2);

        expect(Math.min(...starts(calls))).toBeGreaterThanOrEqual(2);
    });

    it('plays every kind of stray sound of the score', () => {
        const events: ScoreEvent[] = [
            { kind: 'bell', note: 72, pan: 0.2 },
            { kind: 'swell', note: 60 },
            { kind: 'clank', pan: -0.3 },
            { kind: 'whisper', pan: 0.5 },
            { kind: 'thunder' }
        ];
        for (const event of events) {
            const { primitives, calls } = make();
            primitives.stray(event, 3);

            expect(starts(calls).length, event.kind).toBeGreaterThan(0);
            expect(Math.min(...starts(calls)), event.kind).toBeGreaterThanOrEqual(3);
        }
    });
});
