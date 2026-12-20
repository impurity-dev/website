/** Big sounds of the explosion family (`family.ts`): each plays its family first, then what is its own. */
import { pitch } from '#lib/kit/audio/beds/score';
import type { EffectFn } from './effects';

export const EXPLOSION_EFFECTS = {
    blast: () => {
        // the family alone: nothing of its own
    },
    crack: (p, at) => {
        p.burst({ at, band: 'highpass', from: 3000, length: 0.07, level: 0.9 });
        p.tone({
            at: at + 0.02,
            type: 'square',
            from: 140,
            to: 50,
            length: 0.35,
            level: 0.25
        });
        p.burst({
            at: at + 0.12,
            band: 'bandpass',
            from: 900,
            to: 250,
            q: 1.2,
            length: 0.9,
            level: 0.35,
            wet: 0.6
        });
    },
    flood: (p, at) => {
        p.burst({
            at,
            band: 'lowpass',
            from: 180,
            to: 900,
            q: 0.7,
            length: 4.2,
            attack: 2.2,
            level: 0.5,
            wet: 0.7
        });
        p.tone({
            at,
            type: 'sawtooth',
            from: 41,
            to: 36,
            length: 4.4,
            attack: 2,
            level: 0.22,
            wet: 0.6
        });
    },
    confetti: (p, at) => {
        // two cannons popping, a rising brass fanfare, and paper falling as a hiss
        for (const side of [0, 0.035])
            p.burst({
                at: at + side,
                band: 'lowpass',
                from: 900,
                length: 0.09,
                level: 0.3
            });
        [67, 72, 76, 79, 84].forEach((note, i) =>
            p.tone({
                at: at + 0.08 + i * 0.06,
                type: 'sawtooth',
                from: pitch(note),
                length: i === 4 ? 0.5 : 0.12,
                level: 0.07,
                wet: 0.3
            })
        );
        for (let i = 0; i < 14; i++)
            p.burst({
                at: at + 0.15 + p.random() * 1.2,
                band: 'highpass',
                from: 5200,
                length: 0.04,
                level: 0.05
            });
    },
    husk: (p, at) => {
        // something hollow breaking: crackling, then shards
        p.burst({
            at,
            band: 'bandpass',
            from: 1100,
            to: 220,
            q: 1.4,
            length: 0.45,
            level: 0.3,
            wet: 0.4
        });
        for (const after of [0.08, 0.14, 0.23])
            p.burst({
                at: at + after,
                band: 'highpass',
                from: 3500,
                length: 0.03,
                level: 0.16
            });
    },
    hit: (p, at) => {
        p.tone({ at, type: 'sine', from: 95, to: 32, length: 0.6, level: 0.5 });
        p.burst({
            at,
            band: 'lowpass',
            from: 900,
            to: 120,
            length: 0.5,
            level: 0.35,
            wet: 0.4
        });
    }
} satisfies Record<string, EffectFn>;
