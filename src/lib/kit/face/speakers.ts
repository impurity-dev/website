import type { Speaker } from '#lib/content/speakers';

/** How a voice sounds: the pitch of its typing blips (1 is middle), and how often it blips. */
export type Voice = { pitch: number; every: number };

/** One entry per kind of speaker. */
const VOICES: Record<Speaker, Voice> = {
    vesper: { pitch: 1.35, every: 2 },
    orin: { pitch: 0.85, every: 2 },
    butler: { pitch: 1.1, every: 3 },
    overrun: { pitch: 0.5, every: 1 },
    // low and slow: every syllable lands
    watcher: { pitch: 0.32, every: 1 },
    attendant: { pitch: 1.55, every: 3 },
    // a station voice: level, a little low, every third syllable
    conductor: { pitch: 0.95, every: 3 }
};

export const voiceOf = (who: Speaker): Voice => VOICES[who];
