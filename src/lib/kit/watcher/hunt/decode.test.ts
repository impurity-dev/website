import { describe, expect, it } from 'vitest';
import { seededRandom } from '#lib/_test/random';
import { decode } from './decode';

describe('decode', () => {
    const label = 'BEING WATCHED';

    it('keeps the length and the gaps while it is still noise', () => {
        const noise = decode(label, 0, seededRandom(1));
        expect(noise).toHaveLength(label.length);
        expect(noise[5]).toBe(' ');
        expect(noise).not.toBe(label);
    });

    it('settles from the left and ends on the text itself', () => {
        expect(decode(label, 0.5, seededRandom(2)).startsWith('BEING ')).toBe(true);
        expect(decode(label, 1)).toBe(label);
        expect(decode(label, 4)).toBe(label);
    });
});
