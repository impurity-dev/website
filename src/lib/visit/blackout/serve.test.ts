import { describe, expect, it, vi } from 'vitest';
import { CommandBus } from '#lib/core/messaging/command-bus';
import type { Blackout } from './blackout-game';
import type { FightCommands, FightReplies } from './messages';
import { serveFight } from './serve';

const setup = () => {
    const fight = { proceed: vi.fn(), choose: vi.fn(() => true), ask: vi.fn() };
    const commands = new CommandBus<FightCommands, FightReplies>();
    const stop = serveFight(commands, fight as unknown as Blackout);
    return { fight, commands, stop };
};

describe('serveFight', () => {
    it('passes proceed and ask on to the fight', () => {
        const { fight, commands } = setup();
        commands.dispatch('fight.proceed', {});
        commands.dispatch('fight.ask', {});

        expect([fight.proceed.mock.calls.length, fight.ask.mock.calls.length]).toEqual([1, 1]);
    });

    it('answers a choice with whether it was taken', () => {
        const { fight, commands } = setup();

        expect(commands.ask('fight.choose', { id: 'scale' })).toEqual({ chosen: true });
        expect(fight.choose).toHaveBeenCalledWith('scale');
        fight.choose.mockReturnValue(false);
        expect(commands.ask('fight.choose', { id: 'no' })).toEqual({ chosen: false });
    });

    it('stops answering once let go', () => {
        const { commands, stop } = setup();
        stop();

        expect(commands.dispatch('fight.proceed', {})).toBe(false);
    });
});
