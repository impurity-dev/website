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
	formed: number;
	swap: number;
	cut: number;
	total: number;
};

export type Cue = {
	/** Seconds from the start of the trip. */
	at: number;
	length: number;
	level: number;
	attack?: number;
	/** How much goes through the echo. */
	wet?: number;
	/** -1 (left) .. 1 (right). */
	pan?: number;
} & (
	| { what: 'tone'; type?: OscillatorType; from: number; to?: number }
	| { what: 'burst'; band: BiquadFilterType; from: number; to?: number; q?: number }
);

export type Direction = 'in' | 'out';

/** The loudest a cue may be: the synth's limiter does the rest, but nothing should ask for the sky. */
export const PEAK = 0.7;

export const warpCues = (
	direction: Direction,
	m: Moments,
	random: () => number = Math.random
): Cue[] => {
	const out = direction === 'out';
	const cues: Cue[] = [];
	const tone = (cue: Cue & { what: 'tone' }) => cues.push(cue);
	const burst = (cue: Cue & { what: 'burst' }) => cues.push(cue);

	// ── the world coming apart ────────────────────────────────────────────────
	if (out) {
		// a scatter of cracks and falling debris, the sound of a place thrown away from you
		for (let i = 0; i < 14; i++) {
			const at = 0.04 + random() * (m.formed - 0.3);
			const centre = 900 + random() * 3200;
			burst({
				what: 'burst',
				at,
				band: 'bandpass',
				from: centre,
				to: centre * (0.25 + random() * 0.3),
				q: 3,
				length: 0.12 + random() * 0.25,
				level: 0.22 + random() * 0.2,
				wet: 0.5,
				pan: random() * 1.6 - 0.8
			});
		}
		tone({
			what: 'tone',
			at: 0,
			from: 640,
			to: 70,
			length: m.formed,
			attack: 0.1,
			level: 0.22,
			wet: 0.7
		});
	} else {
		// a charge: the gate waking as you reach it
		tone({
			what: 'tone',
			at: 0,
			type: 'sawtooth',
			from: 80,
			to: 330,
			length: m.formed,
			attack: m.gathered * 0.8,
			level: 0.2,
			wet: 0.6
		});
		burst({
			what: 'burst',
			at: 0,
			band: 'lowpass',
			from: 160,
			to: 1400,
			length: m.formed,
			attack: m.gathered,
			level: 0.35,
			wet: 0.5
		});
	}
	// the weight under all of it
	tone({ what: 'tone', at: 0, from: 38, to: 62, length: m.formed + 0.4, attack: 0.5, level: 0.3 });

	// ── the wormhole: a wind that opens, and a drive that climbs (or falls) ────
	const tunnel = m.cut - m.formed * 0.6;
	const start = m.formed * 0.6;
	burst({
		what: 'burst',
		at: start,
		band: 'bandpass',
		from: out ? 3600 : 400,
		to: out ? 380 : 4200,
		q: 2.4,
		length: tunnel,
		attack: tunnel * 0.4,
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
			attack: tunnel * 0.5,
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
			at: start + (out ? t : t * t) * tunnel,
			from: 120,
			to: 48,
			length: 0.22,
			level: 0.2 + 0.18 * (out ? 1 - t : t)
		});
	}

	// ── lightning, only while the wormhole is open ────────────────────────────
	const strikes = 7 + Math.floor(random() * 5);
	for (let i = 0; i < strikes; i++) {
		const at = m.formed + random() * (m.cut - m.formed - 0.25);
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

	// ── the swap: a flash, under the tunnel ───────────────────────────────────
	burst({
		what: 'burst',
		at: m.swap,
		band: 'lowpass',
		from: 2400,
		to: 120,
		length: 0.35,
		level: 0.35,
		attack: 0.01,
		wet: 0.5
	});

	// ── the light: a bright climb that fills the ear as it fills the eye ───────
	tone({
		what: 'tone',
		at: m.swap,
		from: 440,
		to: 3520,
		length: m.cut - m.swap,
		attack: (m.cut - m.swap) * 0.6,
		level: 0.16,
		wet: 0.9
	});
	burst({
		what: 'burst',
		at: m.swap,
		band: 'highpass',
		from: 1200,
		to: 7000,
		length: m.cut - m.swap,
		attack: (m.cut - m.swap) * 0.7,
		level: 0.3,
		wet: 0.6
	});

	// ── the arrival: a great boom, and the shimmer after it ───────────────────
	tone({
		what: 'tone',
		at: m.cut,
		from: 96,
		to: 26,
		length: 2.2,
		attack: 0.012,
		level: PEAK,
		wet: 0.5
	});
	burst({
		what: 'burst',
		at: m.cut,
		band: 'lowpass',
		from: 1800,
		to: 60,
		length: 1.6,
		attack: 0.008,
		level: 0.5,
		wet: 0.7
	});
	[523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
		tone({
			what: 'tone',
			at: m.cut + 0.03 * i,
			from: f,
			length: 3 - i * 0.4,
			attack: 0.04,
			level: 0.09,
			wet: 1
		})
	);
	// then the air going out of it
	burst({
		what: 'burst',
		at: m.cut + 0.2,
		band: 'bandpass',
		from: 3200,
		to: 260,
		q: 1.5,
		length: Math.max(0.5, m.total - m.cut),
		attack: 0.2,
		level: 0.22,
		wet: 0.8
	});

	return cues.map((cue) => ({ ...cue, level: Math.min(PEAK, cue.level) }));
};
