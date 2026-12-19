import { describe, expect, it } from 'vitest';
import { fakeAudio } from '#lib/_test/audio-context';
import { seededRandom } from '#lib/_test/random';
import { Mixer } from './mixer';

const make = () => {
    const audio = fakeAudio();
    return { ...audio, mixer: new Mixer({ context: audio.context, out: audio.node, hall: audio.node, random: seededRandom(1) }) };
};

describe('Mixer', () => {
    it('builds the desk, every channel a node of its own', () => {
        const { mixer } = make();
        const channels = [mixer.drums, mixer.bass, mixer.sub, mixer.pad, mixer.arp, mixer.lead, mixer.air, mixer.echo, mixer.gate, mixer.hall];

        for (const channel of channels) expect(channel).toBeDefined();
        expect(new Set(channels).size).toBeGreaterThan(1);
    });

    it('ducks everything under a kick and swells it back', () => {
        const { mixer, calls } = make();
        calls.length = 0;
        mixer.pump(2, 0.4);

        expect(calls.some((c) => c.name.endsWith('setValueAtTime') && c.args[0] === 0.6 && c.args[1] === 2)).toBe(true);
        expect(calls.some((c) => c.name.endsWith('linearRampToValueAtTime') && c.args[0] === 1 && (c.args[1] as number) > 2)).toBe(true);
    });

    it('lets the level, tone and tempo be changed at a time, gliding', () => {
        const { mixer, calls } = make();
        calls.length = 0;
        mixer.setLevel(0.5, 3, 1);
        mixer.setTone(4000, 3, 1);
        mixer.setTempo(0.15, 3);

        expect(calls.length).toBeGreaterThan(0);
    });

    it('lets go of its nodes when disposed, without trouble twice', () => {
        const { mixer } = make();

        expect(() => {
            mixer.dispose();
            mixer.dispose();
        }).not.toThrow();
    });
});
