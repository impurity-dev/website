import type { WatcherSnapshot } from '#lib/kit/watcher';
import { huntLevel } from '#lib/kit/watcher';

/** How the soundtrack should feel right now. */
export type SoundMood = {
    /** 0 (alone) to 1 (caught). */
    tension: number;
    /** Heartbeats a minute; 0 for none (a flat line). */
    heart: number;
    /** How loud the heart and the drones' motors are, 0..1. */
    closeness: number;
};

export const soundMood = (snapshot: WatcherSnapshot | undefined): SoundMood => {
    if (snapshot?.traced) return { tension: 1, heart: 0, closeness: 1 };
    const tension = huntLevel(snapshot);
    const weak = !!snapshot && !snapshot.ghost && snapshot.integrity <= 34;
    return {
        tension,
        heart: tension >= 0.2 || weak ? Math.round(52 + tension * 76 + (weak ? 12 : 0)) : 0,
        closeness: Math.max(tension, weak ? 0.3 : 0)
    };
};
