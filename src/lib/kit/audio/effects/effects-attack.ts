/** Sounds of the attack family: a strike, a swoop, a grab, a glove firing. */
import type { EffectFn } from './effects';

export const ATTACK_EFFECTS = {
    warn: (p, at) => {
        // two quick pings, the second higher: look
        for (const [i, hz] of [880, 1175].entries()) {
            p.tone({ at: at + i * 0.14, type: 'square', from: hz, to: hz, length: 0.1, level: 0.09 });
            p.tone({ at: at + i * 0.14, type: 'sine', from: hz * 2, to: hz * 2, length: 0.1, level: 0.05 });
        }
    },
    alarm: (p, at) => {
        // a siren, down and up twice, over a low pulse
        for (let i = 0; i < 4; i++) p.tone({ at: at + i * 0.2, type: 'sawtooth', from: i % 2 ? 620 : 980, to: i % 2 ? 980 : 620, length: 0.2, level: 0.1 });
        p.tone({ at, type: 'square', from: 110, to: 90, length: 0.8, level: 0.08 });
        p.burst({ at, band: 'bandpass', from: 1800, length: 0.8, q: 2, level: 0.06 });
    },
    zap: (p, at) => {
        // the bolt: a bright falling whine and a dry crackle
        p.tone({ at, type: 'square', from: 2400, to: 320, length: 0.2, level: 0.12 });
        p.burst({ at, band: 'highpass', from: 5000, length: 0.12, level: 0.22 });
    },
    charge: (p, at) => {
        // the power coming in: a whine climbing, a rushing of air thickening under it
        p.tone({ at, type: 'sawtooth', from: 90, to: 1500, length: 1.2, attack: 0.9, level: 0.1 });
        p.tone({ at, type: 'sine', from: 180, to: 3000, length: 1.2, attack: 0.9, level: 0.08 });
        p.burst({ at, band: 'bandpass', from: 400, to: 4200, q: 2, length: 1.2, level: 0.14 });
    },
    charged: (p, at) => {
        // full: two bright notes, the second higher, over a held hum
        p.tone({ at, type: 'sine', from: 1320, to: 1320, length: 0.16, level: 0.2 });
        p.tone({ at: at + 0.12, type: 'sine', from: 1980, to: 1980, length: 0.3, level: 0.2 });
        p.tone({ at, type: 'sawtooth', from: 220, to: 220, length: 0.5, level: 0.06 });
    },
    punch: (p, at) => {
        p.tone({ at, type: 'sine', from: 150, to: 48, length: 0.25, level: 0.45 });
        p.burst({ at, band: 'lowpass', from: 1800, length: 0.08, level: 0.4 });
    },
    swoop: (p, at) => {
        // something small and fast coming down on you
        p.tone({
            at,
            type: 'sawtooth',
            from: 760,
            to: 150,
            length: 1.1,
            attack: 0.7,
            level: 0.16
        });
        p.burst({
            at,
            band: 'bandpass',
            from: 2600,
            to: 500,
            q: 3,
            length: 1.2,
            level: 0.25
        });
    },
    grab: (p, at) => {
        // the jaws shut, and up it comes
        p.burst({ at, band: 'bandpass', from: 2200, q: 3, length: 0.06, level: 0.25 });
        p.tone({
            at: at + 0.1,
            type: 'square',
            from: 180,
            to: 460,
            length: 0.6,
            level: 0.04
        });
    },
    intercept: (p, at) => {
        for (const detune of [1, 1.059]) {
            p.tone({
                at,
                type: 'sawtooth',
                from: 240 * detune,
                to: 940 * detune,
                length: 1.1,
                attack: 0.5,
                level: 0.12,
                wet: 0.6
            });
        }
        p.tone({ at, from: 90, to: 30, length: 0.9, level: 0.6 });
    },
    seen: (p, at) => {
        p.tone({
            at,
            type: 'square',
            from: 180,
            to: 40,
            length: 0.8,
            level: 0.35,
            wet: 0.5
        });
        p.burst({
            at,
            band: 'bandpass',
            from: 3200,
            to: 400,
            q: 2,
            length: 0.55,
            level: 0.5
        });
    }
} satisfies Record<string, EffectFn>;
