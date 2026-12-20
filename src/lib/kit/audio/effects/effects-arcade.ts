/** The arcade: coins, the claw, the bell, tickets, the cabinets. */
import { pitch } from '#lib/kit/audio/beds/score';
import type { EffectFn } from './effects';

export const ARCADE_EFFECTS = {
    coin: (p, at) => {
        // three or four tokens, each a bright clink and a ring, tumbling into the tray
        for (let i = 0; i < 4; i++) {
            const t = at + 0.05 + i * (0.07 + p.random() * 0.05);
            const hz = 2900 + p.random() * 900;
            p.tone({ at: t, type: 'triangle', from: hz, length: 0.18, level: 0.09 });
            p.tone({ at: t, type: 'sine', from: hz * 1.51, length: 0.12, level: 0.05 });
        }
        p.burst({ at, band: 'bandpass', from: 900, q: 2, length: 0.12, level: 0.12 });
    },
    claw: (p, at) => {
        // a motor whining across, then the cable letting out
        p.tone({
            at,
            type: 'sawtooth',
            from: 140,
            to: 175,
            length: 1.1,
            level: 0.08,
            attack: 0.1
        });
        p.burst({
            at,
            band: 'bandpass',
            from: 1300,
            q: 8,
            length: 1.1,
            attack: 0.1,
            level: 0.09
        });
        p.tone({
            at: at + 1.15,
            type: 'square',
            from: 420,
            to: 180,
            length: 0.5,
            level: 0.04
        });
    },
    bell: (p, at) => {
        // a counter bell: two inharmonic partials ringing on
        for (const [hz, level] of [
            [2093, 0.14],
            [5230, 0.05],
            [3140, 0.04]
        ])
            p.tone({ at, type: 'sine', from: hz, length: 1.6, level, wet: 0.3 });
    },
    ticket: (p, at) => {
        // a dot-matrix chatter, then the tear
        for (let i = 0; i < 9; i++)
            p.burst({
                at: at + i * 0.045,
                band: 'bandpass',
                from: 3200 + p.random() * 800,
                q: 5,
                length: 0.03,
                level: 0.12
            });
        p.burst({
            at: at + 0.45,
            band: 'highpass',
            from: 2500,
            length: 0.12,
            level: 0.14
        });
    },
    cleared: (p, at) => {
        // up a bright major arpeggio, as a cabinet does for a new high score
        [72, 76, 79, 84].forEach((note, i) =>
            p.tone({
                at: at + i * 0.075,
                type: 'square',
                from: pitch(note),
                length: 0.16,
                level: 0.09,
                wet: 0.2
            })
        );
    },
    needle: (p, at) => {
        // the arm comes down: a thump, and the crackle of the groove
        p.tone({ at, from: 90, to: 50, length: 0.12, level: 0.18 });
        for (let i = 0; i < 6; i++)
            p.burst({
                at: at + 0.05 + p.random() * 0.6,
                band: 'highpass',
                from: 3000,
                length: 0.01,
                level: 0.07
            });
    },
    cabinet: (p, at) => {
        // a coin-up run, as the cabinet starts a game
        [60, 67, 72, 76, 79, 84, 88].forEach((note, i) =>
            p.tone({
                at: at + i * 0.045,
                type: 'square',
                from: pitch(note),
                length: 0.06,
                level: 0.07
            })
        );
    }
} satisfies Record<string, EffectFn>;
