/**
 * Who speaks in the world, by id. `butler`: WINSLOW, the recruiter's AI butler; `overrun`: WINSLOW
 * once the eye has turned and has hold of him; `conductor`: the train's, over its speaker, on the
 * way in. The tables keyed by it (voices, portraits, names) are `Record<Speaker, …>`.
 */
export const SPEAKER_IDS = ['vesper', 'orin', 'watcher', 'butler', 'overrun', 'attendant', 'conductor'] as const;

export type Speaker = (typeof SPEAKER_IDS)[number];
