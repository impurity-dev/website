import { describe, expect, it, vi } from 'vitest';
import { Puzzle } from './puzzle';

const world = { a: false, b: false };
const make = () => {
    const state = { ...world };
    const puzzle = new Puzzle({
        spec: {
            id: 'p',
            title: 'P',
            steps: [
                { id: 'one', done: () => state.a, say: 'do a', hints: ['vague', 'plain'] },
                { id: 'two', done: () => state.b, say: 'do b', hints: ['only'] }
            ]
        },
        world: state
    });
    puzzle.start();
    return { puzzle, state };
};

describe('Puzzle', () => {
    it('rests at the first step the world has not reached', () => {
        const { puzzle, state } = make();

        expect(puzzle.step).toBe('one');
        expect(puzzle.say()).toBe('do a');
        state.a = true;
        puzzle.check();
        expect(puzzle.step).toBe('two');
    });

    it('follows the world back when a step is undone', () => {
        const { puzzle, state } = make();
        state.a = true;
        puzzle.check();
        state.a = false;
        puzzle.check();

        expect(puzzle.step).toBe('one');
    });

    it('is solved by reaching the last step however the earlier ones went, and for good', () => {
        const { puzzle, state } = make();
        state.b = true;
        puzzle.check();
        expect(puzzle.solved).toBe(true);
        state.b = false;
        puzzle.check();

        expect(puzzle.solved).toBe(true);
    });

    it('can be left solved by a skip', () => {
        const { puzzle } = make();
        puzzle.solve();

        expect(puzzle.solved).toBe(true);
        expect(puzzle.hint()).toContain('nothing is wrong');
    });

    it('climbs its hint ladder a rung at a time and stays on the last', () => {
        const { puzzle } = make();

        expect([puzzle.hint(), puzzle.hint(), puzzle.hint()]).toEqual(['vague', 'plain', 'plain']);
    });

    it('tells its listeners each step it moves to, until they stop', () => {
        const { puzzle, state } = make();
        const heard = vi.fn();
        const off = puzzle.onStep(heard);
        state.a = true;
        puzzle.check();
        off();
        state.b = true;
        puzzle.check();

        expect(heard.mock.calls).toEqual([['two']]);
    });
});
