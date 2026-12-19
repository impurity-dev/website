import { describe, expect, it, vi } from 'vitest';
import { CommandBus } from '#lib/core/messaging/command-bus';
import type { MapCommands } from './messages';
import { serveMap } from './serve';
import type { MapView } from './view';

describe('serveMap', () => {
    it('opens and closes the map on command, and stops once let go', () => {
        const map = { open: vi.fn(), close: vi.fn() };
        const commands = new CommandBus<MapCommands>();
        const stop = serveMap(commands, map as unknown as MapView);
        commands.dispatch('map.open', {} as never);
        commands.dispatch('map.close', {} as never);
        stop();

        expect([map.open.mock.calls.length, map.close.mock.calls.length]).toEqual([1, 1]);
        expect(commands.dispatch('map.open', {} as never)).toBe(false);
    });
});
