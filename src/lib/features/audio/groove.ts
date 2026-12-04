/**
 * The music of the break-in, and of the first free minutes outside the city: cool, dark
 * synthwave, original to this project. A slow half-lit pulse in A minor (A minor, F, D minor,
 * E minor: no bright turn anywhere), a sixteenth-note bass rolling under it, a low arpeggio,
 * long detuned pads and a snare thrown into a big room. Pure: a step in, what sounds on it out.
 *
 * Through the dive into the grid it fades out under the warp (`warp`). The city, while it is
 * still calm, has its own music (`calm`): bright and clean, in D major, a quick plucked
 * arpeggio over a bouncing bass. When something starts to notice, that falters (the drums
 * thin out and the sound closes in); once the eye has seen you, it is gone and the eerie
 * score has the floor.
 */

/** What the soundtrack is doing. */
export type Scene = 'groove' | 'warp' | 'calm' | 'falter' | 'eerie' | 'arcade';

export const TEMPO = 100;
/** Seconds a sixteenth note lasts. */
export const STEP = 60 / TEMPO / 4;
export const STEPS_PER_BAR = 16;

/** The roots of the four bars, and the chord over each (MIDI notes): all minor or dark. */
export const BARS: readonly { root: number; chord: readonly number[] }[] = [
	{ root: 33, chord: [57, 60, 64] }, // A minor
	{ root: 29, chord: [53, 57, 60] }, // F
	{ root: 26, chord: [50, 53, 57] }, // D minor
	{ root: 28, chord: [52, 55, 59] } // E minor: it never resolves bright
];

export type GrooveEvent =
	| { kind: 'kick' }
	| { kind: 'snare' }
	| { kind: 'hat'; open: boolean; level: number }
	| { kind: 'bass'; note: number; accent: boolean }
	| { kind: 'arp'; note: number }
	| { kind: 'pad'; notes: readonly number[] }
	/** The calm city's arpeggio: bright and short. */
	| { kind: 'pluck'; note: number };

/** The calm city's four bars, in D major: D, B minor, G, A. */
export const CALM_BARS: readonly { root: number; chord: readonly number[] }[] = [
	{ root: 26, chord: [62, 66, 69] }, // D
	{ root: 23, chord: [59, 62, 66] }, // B minor
	{ root: 31, chord: [55, 59, 62] }, // G
	{ root: 33, chord: [57, 61, 64] } // A
];
/** Which chord tone the calm arpeggio takes on each sixteenth (3 = the root an octave up). */
const CALM_ARP = [0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 3, 2, 3, 2, 1] as const;

/** Which chord tone the arpeggio takes on each eighth (3 = the root an octave up). */
const ARP = [0, 2, 1, 3, 2, 1, 3, 2] as const;
/** The kick: the downbeat, the middle and a push just after it. */
const KICKS = [0, 8, 11];

/** What sounds on sixteenth `step` of the piece (counting from its start), in `scene`. */
export const stepEvents = (step: number, scene: Scene): GrooveEvent[] => {
	if (scene === 'eerie') return [];
	if (scene === 'calm' || scene === 'falter') return calmEvents(step, scene === 'falter');
	if (scene === 'arcade') return arcadeEvents(step);
	// the hacker's groove, playing on under the warp while it fades
	const at = ((step % STEPS_PER_BAR) + STEPS_PER_BAR) % STEPS_PER_BAR;
	const bar = BARS[Math.floor(step / STEPS_PER_BAR) % BARS.length];
	const events: GrooveEvent[] = [];
	if (KICKS.includes(at)) events.push({ kind: 'kick' });
	{
		if (at === 4 || at === 12) events.push({ kind: 'snare' });
		if (at % 2 === 0) events.push({ kind: 'hat', open: at === 14, level: at % 4 === 2 ? 1 : 0.4 });
	}
	// the bass rolls on every sixteenth, leaning on the eighths, an octave up at the ends of halves
	events.push({
		kind: 'bass',
		note: bar.root + (at === 7 || at === 15 ? 12 : 0),
		accent: at % 2 === 0
	});
	const tones = [...bar.chord, bar.chord[0] + 12];
	if (at % 2 === 0) events.push({ kind: 'arp', note: tones[ARP[at / 2]] });
	if (at === 0) events.push({ kind: 'pad', notes: bar.chord });
	return events;
};

/** The calm city: four on the floor, a bass bouncing between octaves, a quick bright arpeggio. */
const calmEvents = (step: number, faltering: boolean): GrooveEvent[] => {
	const at = ((step % STEPS_PER_BAR) + STEPS_PER_BAR) % STEPS_PER_BAR;
	const bar = CALM_BARS[Math.floor(step / STEPS_PER_BAR) % CALM_BARS.length];
	const events: GrooveEvent[] = [];
	// four on the floor; faltering, only the downbeat of each half bar
	if (at % 4 === 0 && (!faltering || at % 8 === 0)) events.push({ kind: 'kick' });
	if (!faltering) {
		if (at === 4 || at === 12) events.push({ kind: 'snare' });
		events.push({ kind: 'hat', open: at % 4 === 2, level: at % 4 === 2 ? 0.8 : 0.3 });
	}
	if (at % 2 === 0)
		events.push({ kind: 'bass', note: bar.root + (at % 4 === 2 ? 12 : 0), accent: at % 4 === 0 });
	const tones = [...bar.chord, bar.chord[0] + 12];
	if (!faltering || at % 2 === 0) events.push({ kind: 'pluck', note: tones[CALM_ARP[at]] + 12 });
	if (at === 0) events.push({ kind: 'pad', notes: bar.chord });
	return events;
};

/**
 * The arcade's music, the jukebox's first track (working title _Interstate Neon_): night-drive
 * synthwave in E minor (E minor, C, G, D), a gated snare, the bass in octaves on the eighths,
 * a bright plucked arpeggio running sixteenths like a cabinet's attract tune, and a lead that
 * answers itself every other bar. Original to this project.
 */
export const ARCADE_BARS: readonly { root: number; chord: readonly number[] }[] = [
	{ root: 28, chord: [52, 55, 59] }, // E minor
	{ root: 24, chord: [52, 55, 60] }, // C
	{ root: 31, chord: [55, 59, 62] }, // G
	{ root: 26, chord: [54, 57, 62] } // D
];
/** The chiptune arpeggio: up, up, up, the octave, and down again. */
const ARCADE_ARP = [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 3, 2, 1, 2, 3, 2] as const;
/** The lead's figure over two bars, as chord tones on eighths (-1: rest). */
const ARCADE_LEAD = [3, -1, 2, 3, -1, 1, 2, -1, 0, -1, -1, 1, -1, 2, -1, -1] as const;

const arcadeEvents = (step: number): GrooveEvent[] => {
	const at = ((step % STEPS_PER_BAR) + STEPS_PER_BAR) % STEPS_PER_BAR;
	const barIndex = Math.floor(step / STEPS_PER_BAR);
	const bar = ARCADE_BARS[barIndex % ARCADE_BARS.length];
	const events: GrooveEvent[] = [];
	if (at === 0 || at === 8 || at === 10) events.push({ kind: 'kick' });
	if (at === 4 || at === 12) events.push({ kind: 'snare' });
	events.push({ kind: 'hat', open: at === 6 || at === 14, level: at % 2 ? 0.35 : 0.7 });
	if (at % 2 === 0)
		events.push({ kind: 'bass', note: bar.root + (at % 4 === 2 ? 12 : 0), accent: at % 4 === 0 });
	const tones = [...bar.chord, bar.chord[0] + 12];
	events.push({ kind: 'pluck', note: tones[ARCADE_ARP[at]] + 12 });
	// the lead, every other pair of bars, an octave over the chord
	if (Math.floor(barIndex / 2) % 2 === 1 && at % 2 === 0) {
		const tone = ARCADE_LEAD[((barIndex % 2) * 8 + at / 2) % ARCADE_LEAD.length];
		if (tone >= 0) events.push({ kind: 'arp', note: tones[tone] + 12 });
	}
	if (at === 0) events.push({ kind: 'pad', notes: bar.chord });
	return events;
};

/** Whether the score's stray sounds (bells, swells, whispers, thunder) may play in a scene. */
export const STRAYS: Record<Scene, boolean> = {
	groove: false,
	warp: false,
	calm: false,
	falter: true,
	eerie: true,
	arcade: false
};

/** What a scene does to the levels: the groove's, the eerie score's, and how open the sound is. */
export const SCENE_LEVELS: Record<
	Scene,
	{ groove: number; score: number; ambience: number; brightness: number }
> = {
	// nothing of the eerie score or the city's rain and wind while you are breaking in
	groove: { groove: 1, score: 0, ambience: 0, brightness: 1 },
	// the dive: the groove goes, nothing comes yet but the warp itself
	warp: { groove: 0, score: 0, ambience: 0, brightness: 0.3 },
	calm: { groove: 1, score: 0, ambience: 0, brightness: 1 },
	falter: { groove: 0.7, score: 0.6, ambience: 0.6, brightness: 0.25 },
	eerie: { groove: 0, score: 1, ambience: 1, brightness: 0.25 },
	// indoors: the jukebox, warm and close, and the rain only through the glass
	arcade: { groove: 0.95, score: 0, ambience: 0.15, brightness: 0.85 }
};
