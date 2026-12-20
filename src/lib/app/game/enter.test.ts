import { describe, expect, it, vi } from 'vitest';

const game = { load: vi.fn(), choose: vi.fn() };
vi.mock('#lib/app/index', () => ({ visitOf: vi.fn(() => ({ game })) }));

describe('enterTerminal', () => {
    it('fetches the game’s code only when asked, then loads what it needs and chooses the terminal', async () => {
        const { enterTerminal } = await import('./enter');
        const { visitOf } = await import('#lib/app/index');
        expect(visitOf).not.toHaveBeenCalled();
        await enterTerminal({} as never, {} as never);

        expect(visitOf).toHaveBeenCalledOnce();
        expect(game.load).toHaveBeenCalledOnce();
        expect(game.choose).toHaveBeenCalledOnce();
        expect(game.load.mock.invocationCallOrder[0]).toBeLessThan(game.choose.mock.invocationCallOrder[0]);
    });
});
