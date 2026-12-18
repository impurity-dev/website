/**
 * The sound of a trip through a door, as a list of cues: each is a tone or a burst of noise
 * placed in time, in the same moments as the trip (`TRIP` in `engine/scene/transition.ts`).
 * Going in, a charge builds as the city breaks apart, a wind opens as the wormhole forms,
 * lightning cracks in it and a rising tone climbs toward the light; the light arrives with a
 * great low boom and a bright shimmer. Coming out, the place breaks apart in a scatter of
 * cracks, the same wind falls instead of rising, and the boom lands in the city. Pure: the
 * synth plays the cues, so they can be checked without ears.
 */

/** The moments of a trip, in seconds from its start. */
export type Moments = {
    gathered: number;
    /** The old world is gone. */
    emptied: number;
    /** The tunnel is whole. */
    formed: number;
    /** The light at the end comes on. */
    lightOn: number;
    /** The light has filled the view: the arrival. */
    cut: number;
    total: number;
};

export type Cue = {
    /** Seconds from the start of the trip. */
    at: number;
    length: number;
    level: number;
    attack?: number;
    /** Held at its level and let go over this long at the end (else it falls away from the start). */
    release?: number;
    /** How much goes through the echo. */
    wet?: number;
    /** -1 (left) .. 1 (right). */
    pan?: number;
} & ({ what: 'tone'; type?: OscillatorType; from: number; to?: number } | { what: 'burst'; band: BiquadFilterType; from: number; to?: number; q?: number });

export type Direction = 'in' | 'out';

/** The loudest a cue may be: the synth's limiter does the rest, but nothing should ask for the sky. */
export const PEAK = 0.7;

export const warpCues = (direction: Direction, m: Moments, random: () => number = Math.random): Cue[] => {
    const out = direction === 'out';
    const cues: Cue[] = [];
    const tone = (cue: Cue & { what: 'tone' }) => cues.push(cue);
    const burst = (cue: Cue & { what: 'burst' }) => cues.push(cue);
    /** What goes quiet just before the arrival, so that the arrival lands on silence. */
    const hush = 0.12;
    const before = m.cut - hush;

    // ── the world flying apart: fast, in a scatter of single blocks ────────────
    if (out) {
        // a storm of cracks and falling debris, the sound of a place thrown away from you
        for (let i = 0; i < 22; i++) {
            const at = 0.02 + random() * (m.emptied - 0.15);
            const centre = 900 + random() * 3600;
            burst({
                what: 'burst',
                at,
                band: 'bandpass',
                from: centre,
                to: centre * (0.2 + random() * 0.3),
                q: 3,
                length: 0.1 + random() * 0.22,
                level: 0.2 + random() * 0.22,
                wet: 0.5,
                pan: random() * 1.6 - 0.8
            });
        }
        tone({
            what: 'tone',
            at: 0,
            from: 700,
            to: 60,
            length: m.emptied + 0.2,
            attack: 0.05,
            level: 0.24,
            wet: 0.7
        });
    } else {
        // a charge and a pull: the blocks streaming into the door
        tone({
            what: 'tone',
            at: 0,
            type: 'sawtooth',
            from: 80,
            to: 380,
            length: m.emptied + 0.3,
            attack: m.gathered * 0.7,
            level: 0.2,
            wet: 0.6
        });
        for (let i = 0; i < 16; i++) {
            const at = 0.05 + random() * (m.emptied - 0.2);
            burst({
                what: 'burst',
                at,
                band: 'bandpass',
                from: 500 + random() * 800,
                to: 3200 + random() * 2200,
                q: 3,
                length: 0.12 + random() * 0.2,
                level: 0.16 + random() * 0.14,
                wet: 0.5,
                pan: random() * 1.6 - 0.8
            });
        }
    }
    // the weight under all of it
    tone({
        what: 'tone',
        at: 0,
        from: 38,
        to: 62,
        length: m.formed + 0.4,
        attack: 0.4,
        level: 0.3
    });
    // the world is gone: a thump
    tone({
        what: 'tone',
        at: m.emptied,
        from: 150,
        to: 40,
        length: 0.5,
        attack: 0.008,
        level: 0.4,
        wet: 0.4
    });
    burst({
        what: 'burst',
        at: m.emptied,
        band: 'lowpass',
        from: 2400,
        to: 120,
        length: 0.35,
        level: 0.35,
        attack: 0.01,
        wet: 0.5
    });

    // ── the wormhole: a wind that opens, and a drive that climbs (or falls) ────
    const start = m.emptied;
    const tunnel = before - start;
    burst({
        what: 'burst',
        at: start,
        band: 'bandpass',
        from: out ? 3600 : 400,
        to: out ? 380 : 4200,
        q: 2.4,
        length: tunnel,
        attack: tunnel * 0.35,
        level: 0.5,
        wet: 0.4
    });
    for (const detune of [1, 1.011]) {
        tone({
            what: 'tone',
            at: start,
            type: 'sawtooth',
            from: out ? 700 * detune : 110 * detune,
            to: out ? 90 * detune : 1100 * detune,
            length: tunnel,
            attack: tunnel * 0.45,
            level: 0.1,
            wet: 0.7
        });
    }
    // a pulse in the wall, quicker as the light nears
    const beats = out ? 8 : 12;
    for (let i = 0; i < beats; i++) {
        const t = i / beats;
        tone({
            what: 'tone',
            at: start + (out ? t : t * t) * (tunnel - 0.1),
            from: 120,
            to: 48,
            length: 0.22,
            level: 0.2 + 0.18 * (out ? 1 - t : t)
        });
    }

    // ── lightning, only while the wormhole is open ────────────────────────────
    const strikes = 7 + Math.floor(random() * 5);
    for (let i = 0; i < strikes; i++) {
        const at = m.formed + random() * (before - m.formed - 0.2);
        const pan = random() * 1.8 - 0.9;
        burst({
            what: 'burst',
            at,
            band: 'highpass',
            from: 2400 + random() * 2000,
            length: 0.07 + random() * 0.09,
            level: 0.3 + random() * 0.25,
            attack: 0.002,
            wet: 0.6,
            pan
        });
        tone({
            what: 'tone',
            at,
            type: 'square',
            from: 2600 + random() * 1600,
            to: 240 + random() * 200,
            length: 0.1,
            level: 0.1 + random() * 0.08,
            attack: 0.002,
            pan
        });
    }

    // ── the light: a bright climb, and a noise that swells like a cymbal played backwards ──
    const rise = before - m.lightOn;
    tone({
        what: 'tone',
        at: m.lightOn,
        from: 440,
        to: 3520,
        length: rise,
        attack: rise * 0.6,
        level: 0.16,
        wet: 0.9
    });
    burst({
        what: 'burst',
        at: m.lightOn - 0.3,
        band: 'highpass',
        from: 900,
        to: 8000,
        length: rise + 0.3,
        attack: (rise + 0.3) * 0.9,
        level: 0.4,
        wet: 0.6
    });
    // a held breath: a deep swell under the last of the climb
    tone({
        what: 'tone',
        at: m.lightOn,
        type: 'sawtooth',
        from: 55,
        to: 110,
        length: rise,
        attack: rise * 0.95,
        level: 0.16,
        wet: 0.4
    });

    // ── the arrival: silence for a breath, then everything at once ────────────
    const hit = m.cut;
    // the weight: a sub that falls through the floor, and a body to it
    tone({
        what: 'tone',
        at: hit,
        from: 72,
        to: 23,
        length: 3,
        attack: 0.006,
        level: PEAK,
        wet: 0.45
    });
    tone({
        what: 'tone',
        at: hit,
        type: 'triangle',
        from: 150,
        to: 42,
        length: 1,
        attack: 0.004,
        level: 0.5,
        wet: 0.4
    });
    // the crash: a wall of noise, low and then bright
    burst({
        what: 'burst',
        at: hit,
        band: 'lowpass',
        from: 4200,
        to: 70,
        length: 2.4,
        attack: 0.004,
        level: 0.55,
        wet: 0.8
    });
    burst({
        what: 'burst',
        at: hit,
        band: 'highpass',
        from: 9000,
        to: 1800,
        length: 2,
        attack: 0.004,
        level: 0.32,
        wet: 0.7
    });
    // a power chord that swells in behind the hit, and holds: root, fifth, octaves, each a pair
    [110, 164.81, 220, 329.63, 440].forEach((f, i) => {
        for (const cents of [0.996, 1.004]) {
            tone({
                what: 'tone',
                at: hit + 0.02 * i,
                type: 'sawtooth',
                from: f * cents,
                length: 4.2,
                attack: 0.35,
                level: 0.065,
                wet: 1
            });
        }
    });
    // and above it a bright, high voice, like light on glass
    [880, 1318.5, 1760, 2637].forEach((f, i) =>
        tone({
            what: 'tone',
            at: hit + 0.1 + 0.05 * i,
            from: f,
            length: 3.6 - i * 0.3,
            attack: 0.5,
            level: 0.05,
            wet: 1
        })
    );
    // a great bell struck: inharmonic, long
    [1, 2.76, 5.4].forEach((ratio, i) =>
        tone({
            what: 'tone',
            at: hit,
            from: 196 * ratio,
            length: 3.4 - i,
            attack: 0.003,
            level: 0.2 / (i * 2 + 1),
            wet: 0.9
        })
    );
    // a second, softer hit as the echo comes back, and the air going out
    tone({
        what: 'tone',
        at: hit + 0.55,
        from: 80,
        to: 30,
        length: 1.3,
        attack: 0.01,
        level: 0.36,
        wet: 0.5
    });
    burst({
        what: 'burst',
        at: hit + 0.2,
        band: 'bandpass',
        from: 3200,
        to: 240,
        q: 1.5,
        length: Math.max(0.6, m.total - m.cut + 0.6),
        attack: 0.2,
        level: 0.2,
        wet: 0.8
    });

    return cues.map((cue) => ({ ...cue, level: Math.min(PEAK, cue.level) }));
};
