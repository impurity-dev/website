/**
 * The sound of a place, always going under everything else: a bed for each locale. Same shape
 * as a machine's (`machines.ts`), but wider and louder. Pure data; `Synth` plays it.
 */
import { MACHINES, type BedSpec, type StateMachineId } from './machines';

export const LOCALE_BEDS = {
    /** The arcade's hall: fluorescent buzz and the hum of a hundred power supplies. */
    hall: {
        level: 0.55,
        noise: { band: 'bandpass', hz: 700, q: 0.5, level: 0.1 },
        tones: [
            { type: 'sawtooth', hz: 100, level: 0.05 },
            { type: 'sine', hz: 50, level: 0.25 }
        ]
    },
    /** The kart hall: engines idling and the squeal of tyres. */
    karts: {
        level: 0.6,
        noise: { band: 'bandpass', hz: 1500, q: 1.5, level: 0.12 },
        tones: [{ type: 'sawtooth', hz: 70, level: 0.1, detune: 14 }],
        pulse: { rate: 0.7, depth: 0.5 }
    },
    /** A street in neon: the buzz of tubes and a crowd's murmur. */
    street: {
        level: 0.5,
        noise: { band: 'bandpass', hz: 520, q: 0.6, level: 0.16 },
        tones: [{ type: 'sine', hz: 120, level: 0.1 }]
    },
    /** Traffic far off: a low wash of tyres on wet road. */
    traffic: {
        level: 0.5,
        noise: { band: 'lowpass', hz: 320, q: 0.5, level: 0.3 }
    },
    /** The station: a PA humming, brakes sighing along the line. */
    station: {
        level: 0.55,
        noise: { band: 'bandpass', hz: 1200, q: 0.9, level: 0.08 },
        tones: [
            { type: 'sine', hz: 60, level: 0.25 },
            { type: 'sine', hz: 180, level: 0.06 }
        ],
        pulse: { rate: 0.18, depth: 0.3 }
    },
    /** A covered way: sound muffled by the buildings round it. */
    passage: {
        level: 0.5,
        noise: { band: 'lowpass', hz: 450, q: 0.6, level: 0.25 },
        tones: [{ type: 'sine', hz: 80, level: 0.1 }]
    },
    /** Wind over the roofs. */
    wind: {
        level: 0.55,
        noise: { band: 'bandpass', hz: 360, q: 2.2, level: 0.3 },
        pulse: { rate: 0.12, depth: 0.5 }
    },
    /** A held breath: a fridge's hum and nothing else. */
    hush: {
        level: 0.4,
        tones: [
            { type: 'sine', hz: 50, level: 0.3 },
            { type: 'triangle', hz: 100.5, level: 0.06 }
        ]
    },
    /** A city of lit towers: a low chord, wide and sparse. */
    towers: {
        level: 0.5,
        tones: [
            { type: 'sawtooth', hz: 55, level: 0.06 },
            { type: 'sine', hz: 82.5, level: 0.14 }
        ],
        pulse: { rate: 0.09, depth: 0.4 }
    }
} as const satisfies Record<string, BedSpec>;

export type LocaleBedId = keyof typeof LOCALE_BEDS;

/** Every bed there is, by id: a place's and a machine's. */
export const BEDS: Record<LocaleBedId | StateMachineId, BedSpec> = { ...LOCALE_BEDS, ...MACHINES };
export type BedId = keyof typeof BEDS;
