import { describe, expect, it } from 'vitest';
import { Channels, Dial, tune } from './dials';
import { at, IDENTITY } from './transform';

describe('Dial', () => {
    it('starts at its minimum and holds what it is given between its ends', () => {
        const dial = new Dial({ min: 2, max: 4 });

        expect(dial.value).toBe(2);
        dial.set(9);
        expect(dial.value).toBe(4);
        dial.set(-1);
        expect(dial.value).toBe(2);
    });

    it('starts where it is told, held between its ends', () => {
        expect(new Dial({ value: 0.5 }).value).toBe(0.5);
        expect(new Dial({ value: 7 }).value).toBe(1);
    });
});

describe('Channels and tune', () => {
    it('writes to a declared channel by name', () => {
        const channels = new Channels();
        channels.declare('intensity', { value: 1 });

        tune(channels, 'intensity', 0.25);

        expect(channels.value('intensity')).toBe(0.25);
    });

    it('throws on a name nothing declared, so a typo is found in testing', () => {
        const channels = new Channels();

        expect(() => tune(channels, 'intensty', 1)).toThrow("no channel 'intensty'");
        expect(() => channels.value('intensty')).toThrow("no channel 'intensty'");
    });
});

describe('Transform', () => {
    it('stands at a position, unturned and unscaled', () => {
        expect(at([1, 2, 3])).toEqual({ ...IDENTITY, position: [1, 2, 3] });
        expect(IDENTITY.scale).toEqual([1, 1, 1]);
    });
});
