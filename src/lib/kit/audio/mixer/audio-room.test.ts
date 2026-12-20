import { describe, expect, it } from 'vitest';
import { placeSource, tuneNote } from './audio-room';

describe('placeSource', () => {
    it('is at full level within reach and falls away beyond it, never silent', () => {
        const at = (z: number) => placeSource([0, 0, 0], [0, 0, 10], [0, 0, z]).gain;

        expect(at(2)).toBe(1);
        expect(at(12)).toBeLessThan(1);
        expect(at(60)).toBeLessThan(at(12));
        expect(at(60)).toBeGreaterThan(0);
    });

    it('pans to the side it is on, as you face', () => {
        const pan = (x: number) => placeSource([0, 0, 0], [0, 0, 10], [x, 0, 5]).pan;

        expect(pan(5)).toBeGreaterThan(0);
        expect(pan(-5)).toBeLessThan(0);
        expect(pan(0)).toBe(0);
        expect(Math.abs(pan(500))).toBeLessThanOrEqual(0.8 + 1e-9);
    });

    it('does not pan a source you are standing on', () => {
        expect(placeSource([1, 0, 1], [1, 0, 9], [1, 0, 1])).toEqual({ gain: 1, pan: 0 });
    });
});

describe('tuneNote', () => {
    it('plays a cabinet’s tune on the sixteenths, round and round, and a rest as nothing', () => {
        const source = { id: 'a', gain: 1, pan: 0, sound: { tune: [60, -1, 64] } };

        expect(tuneNote(source, 0)).toBe(60);
        expect(tuneNote(source, 1)).toBeUndefined();
        expect(tuneNote(source, 5)).toBe(64);
    });

    it('plays none for rain', () => {
        expect(tuneNote({ id: 'r', gain: 1, pan: 0, sound: 'rain' }, 0)).toBeUndefined();
    });
});
