import type { WatcherSnapshot } from '#lib/kit/watcher/watcher';

/** How the eye should look right now; the renderer eases toward these. */
export type EyeMood = {
    /** 0 = not here, 1 = fully formed. */
    assemble: number;
    /** 0 = closed, 1 = wide open. */
    lid: number;
    /** 0 = searching about, 1 = fixed on the viewer. */
    stare: number;
    /** Strength of the search beam, 0..1. */
    beam: number;
};

export const AT_REST: EyeMood = { assemble: 0, lid: 0, stare: 0, beam: 0 };

export const eyeMood = (snapshot: WatcherSnapshot | undefined): EyeMood => {
    if (!snapshot) return AT_REST;
    const { phase, encounter, traced } = snapshot;
    if (encounter) {
        // it widens as your time runs out
        const urgency = 1 - encounter.remaining / encounter.limit;
        return { assemble: 1, lid: 0.4 + 0.6 * urgency, stare: 0.35 + 0.65 * urgency, beam: 0.3 };
    }
    if (traced) return { assemble: 1, lid: 1, stare: 1, beam: 1 };
    switch (phase) {
        case 'stirring':
            return { assemble: 1, lid: 0.2, stare: 0, beam: 0 };
        case 'searching':
            return { assemble: 1, lid: 0.85, stare: 0, beam: 1 };
        case 'locked':
            return { assemble: 1, lid: 1, stare: 1, beam: 0.8 };
        case 'withdrawing':
            return { assemble: 0, lid: 0.05, stare: 0, beam: 0 };
        default:
            return AT_REST;
    }
};

/** Seconds for each property to close most of the gap to its target. */
const LAG: EyeMood = { assemble: 0.55, lid: 0.22, stare: 0.18, beam: 0.35 };

export const easeMood = (from: EyeMood, to: EyeMood, dt: number): EyeMood => {
    const step = (key: keyof EyeMood) => from[key] + (to[key] - from[key]) * (1 - Math.exp(-dt / LAG[key]));
    return {
        assemble: step('assemble'),
        lid: step('lid'),
        stare: step('stare'),
        beam: step('beam')
    };
};
