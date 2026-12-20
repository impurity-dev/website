/**
 * The big sounds come in families, so the same kind of thing always sounds the same kind of way:
 * an explosion has one low thump and one roll, an attack one rising crack, a glitch one stutter
 * of bit-crushed ticks. A use only says how big (`size`, 0 to 1) and how much its pitch drifts
 * (`drift`, 0 to 1, from the seeded random); the signature (its fundamentals) never moves by
 * more than `DRIFT`. Pure: parts in, `Synth` plays them.
 */
import type { Effect } from '#lib/kit/audio/synth/synth';

export type Family = 'explosion' | 'attack' | 'glitch';

/** The most a family's pitch drifts from one use to the next: 3 per cent either way. */
export const DRIFT = 0.03;

export type Part =
    | {
          kind: 'tone';
          after: number;
          type: OscillatorType;
          from: number;
          to?: number;
          length: number;
          level: number;
          wet?: number;
      }
    | {
          kind: 'burst';
          after: number;
          band: BiquadFilterType;
          from: number;
          to?: number;
          q: number;
          length: number;
          level: number;
          wet?: number;
      };

/** The fundamental of each family: what every use of it shares. */
export const SIGNATURE: Record<Family, number> = { explosion: 64, attack: 260, glitch: 1840 };

/** The parts of one use of a family. */
export const familyParts = (family: Family, size: number, drift = 0.5): Part[] => {
    const big = Math.max(0, Math.min(1, size));
    const bend = 1 + (drift - 0.5) * 2 * DRIFT;
    switch (family) {
        case 'explosion':
            return [
                {
                    kind: 'tone',
                    after: 0,
                    type: 'sine',
                    from: SIGNATURE.explosion * bend,
                    to: 28 * bend,
                    length: 0.5 + 0.9 * big,
                    level: 0.25 + 0.35 * big
                },
                {
                    kind: 'burst',
                    after: 0,
                    band: 'lowpass',
                    from: 2400,
                    to: 180,
                    q: 0.8,
                    length: 0.35 + 0.9 * big,
                    level: 0.2 + 0.3 * big
                },
                {
                    kind: 'burst',
                    after: 0.08,
                    band: 'bandpass',
                    from: 700,
                    to: 150,
                    q: 1,
                    length: 0.6 + 1.2 * big,
                    level: 0.1 + 0.2 * big,
                    wet: 0.5
                }
            ];
        case 'attack':
            return [
                {
                    kind: 'burst',
                    after: 0,
                    band: 'bandpass',
                    from: 5000,
                    to: 700,
                    q: 2,
                    length: 0.12 + 0.2 * big,
                    level: 0.1 + 0.2 * big
                },
                {
                    kind: 'tone',
                    after: 0,
                    type: 'sawtooth',
                    from: SIGNATURE.attack * bend,
                    to: 80 * bend,
                    length: 0.18 + 0.2 * big,
                    level: 0.06 + 0.1 * big
                }
            ];
        case 'glitch':
            // three ticks of a stuttering signal, always at the same three pitches
            return [0, 0.045, 0.11].flatMap((after, i): Part[] => [
                {
                    kind: 'tone',
                    after,
                    type: 'square',
                    from: SIGNATURE.glitch * [1, 0.5, 1.5][i] * bend,
                    length: 0.04 + 0.03 * big,
                    level: 0.05 + 0.08 * big
                },
                {
                    kind: 'burst',
                    after,
                    band: 'highpass',
                    from: 4500,
                    q: 0.7,
                    length: 0.03,
                    level: 0.04 + 0.06 * big
                }
            ]);
    }
};

/** Which family each big effect belongs to, and how big in it. One only; none for the small. */
export const EFFECT_FAMILY: Partial<Record<Effect, { family: Family; size: number }>> = {
    // explosions
    blast: { family: 'explosion', size: 0.9 },
    crack: { family: 'explosion', size: 0.5 },
    flood: { family: 'explosion', size: 1 },
    confetti: { family: 'explosion', size: 0.25 },
    husk: { family: 'explosion', size: 0.35 },
    hit: { family: 'explosion', size: 0.6 },
    // attacks
    zap: { family: 'attack', size: 0.7 },
    punch: { family: 'attack', size: 0.9 },
    swoop: { family: 'attack', size: 0.5 },
    grab: { family: 'attack', size: 0.4 },
    intercept: { family: 'attack', size: 0.8 },
    seen: { family: 'attack', size: 1 },
    // glitches
    glitch: { family: 'glitch', size: 1 },
    error: { family: 'glitch', size: 0.5 },
    traced: { family: 'glitch', size: 0.8 }
};
