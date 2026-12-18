import type { Handles } from '#lib/core/messaging/channels';
import type { WatcherCommands, WatcherReplies } from './messages';
import type { Watcher } from './watcher';

/** Takes on everything others may ask of the Watcher. Returns how to let go. */
export const serveWatcher = (commands: Handles<WatcherCommands, WatcherReplies>, watcher: Watcher) => {
    const off = [
        commands.handle('watcher.travel', () => ({ intercepted: watcher.travel() })),
        commands.handle('watcher.arrive', () => watcher.arrive()),
        commands.handle('watcher.ambush', (ambush) => ({ started: watcher.ambush(ambush) })),
        commands.handle('watcher.answer', ({ text }) => ({ verdict: watcher.answer(text) })),
        commands.handle('watcher.ghost', ({ on }) => watcher.setGhost(on)),
        commands.handle('watcher.provoke', () => watcher.provoke()),
        commands.handle('watcher.dismiss', () => watcher.dismiss()),
        commands.handle('watcher.script', ({ phase }) => watcher.script(phase)),
        commands.handle('watcher.scare', ({ damage, floor }) => watcher.scare(damage, floor)),
        commands.handle('watcher.restore', () => watcher.restore())
    ];
    return () => off.forEach((release) => release());
};
