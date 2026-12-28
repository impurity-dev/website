/** Moving through the world and what lives in it: steps, travel, the dive, the Watcher, the storm. */
import { DIVE_RUSH } from '#lib/kit/audio/synth/primitives';
import { pitch } from '#lib/kit/audio/beds/score';
import type { EffectFn } from './effects';

export const WORLD_EFFECTS = {
    travel: (p, at) => {
        p.burst({
            at,
            band: 'bandpass',
            from: 180,
            to: 4200,
            q: 3,
            length: 1.1,
            attack: 0.6,
            level: 0.45,
            wet: 0.5
        });
        p.tone({ at, from: 70, to: 36, length: 1.2, level: 0.4, attack: 0.3 });
    },
    arrive: (p, at) => {
        p.tone({ at, from: 110, to: 34, length: 1.4, level: 0.5, wet: 0.5 });
        p.burst({
            at,
            band: 'lowpass',
            from: 900,
            to: 80,
            length: 0.9,
            level: 0.25,
            wet: 0.7
        });
    },
    step: (p, at) => {
        // a foot on a deck: a dull tick and a little weight
        p.burst({
            at,
            band: 'bandpass',
            from: 650 + p.random() * 350,
            q: 4,
            length: 0.05,
            level: 0.11
        });
        p.tone({ at, from: 100, to: 58, length: 0.07, level: 0.07 });
    },
    reach: (p, at) => {
        p.tone({
            at,
            from: 220,
            to: 440,
            length: 0.45,
            level: 0.18,
            attack: 0.18,
            wet: 0.8
        });
    },
    stirring: (p, at) => {
        p.tone({
            at,
            type: 'sawtooth',
            from: 52,
            to: 49,
            length: 2.8,
            attack: 1.4,
            level: 0.55,
            wet: 0.9
        });
        p.stray({ kind: 'whisper', pan: p.random() * 1.2 - 0.6 }, at + 0.4);
    },
    evaded: (p, at) => {
        [69, 76, 81].forEach((n, i) =>
            p.tone({
                at: at + i * 0.09,
                from: pitch(n),
                length: 0.6,
                level: 0.12,
                wet: 0.8
            })
        );
    },
    dive: (p, at) => {
        // the rush: noise sweeping up through a narrowing band, and a tone climbing under it
        p.burst({
            at,
            band: 'bandpass',
            from: 220,
            to: 6500,
            q: 2.5,
            length: DIVE_RUSH,
            attack: 0.6,
            level: 0.5
        });
        p.tone({
            at,
            type: 'sawtooth',
            from: 55,
            to: 880,
            length: DIVE_RUSH,
            attack: 0.8,
            level: 0.09,
            wet: 0.4
        });
        p.tone({
            at: at + 0.4,
            type: 'sine',
            from: 110,
            to: 1760,
            length: DIVE_RUSH - 0.4,
            attack: 0.6,
            level: 0.07,
            wet: 0.5
        });
        // the light: a soft, wide bloom
        for (const hz of [440, 659, 880, 1319])
            p.tone({
                at: at + DIVE_RUSH,
                type: 'triangle',
                from: hz,
                length: 2.2,
                attack: 0.08,
                level: 0.06,
                wet: 0.7
            });
        p.burst({
            at: at + DIVE_RUSH,
            band: 'highpass',
            from: 3000,
            to: 9000,
            length: 1.4,
            attack: 0.02,
            level: 0.2,
            wet: 0.6
        });
    },
    hum: (p, at) => {
        p.tone({
            at,
            type: 'sawtooth',
            from: 98,
            length: 1.6,
            attack: 0.4,
            level: 0.035
        });
        p.tone({ at, type: 'sine', from: 196, length: 1.6, attack: 0.4, level: 0.03 });
    },
    noticed: (p, at) => {
        [2637, 3136, 3951].forEach((hz, i) =>
            p.tone({
                at: at + i * 0.04,
                type: 'sine',
                from: hz,
                length: 0.9,
                level: 0.025,
                wet: 0.6
            })
        );
    },
    drag: (p, at) => {
        p.tone({
            at,
            type: 'sine',
            from: 330,
            to: 55,
            length: 1.3,
            level: 0.3,
            wet: 0.7
        });
        p.burst({
            at,
            band: 'lowpass',
            from: 2600,
            to: 180,
            q: 1.2,
            length: 1.1,
            level: 0.22,
            wet: 0.6
        });
    },
    knit: (p, at) => {
        for (let i = 0; i < 12; i++)
            p.tone({
                at: at + i * 0.06,
                type: 'triangle',
                from: 660 * 2 ** (i / 12),
                length: 0.12,
                level: 0.05,
                wet: 0.5
            });
    },
    portal: (p, at) => {
        for (const hz of [110, 165, 220.6])
            p.tone({
                at,
                type: 'sine',
                from: hz * 0.9,
                to: hz,
                length: 3.4,
                attack: 1.4,
                level: 0.07,
                wet: 0.8
            });
    },
    heart: (p, at) => {
        // lub, then a softer dub a beat behind it
        p.tone({ at, type: 'sine', from: 62, to: 44, length: 0.16, level: 0.32 });
        p.burst({ at, band: 'lowpass', from: 160, length: 0.06, level: 0.12 });
        p.tone({
            at: at + 0.2,
            type: 'sine',
            from: 56,
            to: 40,
            length: 0.14,
            level: 0.22
        });
    },
    thunder: (p, at) => {
        p.burst({
            at,
            band: 'bandpass',
            from: 700,
            to: 150,
            q: 0.7,
            length: 0.5,
            level: 0.3
        });
        // the roll: swells that come and go, each lower and weaker
        [
            [0.1, 190, 0.55],
            [0.8, 130, 0.4],
            [1.7, 95, 0.25]
        ].forEach(([after, from, level]) =>
            p.burst({
                at: at + after,
                band: 'lowpass',
                from,
                to: 45,
                length: 2,
                attack: 0.25,
                level,
                wet: 0.7
            })
        );
        p.tone({
            at: at + 0.15,
            type: 'sine',
            from: 48,
            to: 30,
            length: 2.4,
            level: 0.2
        });
    },
    dread: (p, at) => {
        // two low notes a half-step apart, beating against each other, and a shriek over them
        p.tone({ at, type: 'sawtooth', from: 55, to: 41, length: 2.6, attack: 0.05, level: 0.32, wet: 0.8 });
        p.tone({ at, type: 'sawtooth', from: 58.3, to: 43.4, length: 2.6, attack: 0.05, level: 0.28, wet: 0.8 });
        p.tone({ at: at + 0.02, type: 'square', from: 1480, to: 1396, length: 0.9, attack: 0.01, level: 0.07, wet: 0.6 });
        p.tone({ at: at + 0.02, type: 'square', from: 2093, to: 1976, length: 0.7, attack: 0.01, level: 0.05, wet: 0.6 });
        p.burst({ at, band: 'bandpass', from: 300, to: 2400, q: 2, length: 1.2, attack: 0.4, level: 0.2, wet: 0.8 });
    },
    thump: (p, at) => {
        p.tone({ at, type: 'sine', from: 92, to: 36, length: 0.38, attack: 0.004, level: 0.75 });
        p.burst({ at, band: 'lowpass', from: 420, to: 60, length: 0.2, attack: 0.002, level: 0.3 });
    },
    clatter: (p, at) => {
        for (const [after, from] of [
            [0, 2600],
            [0.06, 3400],
            [0.11, 2100],
            [0.19, 3900],
            [0.26, 2800],
            [0.4, 3100]
        ] as const)
            p.burst({ at: at + after, band: 'bandpass', from, q: 9, length: 0.06, level: 0.24 - after * 0.2, wet: 0.5 });
        p.tone({ at, type: 'triangle', from: 220, to: 160, length: 0.3, level: 0.2, wet: 0.4 });
    },
    lurk: (p, at) => {
        p.burst({
            at,
            band: 'bandpass',
            from: 220,
            to: 520,
            q: 3,
            length: 1.5,
            attack: 0.9,
            level: 0.22,
            wet: 0.8
        });
        p.tone({
            at,
            type: 'sine',
            from: 54,
            to: 38,
            length: 2.2,
            attack: 0.7,
            level: 0.2
        });
        // the clicks, slowing as they go
        for (const after of [1.45, 1.53, 1.62, 1.74, 1.9, 2.12])
            p.burst({
                at: at + after,
                band: 'bandpass',
                from: 1500 - after * 400,
                q: 6,
                length: 0.035,
                level: 0.3,
                wet: 0.7
            });
    },
    // the mouth that follows you: a deep wet growl that swells, then the snap of its teeth, a gnash and a hiss of breath
    roar: (p, at) => {
        p.tone({ at, type: 'sawtooth', from: 62, to: 38, length: 1.6, attack: 0.5, level: 0.16, wet: 0.5 });
        p.tone({ at, type: 'sine', from: 46, to: 30, length: 1.8, attack: 0.4, level: 0.24 });
        p.burst({ at, band: 'bandpass', from: 160, to: 380, q: 2.5, length: 1.4, attack: 0.7, level: 0.2, wet: 0.7 });
        // the teeth shutting, one ring after the next
        for (const after of [1.05, 1.28, 1.5]) p.burst({ at: at + after, band: 'bandpass', from: 2400 - after * 500, q: 7, length: 0.05, level: 0.3, wet: 0.5 });
    }
} satisfies Record<string, EffectFn>;
