import type { Announces, Handles } from '#lib/core/messaging/channels';
import type { HubCommands, HubEvents, HubReplies } from './messages';
import type { Hub } from './hub';

export const serveHub = (bus: Handles<HubCommands, HubReplies>, events: Announces<HubEvents>, hub: Hub) => {
    const off = [
        bus.handle('hub.exec', ({ name, args }) => {
            const told = hub.exec(name, args);
            events.emit('hub.worked', {});
            return { lines: told.lines, error: told.error, said: told.said ?? [] };
        }),
        bus.handle('hub.hint', () => ({ lines: hub.hint() })),
        bus.handle('hub.skip', () => ({ lines: hub.skip() })),
        hub.onSaid((lines) => events.emit('hub.said', { lines })),
        hub.onSolved((toward) => events.emit('hub.solved', { toward }))
    ];
    return () => off.forEach((release) => release());
};
