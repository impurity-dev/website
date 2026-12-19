import { describe, expect, it, vi } from 'vitest';
import { ScriptRun, type Scripted } from './script';

const world = () => ({ now: 0, log: vi.fn(), hits: [] as string[] });
type World = ReturnType<typeof world>;

const scenario: Scripted<World> = {
    id: 's',
    title: 'S',
    summary: '',
    steps: [
        { at: 0, note: 'first', run: (w) => w.hits.push('first') },
        { at: 1000, note: 'second', run: (w) => w.hits.push('second') },
        { at: 5000, note: 'last' }
    ]
};

describe('ScriptRun', () => {
    it('logs its start and plays the steps due at once', () => {
        const w = world();
        const run = new ScriptRun({ scenario, world: w });

        expect(w.log).toHaveBeenCalledWith('fault', 'scenario: S');
        expect(w.hits).toEqual(['first']);
        expect(run.note).toBe('first');
        expect(run.done).toBe(false);
    });

    it('plays each step once, as time reaches it, measured from when it began', () => {
        const w = { ...world(), now: 10_000 };
        const run = new ScriptRun({ scenario, world: w });
        w.now = 10_999;
        run.tick();
        expect(w.hits).toEqual(['first']);
        w.now = 11_000;
        run.tick();
        run.tick();
        expect(w.hits).toEqual(['first', 'second']);
    });

    it('is done after its last step, and a step with nothing to run still leaves its note', () => {
        const w = world();
        const run = new ScriptRun({ scenario, world: w });
        w.now = 99_999;
        run.tick();

        expect(run.done).toBe(true);
        expect(run.note).toBe('last');
    });
});
