import { describe, expect, it } from 'vitest';
import { Synth, type Effect } from './synth';
import type { GrooveEvent, Arrangement } from './groove';

/**
 * A stand-in for the Web Audio graph: every node and parameter takes whatever is asked of it
 * (connect, start, setTargetAtTime...), buffers have real channel data, and the clock reads 0.
 */
const fakeContext = () => {
    const calls: string[] = [];
    const thing = (name: string): unknown =>
        new Proxy(function () {}, {
            get: (_, key) => {
                if (key === 'value') return 0;
                if (typeof key === 'symbol') return undefined;
                return thing(`${name}.${key}`);
            },
            set: () => true,
            apply: () => {
                calls.push(name);
                return thing(`${name}()`);
            }
        });
    const buffer = (channels: number, length: number) => ({
        getChannelData: () => new Float32Array(length),
        numberOfChannels: channels,
        length
    });
    const context = new Proxy({} as Record<string, unknown>, {
        get: (_, key) => {
            if (key === 'sampleRate') return 8000;
            if (key === 'currentTime') return 0;
            if (key === 'createBuffer') return (c: number, l: number) => buffer(c, l);
            return () => thing(String(key));
        }
    });
    return { context: context as unknown as BaseAudioContext, calls };
};

const EFFECTS: readonly Effect[] = [
    'scan',
    'shutter',
    'comm',
    'msgIn',
    'msgOut',
    'blip',
    'step',
    'coin',
    'claw',
    'grab',
    'bell',
    'ticket',
    'cleared',
    'needle',
    'cabinet',
    'confetti',
    'pickup',
    'tick',
    'hum',
    'noticed',
    'flood',
    'knit',
    'portal',
    'crack',
    'chime',
    'drag'
];
const ARRANGEMENTS: readonly Arrangement[] = ['groove', 'warp', 'calm', 'falter', 'chase', 'eerie', 'horror', 'arcade'];
const GROOVE: readonly GrooveEvent[] = [
    { kind: 'kick' },
    { kind: 'snare' },
    { kind: 'hat', open: true, level: 1 },
    { kind: 'bass', note: 33, accent: true },
    { kind: 'arp', note: 60 },
    { kind: 'pad', notes: [48, 52, 55] }
];

describe('the synth', () => {
    it('builds its sound and plays everything it is asked for, then lets it all go', () => {
        const { context, calls } = fakeContext();
        const synth = new Synth({ context, destination: context.destination, dice: { next: () => 0.5 } });
        for (const effect of EFFECTS) synth.play(effect, 1);
        for (const arrangement of ARRANGEMENTS) synth.setArrangement(arrangement, 1);
        for (const event of GROOVE) synth.grooveStep(event, 1);
        synth.setMood({ tension: 0.5, closeness: 0.5 } as never, 1);
        synth.setWhisper(0.8, 1);
        synth.setChord(1, 1);
        synth.heartbeat(1, 0.5);
        synth.setRoom(undefined, 1);
        synth.roomNote('jukebox', 60, 1);
        synth.setVolume(0.5);
        synth.stray({ kind: 'bell', note: 60 } as never, 1);
        synth.warp('in', { at: 0 } as never, 1);
        synth.ride({} as never);
        synth.depart();
        const before = calls.length;
        synth.dispose();
        // the limiter is let go, and the sources still running are stopped
        expect(calls.slice(before).some((c) => c.endsWith('.disconnect'))).toBe(true);
        expect(calls.slice(before).some((c) => c.endsWith('.stop'))).toBe(true);
    });

    it('fades a started trip when it is stopped', () => {
        const { context, calls } = fakeContext();
        const synth = new Synth({ context, destination: context.destination, dice: { next: () => 0.5 } });
        const trip = synth.warp('in', { at: 0 } as never, 1);
        const before = calls.length;
        trip.stop();
        expect(calls.slice(before).some((c) => c.endsWith('linearRampToValueAtTime'))).toBe(true);
    });
});
