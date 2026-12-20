import { describe, expect, it } from 'vitest';
import { tabOffer } from './shell-offers';

const ways = [{ command: 'cd train' }, { command: 'cd gantry' }, { command: 'cd door' }];

describe('Tab among the offers', () => {
    it('fills in the one that fits what was typed', () => {
        expect(tabOffer('cd g', 'cd g', ways)).toBe('cd gantry');
        expect(tabOffer('', '', [{ command: 'ls' }])).toBe('ls');
    });

    it('goes as far as they agree, then through each in turn, and round again', () => {
        const taken: string[] = [];
        let line = '';
        for (let i = 0; i < 5; i++) taken.push((line = tabOffer('', line, ways)!));
        expect(taken).toEqual(['cd ', 'cd train', 'cd gantry', 'cd door', 'cd train']);
    });

    it('goes through only those that fit', () => {
        const more = [...ways, { command: 'sudo kill 401' }];
        expect(tabOffer('cd d', 'cd door', more)).toBe('cd door');
        expect(tabOffer('s', 's', more)).toBe('sudo kill 401');
    });

    it('leaves Tab to the shell when nothing fits', () => {
        expect(tabOffer('cat ', 'cat ', ways)).toBeUndefined();
        expect(tabOffer('', '', [])).toBeUndefined();
    });
});
