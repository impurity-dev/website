import { describe, expect, it } from 'vitest';
import { Dodge, type DodgeProps } from './dodge';
import { DODGES, type Hurl } from '#lib/visit/street';
import { BLOCKED, HARMLESS } from '#lib/visit/story/script/lines';

const HURL: Hurl = { id: 0, kind: 'drone', word: 'duck', share: 0.5, tell: 1.5, window: 2, side: 0 };

const make = (moment: DodgeProps['moment'] = { after: 0 }) => new Dodge({ hurl: HURL, way: 'crossing', moment });

describe('a thing thrown at you', () => {
    it('is dodged by a word the opening has no other use for', () => {
        for (const word of DODGES) {
            expect(HARMLESS).not.toContain(word);
            expect(BLOCKED).not.toContain(word);
        }
    });

    it('waits for its moment, is told, then open for its window', () => {
        const dodge = make({ left: 5 });
        dodge.send({ type: 'tick', wall: 1, left: 9 });
        expect(dodge.machine.state).toBe('waiting');
        expect(dodge.live).toBe(false);
        dodge.send({ type: 'tick', wall: 0.1, left: 4 });
        expect(dodge.machine.state).toBe('telling');
        expect(dodge.live).toBe(true);
        expect(dodge.left).toBeCloseTo(3.5);
        expect(dodge.window).toBeUndefined();
        dodge.send({ type: 'tick', wall: 1.5 });
        expect(dodge.machine.state).toBe('open');
        expect(dodge.window).toEqual({ left: 2, seconds: 2 });
    });

    it('is cleared by its word, told or open', () => {
        for (const told of [0, 1.6]) {
            const dodge = make();
            dodge.send({ type: 'tick', wall: 0 });
            dodge.send({ type: 'tick', wall: told });
            dodge.send({ type: 'typed', word: 'duck' });
            expect(dodge.machine.state).toBe('cleared');
        }
    });

    it('hits you on a wrong word, or when its window runs out', () => {
        const wrong = make();
        wrong.send({ type: 'tick', wall: 0 });
        wrong.send({ type: 'typed', word: 'jump' });
        expect(wrong.machine.state).toBe('hit');
        const late = make();
        late.send({ type: 'tick', wall: 0 });
        late.send({ type: 'tick', wall: 1.5 });
        late.send({ type: 'tick', wall: 2 });
        expect(late.machine.state).toBe('hit');
    });

    it('can be shot out of the air, and is gone if you run on before it comes', () => {
        const shot = make();
        shot.send({ type: 'tick', wall: 0 });
        shot.send({ type: 'shot' });
        expect(shot.machine.state).toBe('shot');
        const gone = make({ left: 0 });
        gone.send({ type: 'left' });
        expect(gone.machine.state).toBe('gone');
        // over is over: nothing moves it on
        gone.send({ type: 'tick', wall: 5 });
        expect(gone.machine.state).toBe('gone');
    });
});
