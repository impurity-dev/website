/** The terminal, the comms and the identity scanner: small, close sounds. */
import { SCAN_PASS } from '#lib/kit/audio/synth/primitives';
import type { EffectFn } from './effects';

export const INTERFACE_EFFECTS = {
    key: (p, at) => {
        p.burst({
            at,
            band: 'bandpass',
            from: 2600 + p.random() * 1800,
            q: 6,
            length: 0.035,
            level: 0.5
        });
    },
    print: (p, at) => {
        // a thin chirp at a random pitch over a dry tick: an old terminal pouring out text
        p.tone({
            at,
            type: 'square',
            from: 1400 + p.random() * 1600,
            length: 0.018,
            level: 0.022
        });
        p.burst({
            at,
            band: 'bandpass',
            from: 5200 + p.random() * 1500,
            q: 3,
            length: 0.012,
            level: 0.16
        });
    },
    enter: (p, at) => {
        p.tone({ at, type: 'square', from: 320, to: 180, length: 0.09, level: 0.18 });
        p.burst({ at, band: 'highpass', from: 3000, length: 0.05, level: 0.09 });
    },
    beep: (p, at) => {
        p.tone({ at, type: 'sine', from: 1320, length: 0.11, level: 0.12 });
    },
    granted: (p, at) => {
        // the success chime: a bright rising major arpeggio, as the scan turns green
        [523.25, 659.25, 783.99, 1046.5].forEach((hz, i) => {
            p.tone({
                at: at + i * 0.09,
                type: 'triangle',
                from: hz,
                length: i === 3 ? 0.7 : 0.25,
                attack: 0.005,
                level: 0.16
            });
            p.tone({
                at: at + i * 0.09,
                type: 'sine',
                from: hz * 2,
                length: 0.4,
                attack: 0.005,
                level: 0.05
            });
        });
        // a door reader letting you in: two hard high beeps from its little speaker,
        for (const after of [0, 0.13]) {
            p.tone({
                at: at + after,
                type: 'square',
                from: 2350,
                length: 0.09,
                attack: 0.002,
                level: 0.07
            });
            p.tone({
                at: at + after,
                from: 2350,
                length: 0.09,
                attack: 0.002,
                level: 0.1
            });
        }
        // then the lock: its bolt thrown back, the buzz of the solenoid holding, and the catch
        p.burst({
            at: at + 0.34,
            band: 'bandpass',
            from: 1500,
            q: 2,
            length: 0.05,
            level: 0.5
        });
        p.tone({ at: at + 0.34, from: 160, to: 60, length: 0.12, level: 0.4 });
        p.tone({
            at: at + 0.38,
            type: 'sawtooth',
            from: 100,
            length: 0.55,
            level: 0.09
        });
        p.burst({
            at: at + 0.95,
            band: 'bandpass',
            from: 900,
            q: 2,
            length: 0.07,
            level: 0.3
        });
    },
    boot: (p, at) => {
        p.burst({ at, band: 'bandpass', from: 700, q: 3, length: 0.05, level: 0.35 });
        p.tone({ at, from: 120, to: 55, length: 0.1, level: 0.3 });
        // the supply hum swelling, and the fan spinning up behind it
        p.tone({
            at: at + 0.08,
            type: 'sawtooth',
            from: 50,
            to: 60,
            length: 1.4,
            attack: 0.9,
            level: 0.06
        });
        p.burst({
            at: at + 0.1,
            band: 'bandpass',
            from: 300,
            to: 1400,
            q: 0.8,
            length: 1.2,
            attack: 0.8,
            level: 0.08
        });
        // the drive seeking: a few quick chirps
        [0.6, 0.72, 0.8, 0.98].forEach((after, i) =>
            p.tone({
                at: at + after,
                type: 'square',
                from: 900 + i * 260,
                length: 0.03,
                level: 0.03
            })
        );
        // ready
        p.tone({ at: at + 1.25, from: 880, length: 0.09, level: 0.1 });
        p.tone({ at: at + 1.36, from: 1320, length: 0.14, level: 0.1 });
    },
    scan: (p, at) => {
        p.laser(at);
        // and the zap of it: quick falling electric chirps with a crackle, all along the pass
        for (let t = 0.04; t < SCAN_PASS - 0.1; t += 0.09 + p.random() * 0.13) {
            const hz = 1800 + p.random() * 2600;
            p.tone({
                at: at + t,
                type: 'sawtooth',
                from: hz,
                to: hz * 0.3,
                length: 0.06,
                attack: 0.002,
                level: 0.045
            });
            p.burst({
                at: at + t,
                band: 'highpass',
                from: 5000,
                length: 0.03,
                level: 0.05
            });
        }
    },
    comm: (p, at) => {
        // a radio keying up
        p.burst({ at, band: 'bandpass', from: 1800, q: 1.5, length: 0.12, level: 0.2 });
        [880, 1320].forEach((hz, i) =>
            p.tone({
                at: at + 0.1 + i * 0.07,
                type: 'square',
                from: hz,
                length: 0.07,
                level: 0.07
            })
        );
    },
    msgIn: (p, at) => {
        // a call buzzing in: two rings of a harsh double tone over a burst of static, then it connects
        [0, 0.13].forEach((t) => {
            p.tone({
                at: at + t,
                type: 'square',
                from: 1480,
                length: 0.09,
                level: 0.05
            });
            p.tone({
                at: at + t,
                type: 'square',
                from: 1318,
                length: 0.09,
                level: 0.05
            });
        });
        p.burst({ at, band: 'bandpass', from: 3000, q: 0.8, length: 0.3, level: 0.12 });
        p.tone({
            at: at + 0.32,
            type: 'square',
            from: 660,
            to: 1320,
            length: 0.08,
            level: 0.05
        });
    },
    msgOut: (p, at) => {
        // hung up: a quick falling click and a swipe of noise
        p.tone({ at, type: 'square', from: 1100, to: 330, length: 0.08, level: 0.05 });
        p.burst({
            at,
            band: 'bandpass',
            from: 5000,
            to: 400,
            q: 1,
            length: 0.3,
            level: 0.14
        });
    },
    blip: (p, at, voice) => {
        const f = 220 * voice * (1 + Math.floor(p.random() * 4) * 0.06);
        p.tone({
            at,
            type: 'square',
            from: f,
            to: f * 0.95,
            length: 0.045,
            level: 0.04
        });
        p.burst({ at, band: 'bandpass', from: f * 6, q: 6, length: 0.035, level: 0.12 });
    },
    shutter: (p, at) => {
        p.burst({ at, band: 'highpass', from: 2400, length: 0.09, level: 0.6 });
        p.burst({
            at: at + 0.11,
            band: 'highpass',
            from: 1800,
            length: 0.07,
            level: 0.4,
            wet: 0.4
        });
    },
    pickup: (p, at) => {
        p.tone({ at, type: 'triangle', from: 880, to: 1320, length: 0.1, level: 0.1 });
    },
    tick: (p, at) => {
        p.tone({ at, type: 'sine', from: 70, to: 52, length: 0.09, level: 0.22 });
        p.burst({ at, band: 'lowpass', from: 400, length: 0.03, level: 0.08 });
    },
    chime: (p, at) => {
        // an original two-note chime, then the doors' hiss
        p.tone({ at, type: 'sine', from: 1046.5, length: 0.9, level: 0.09, wet: 0.6 });
        p.tone({
            at: at + 0.45,
            type: 'sine',
            from: 784,
            length: 1.3,
            level: 0.09,
            wet: 0.6
        });
        p.burst({
            at: at + 0.3,
            band: 'highpass',
            from: 3500,
            length: 0.7,
            attack: 0.05,
            level: 0.12
        });
    }
} satisfies Record<string, EffectFn>;
