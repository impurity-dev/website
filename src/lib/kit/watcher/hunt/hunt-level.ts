import type { WatcherSnapshot } from '#lib/kit/watcher/watcher';

/** How hard they are hunting, 0 (patrol) to 1 (closing on you). */
export const huntLevel = (snapshot: WatcherSnapshot | undefined) => {
    if (!snapshot || snapshot.ghost) return 0;
    if (snapshot.encounter || snapshot.traced || snapshot.phase === 'locked') return 1;
    return { dormant: 0, stirring: 0.2, searching: 0.5, withdrawing: 0.2 }[snapshot.phase];
};
