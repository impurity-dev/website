import { describe, expect, it } from 'vitest';
import { Dice } from '#lib/core/data/rng';
import { fakeAudio } from '#lib/_test/audio-context';
import { Band } from './band';
import type { GrooveEvent } from './groove';
import { Mixer } from '#lib/kit/audio/mixer/mixer';

const EVENTS: GrooveEvent[] = [
    { kind: 'kick' },
    { kind: 'choir', notes: [57, 60], steps: 8 },
    { kind: 'drone', note: 45, steps: 8 },
    { kind: 'swell', note: 60, steps: 8 },
    { kind: 'shriek', note: 80, steps: 4 },
    { kind: 'scrape', note: 50 },
    { kind: 'snare' },
    { kind: 'clap' },
    { kind: 'tom', note: 48 },
    { kind: 'crash' },
    { kind: 'impact' },
    { kind: 'riser', steps: 16 },
    { kind: 'hat', open: true, level: 0.5 },
    { kind: 'hat', open: false, level: 0.5 },
    { kind: 'bass', note: 40, accent: true },
    { kind: 'bass', note: 40, accent: false, chip: true, reese: 0.5, steps: 2 },
    { kind: 'arp', note: 72 },
    { kind: 'lead', voice: 'saw', note: 72, steps: 2 },
    { kind: 'lead', voice: 'chip', note: 72, steps: 2, octave: true },
    { kind: 'lead', voice: 'bell', note: 72, steps: 2 },
    { kind: 'lead', voice: 'glass', note: 72, steps: 2 },
    { kind: 'lead', voice: 'box', note: 72, steps: 2 },
    { kind: 'pad', notes: [57, 60, 64] },
    { kind: 'pluck', note: 76 },
    { kind: 'ghost', note: 57 }
];

const make = () => {
    const audio = fakeAudio();
    const mixer = new Mixer({ context: audio.context, out: audio.node, hall: audio.node, dice: new Dice({ seed: 1 }) });
    return { ...audio, band: new Band({ context: audio.context, mixer, noise: audio.buffer, dice: new Dice({ seed: 3 }) }) };
};

describe('Band', () => {
    it('plays every kind of event, and each makes some sound from the time asked', () => {
        for (const event of EVENTS) {
            const { band, calls } = make();
            calls.length = 0;

            expect(() => band.play(event, 5), event.kind).not.toThrow();
            const starts = calls.filter((c) => c.name.endsWith('.start')).map((c) => c.args[0] as number);
            expect(starts.length, event.kind).toBeGreaterThan(0);
            expect(Math.min(...starts), event.kind).toBeGreaterThanOrEqual(5);
        }
    });

    it('holds a note for longer at a slower pace', () => {
        const stops = (step: number) => {
            const { band, calls } = make();
            calls.length = 0;
            band.play({ kind: 'drone', note: 45, steps: 8 }, 0, step);
            return Math.max(...calls.filter((c) => c.name.endsWith('.stop')).map((c) => c.args[0] as number));
        };

        expect(stops(0.3)).toBeGreaterThan(stops(0.1));
    });
});
