/** Sounds of the glitch family: a signal breaking up. */
import type { EffectFn } from './effects';

export const GLITCH_EFFECTS = {
    glitch: () => {
        // the family alone: nothing of its own
    },
    error: (p, at) => {
        p.tone({ at, type: 'sawtooth', from: 130, to: 92, length: 0.28, level: 0.14 });
        p.tone({ at, type: 'sawtooth', from: 138, to: 97, length: 0.28, level: 0.14 });
    },
    traced: (p, at) => {
        // the flat line, over something enormous
        p.tone({ at, from: 988, length: 3.2, attack: 0.02, level: 0.11 });
        p.tone({
            at,
            type: 'sawtooth',
            from: 46,
            to: 28,
            length: 3.4,
            level: 0.6,
            wet: 0.8
        });
        p.burst({
            at,
            band: 'lowpass',
            from: 2000,
            to: 60,
            length: 2.2,
            level: 0.4,
            wet: 0.8
        });
    }
} satisfies Record<string, EffectFn>;
