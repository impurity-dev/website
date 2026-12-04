/**
 * The arcade's jukebox: seven tracks of 80s synthwave and cyberpunk, original to this project,
 * each its own groove in the style of `groove.ts`: its own key and chords, its own drums, a bass
 * that rolls, pulses or bounces in octaves, a chiptune arpeggio or a saw arpeggio like a
 * cabinet's attract tune, and (in some) a lead that answers itself. The first is the arcade's
 * own music. Pure: a track and a step in, what sounds on it out.
 */
import { STEPS_PER_BAR, type GrooveEvent } from './groove';

type Bar = { root: number; chord: readonly number[] };

export type Track = {
	title: string;
	/** The four bars it cycles through. */
	bars: readonly Bar[];
	/** Sixteenths of the bar the kick and snare fall on. */
	kicks: readonly number[];
	snares: readonly number[];
	/** How the hats run: every sixteenth, every eighth, or only off the beat. */
	hats: 'sixteenths' | 'eighths' | 'offbeat';
	/** The bass: octaves on the eighths, rolling sixteenths, a quarter-note pulse, or off the beat. */
	bass: 'octaves' | 'rolling' | 'pulse' | 'offbeat';
	/** Which chord tone the arpeggio takes on each sixteenth (-1: rest; 3 = the octave). */
	arp: readonly number[];
	/** Its voice: a square chiptune pluck, or a saw. */
	voice: 'pluck' | 'arp';
	/** A lead over two bars, as chord tones on eighths (-1: rest), every other pair of bars. */
	lead?: readonly number[];
};

const PITCH_CLASS: Record<string, number> = {
	C: 0,
	'C#': 1,
	Db: 1,
	D: 2,
	'D#': 3,
	Eb: 3,
	E: 4,
	F: 5,
	'F#': 6,
	Gb: 6,
	G: 7,
	'G#': 8,
	Ab: 8,
	A: 9,
	'A#': 10,
	Bb: 10,
	B: 11
};

/** A bar of a chord by name (`Em`, `C`, `F#m`, `Bb`): the bass's root, the triad over it. */
export const bar = (name: string): Bar => {
	const minor = name.endsWith('m');
	const pc = PITCH_CLASS[minor ? name.slice(0, -1) : name];
	if (pc === undefined) throw new Error(`jukebox: no such chord ${name}`);
	// the triad between E3 and D#4, the bass two octaves under
	const low = 52 + ((pc - 4 + 12) % 12);
	return { root: 24 + pc + (pc < 2 ? 12 : 0), chord: [low, low + (minor ? 3 : 4), low + 7] };
};

const UP_DOWN = [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 3, 2, 1, 2, 3, 2];

export const JUKEBOX: readonly Track[] = [
	{
		// night-drive in E minor: a gated snare, octave bass, a bright attract-tune arpeggio
		title: 'Interstate Neon',
		bars: ['Em', 'C', 'G', 'D'].map(bar),
		kicks: [0, 8, 10],
		snares: [4, 12],
		hats: 'sixteenths',
		bass: 'octaves',
		arp: UP_DOWN,
		voice: 'pluck',
		lead: [3, -1, 2, 3, -1, 1, 2, -1, 0, -1, -1, 1, -1, 2, -1, -1]
	},
	{
		// slow and dreamy in A minor: half-time drums, a pulse under long saw arpeggios
		title: 'Static Bloom',
		bars: ['Am', 'F', 'C', 'G'].map(bar),
		kicks: [0],
		snares: [8],
		hats: 'eighths',
		bass: 'pulse',
		arp: [0, -1, 2, -1, 1, -1, 3, -1, 2, -1, 1, -1, 3, -1, 2, -1],
		voice: 'arp'
	},
	{
		// driving in D minor: four on the floor, a rolling bass, the lead every other pair of bars
		title: 'Echo Park 2084',
		bars: ['Dm', 'Bb', 'F', 'C'].map(bar),
		kicks: [0, 4, 8, 12],
		snares: [4, 12],
		hats: 'sixteenths',
		bass: 'rolling',
		arp: [0, 2, 1, 3, 0, 2, 1, 3, 0, 2, 1, 3, 2, 1, 2, 3],
		voice: 'pluck',
		lead: [0, 1, 2, -1, 3, -1, 2, 1, 2, -1, 1, -1, 0, -1, -1, -1]
	},
	{
		// wet streets in F# minor: hats off the beat, an octave bass, a sparse lead
		title: 'Electric Rain',
		bars: ['F#m', 'D', 'A', 'E'].map(bar),
		kicks: [0, 10],
		snares: [4, 12],
		hats: 'offbeat',
		bass: 'octaves',
		arp: [3, 2, 1, 0, 1, 2, 3, 2, 3, 2, 1, 0, 1, 2, 1, 2],
		voice: 'pluck',
		lead: [2, -1, -1, 3, -1, -1, 2, -1, 1, -1, -1, -1, 0, -1, -1, -1]
	},
	{
		// half-lit in C minor: a heavy half-time snare, the bass off the beat, a slow saw arpeggio
		title: "Yesterday's Grid",
		bars: ['Cm', 'Ab', 'Eb', 'Bb'].map(bar),
		kicks: [0, 6, 8],
		snares: [12],
		hats: 'eighths',
		bass: 'offbeat',
		arp: [0, -1, -1, 1, -1, -1, 2, -1, 3, -1, -1, 2, -1, -1, 1, -1],
		voice: 'arp'
	},
	{
		// fast and bright in G minor: four on the floor, a rolling bass, a lead every pair of bars
		title: 'Overdrive Heart',
		bars: ['Gm', 'Eb', 'Bb', 'F'].map(bar),
		kicks: [0, 4, 8, 12],
		snares: [4, 12, 15],
		hats: 'sixteenths',
		bass: 'rolling',
		arp: UP_DOWN,
		voice: 'pluck',
		lead: [3, 2, 3, -1, 1, 2, 3, -1, 2, 1, 0, -1, 1, -1, 2, -1]
	},
	{
		// low under a bridge in B minor: a broken kick, a lone snare, a pulse and little else
		title: 'Underpass',
		bars: ['Bm', 'G', 'D', 'A'].map(bar),
		kicks: [0, 3, 8, 11],
		snares: [12],
		hats: 'offbeat',
		bass: 'pulse',
		arp: [0, -1, -1, -1, 2, -1, -1, -1, 1, -1, -1, -1, 3, -1, -1, -1],
		voice: 'arp'
	}
];

/** What sounds on sixteenth `step` of jukebox track `n` (1 to 7). */
export const trackEvents = (step: number, n: number): GrooveEvent[] => {
	const track = JUKEBOX[(((n - 1) % JUKEBOX.length) + JUKEBOX.length) % JUKEBOX.length];
	const at = ((step % STEPS_PER_BAR) + STEPS_PER_BAR) % STEPS_PER_BAR;
	const barIndex = Math.floor(step / STEPS_PER_BAR);
	const { root, chord } = track.bars[barIndex % track.bars.length];
	const events: GrooveEvent[] = [];
	if (track.kicks.includes(at)) events.push({ kind: 'kick' });
	if (track.snares.includes(at)) events.push({ kind: 'snare' });
	const hat =
		track.hats === 'sixteenths' ? true : track.hats === 'eighths' ? at % 2 === 0 : at % 4 === 2;
	if (hat) events.push({ kind: 'hat', open: at === 6 || at === 14, level: at % 2 ? 0.35 : 0.7 });
	const bass =
		track.bass === 'rolling'
			? { on: true, up: at === 7 || at === 15 }
			: track.bass === 'octaves'
				? { on: at % 2 === 0, up: at % 4 === 2 }
				: track.bass === 'pulse'
					? { on: at % 4 === 0, up: false }
					: { on: at % 4 === 2, up: at % 8 === 6 };
	if (bass.on) events.push({ kind: 'bass', note: root + (bass.up ? 12 : 0), accent: at % 4 === 0 });
	const tones = [...chord, chord[0] + 12];
	const tone = track.arp[at];
	if (tone >= 0)
		events.push(
			track.voice === 'pluck'
				? { kind: 'pluck', note: tones[tone] + 12 }
				: { kind: 'arp', note: tones[tone] }
		);
	// the lead, every other pair of bars, an octave over the chord
	if (track.lead && Math.floor(barIndex / 2) % 2 === 1 && at % 2 === 0) {
		const lead = track.lead[((barIndex % 2) * 8 + at / 2) % track.lead.length];
		if (lead >= 0) events.push({ kind: 'arp', note: tones[lead] + 12 });
	}
	if (at === 0) events.push({ kind: 'pad', notes: chord });
	return events;
};
