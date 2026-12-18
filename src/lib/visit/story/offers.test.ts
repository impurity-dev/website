import { describe, expect, it } from 'vitest';
import { designOf } from '#lib/kit/face';
import { offersOf } from './offers';
import { Story } from './story';

const idle = new Story().snapshot();

describe('what the opening offers at the prompt', () => {
    it('offers the line that goes on, or one worth trying, in no colour', () => {
        expect(offersOf({ ...idle, command: 'yes', suggest: 'ls' })).toEqual([{ command: 'yes' }]);
        expect(offersOf({ ...idle, suggest: 'ls' })).toEqual([{ command: 'ls' }]);
        expect(offersOf(idle)).toEqual([]);
    });

    it('colours only the ways someone points down: the crew unnamed until met', () => {
        const offers = offersOf({
            ...idle,
            beat: 'chase1',
            choices: ['cd wires', 'cd alley', 'cd stall'],
            advice: { wires: ['vesper'], alley: ['watcher'] }
        });
        expect(offers.map((o) => o.command)).toEqual(['cd wires', 'cd alley', 'cd stall']);
        expect(offers[0].tones).toEqual([designOf('vesper').accent]);
        expect(offers[0].by).toBe('???');
        expect(offers[1].tones).toEqual([designOf('watcher').accent]);
        expect(offers[2]).toEqual({ command: 'cd stall' });
    });

    it('puts what is coming for you before the ways', () => {
        const offers = offersOf({
            ...idle,
            beat: 'chase1',
            command: 'strike',
            quick: { word: 'strike', left: 1, seconds: 3 },
            choices: ['cd wires']
        });
        expect(offers.map((o) => o.command)).toEqual(['strike', 'cd wires']);
    });

    it('offers the vote QUORUM waits for', () => {
        const arcade = {
            tickets: 0,
            learned: 0,
            of: 1,
            carried: [],
            vote: { phrase: 'aye', left: 5 }
        };
        expect(offersOf({ ...idle, suggest: 'ls', arcade })[0].command).toBe('aye');
    });
});
