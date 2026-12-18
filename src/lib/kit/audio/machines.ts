/**
 * What a machine sounds like when nothing runs it: a soft loop, quiet enough to be heard only
 * standing beside it. A bed is a few layers (noise through a filter, held tones) and an optional
 * pulse that gates them. Pure data; `Synth` builds one voice a bed and `level` is its ceiling.
 */
export type BedSpec = {
    /** The loudest its source may be, heard right up close. */
    level: number;
    noise?: { band: 'lowpass' | 'bandpass' | 'highpass'; hz: number; q: number; level: number };
    tones?: { type: OscillatorType; hz: number; level: number; detune?: number }[];
    /** The layers gated on and off, `rate` times a second, `depth` 0 to 1. */
    pulse?: { rate: number; depth: number };
};

/** Machines are never louder than this, however close. */
export const MACHINE_CEILING = 0.08;

export const MACHINES = {
    /** A relay clicking over: dry ticks. */
    relay: {
        level: 0.07,
        noise: { band: 'highpass', hz: 3200, q: 0.5, level: 0.5 },
        pulse: { rate: 5.5, depth: 1 }
    },
    /** A cooling fan: a soft rush and a low turning. */
    fan: {
        level: 0.07,
        noise: { band: 'bandpass', hz: 420, q: 0.7, level: 0.5 },
        tones: [{ type: 'triangle', hz: 92, level: 0.3 }]
    },
    /** A tube screen: the whine of its coil over mains. */
    crt: {
        level: 0.06,
        tones: [
            { type: 'sine', hz: 2400, level: 0.12 },
            { type: 'sine', hz: 50, level: 0.4 }
        ]
    },
    /** Tokens settling in a hopper. */
    hopper: {
        level: 0.07,
        noise: { band: 'bandpass', hz: 1900, q: 3, level: 0.5 },
        pulse: { rate: 2.7, depth: 0.9 }
    },
    /** A ticket printer idling: a fine chatter. */
    printer: {
        level: 0.07,
        noise: { band: 'bandpass', hz: 2500, q: 2, level: 0.45 },
        pulse: { rate: 9, depth: 0.8 }
    },
    /** A pinball's coil, ticking over. */
    solenoid: {
        level: 0.07,
        tones: [{ type: 'square', hz: 58, level: 0.35 }],
        pulse: { rate: 2.2, depth: 1 }
    },
    /** A drip of water somewhere. */
    drip: {
        level: 0.06,
        noise: { band: 'bandpass', hz: 2600, q: 8, level: 0.5 },
        pulse: { rate: 1.3, depth: 1 }
    },
    /** A power supply failing: a thin wavering whine (the dead cabinet). */
    failing: {
        level: 0.05,
        tones: [
            { type: 'sine', hz: 118, level: 0.4 },
            { type: 'sine', hz: 3100, level: 0.08, detune: 30 }
        ],
        pulse: { rate: 0.4, depth: 0.7 }
    },
    /** A camera's capacitor charging for the flash. */
    capacitor: {
        level: 0.06,
        tones: [{ type: 'sine', hz: 1700, level: 0.15 }],
        pulse: { rate: 0.25, depth: 0.6 }
    }
} as const satisfies Record<string, BedSpec>;

export type StateMachineId = keyof typeof MACHINES;
