import { describe, expect, it, vi } from 'vitest';
import { createExplorer } from './explorer';
import type { PlaceDef } from './explore-place';

type Spot = 'hall' | 'desk';

const PLACE: PlaceDef<Spot, { keys: number }> = {
    id: 'hall',
    root: '/mnt/hall',
    spots: ['hall', 'desk'],
    start: 'hall',
    views: { hall: 'a hall.', desk: 'a desk.' },
    things: [{ id: 'note.txt', spot: 'desk', look: 'a note.', text: ['hi'] }],
    quit: { words: ['exit'], line: 'out.' },
    help: ['help'],
    initial: { keys: 0 }
};

const make = () => {
    const report = vi.fn();
    const explorer = createExplorer({ def: PLACE, report });
    explorer.start();
    return { explorer, report };
};

describe('Explorer', () => {
    it('stands at the start, and walks where a line says, telling its owner', () => {
        const { explorer, report } = make();

        expect(explorer.spot).toBe('hall');
        expect(explorer.offer({ type: 'input', line: 'cd desk' })).toBe(true);
        expect(explorer.spot).toBe('desk');
        expect(report).toHaveBeenCalledOnce();
    });

    it('leaves a line it has no use for to the beat, and anything that is not typing', () => {
        const { explorer, report } = make();

        expect(explorer.offer({ type: 'input', line: 'theme nord' })).toBe(false);
        expect(explorer.offer({ type: 'tick' })).toBe(false);
        expect(report).not.toHaveBeenCalled();
    });

    it('takes nothing while it is not exploring, and begins again from the start', () => {
        const { explorer } = make();
        explorer.offer({ type: 'input', line: 'cd desk' });
        explorer.stop();

        expect(explorer.offer({ type: 'input', line: 'ls' })).toBe(false);
        explorer.start();
        expect(explorer.spot).toBe('hall');
        expect(explorer.done.visited).toEqual([]);
    });

    it('offers its own words and the way out, once each', () => {
        const words = make().explorer.words();

        expect(words).toEqual(expect.arrayContaining(['ls', 'cd', 'exit']));
        expect(new Set(words).size).toBe(words.length);
    });

    it('lets the place state be changed from outside, and reset on a fresh start', () => {
        const { explorer } = make();
        explorer.adjust((s) => ({ keys: s.keys + 2 }));

        expect(explorer.state.keys).toBe(2);
        explorer.stop();
        explorer.start();
        expect(explorer.state.keys).toBe(0);
    });

    it('puts the visitor at a spot without a walk (the admin map)', () => {
        const { explorer } = make();
        explorer.put('desk');

        expect(explorer.spot).toBe('desk');
    });
});
