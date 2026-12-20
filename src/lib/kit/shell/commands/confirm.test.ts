import { describe, expect, it, vi } from 'vitest';
import { Confirm } from './confirm';
import type { Terminal } from '#lib/kit/shell/session';

const terminal = (): Terminal => ({ print: vi.fn(), error: vi.fn(), input: vi.fn(), clear: vi.fn() });

describe('Confirm', () => {
    it('puts the question with [y/N] and stays open until a line answers it', () => {
        const ask = new Confirm();
        const t = terminal();
        ask.ask(t, 'Leave?', () => {});

        expect(t.print).toHaveBeenCalledWith('Leave? [y/N]');
        expect(ask.open).toBe(true);
    });

    it('goes ahead on y or yes, in any case', () => {
        for (const word of ['y', ' YES ']) {
            const ask = new Confirm();
            const yes = vi.fn();
            ask.ask(terminal(), 'Go?', yes);

            expect(ask.answer(word)).toBe('yes');
            expect(yes).toHaveBeenCalledOnce();
            expect(ask.open).toBe(false);
        }
    });

    it('does not go ahead on n or no, and drops the question on anything else', () => {
        const yes = vi.fn();
        const ask = new Confirm();
        ask.ask(terminal(), 'Go?', yes);
        expect(ask.answer('no')).toBe('no');
        ask.ask(terminal(), 'Go?', yes);
        expect(ask.answer('ls')).toBe('other');

        expect(yes).not.toHaveBeenCalled();
        expect(ask.open).toBe(false);
    });

    it('has nothing to say when no question is open', () => {
        expect(new Confirm().answer('y')).toBeUndefined();
    });
});
