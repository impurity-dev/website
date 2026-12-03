/**
 * The music of the break-in, and of the first free minutes outside the city: a driving,
 * up-beat synth groove, original to this project. Four bars in A minor, the last of them on
 * E major, which pulls a little harder than it should. Pure: a step in, what sounds on it out.
 *
 * When something starts to notice, the groove falters (the drums thin out and the sound
 * closes in); once the eye has seen you, it is gone and the eerie score has the floor.
 */

/** What the soundtrack is doing. */
export type Scene = 'groove' | 'falter' | 'eerie';

export const TEMPO = 122;
/** Seconds a sixteenth note lasts. */
export const STEP = 60 / TEMPO / 4;
export const STEPS_PER_BAR = 16;

/** The roots of the four bars, and the chord over each (MIDI notes). */
export const BARS: readonly { root: number; chord: readonly number[] }[] = [
	{ root: 33, chord: [57, 60, 64] }, // A minor
	{ root: 29, chord: [53, 57, 60] }, // F
	{ root: 36, chord: [55, 60, 64] }, // C
	{ root: 28, chord: [56, 59, 64] } // E major: the one that pulls
];

export type GrooveEvent =
	| { kind: 'kick' }
	| { kind: 'snare' }
	| { kind: 'hat'; open: boolean; level: number }
	| { kind: 'bass'; note: number }
	| { kind: 'arp'; note: number }
	| { kind: 'stab'; notes: readonly number[] };

/** Where the bass sits in each bar's sixteenths: root, its octave, and silences. */
const BASS = [0, 0, 12, 0, 0, 0, 12, 0, 0, 0, 12, 0, 0, 12, 0, 12] as const;
const BASS_ON = [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1] as const;
/** Which chord tone the arpeggio takes on each sixteenth (3 = the root an octave up). */
const ARP = [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 2, 1, 2, 3, 2, 1] as const;

/** What sounds on sixteenth `step` of the piece (counting from its start), in `scene`. */
export const stepEvents = (step: number, scene: Scene): GrooveEvent[] => {
	if (scene === 'eerie') return [];
	const at = ((step % STEPS_PER_BAR) + STEPS_PER_BAR) % STEPS_PER_BAR;
	const bar = BARS[Math.floor(step / STEPS_PER_BAR) % BARS.length];
	const faltering = scene === 'falter';
	const events: GrooveEvent[] = [];
	// four on the floor; faltering, only the downbeat of each half bar
	if (at % 4 === 0 && (!faltering || at % 8 === 0)) events.push({ kind: 'kick' });
	if (!faltering) {
		if (at === 4 || at === 12) events.push({ kind: 'snare' });
		const offbeat = at % 4 === 2;
		events.push({ kind: 'hat', open: offbeat && at === 14, level: offbeat ? 1 : 0.45 });
	}
	if (BASS_ON[at]) events.push({ kind: 'bass', note: bar.root + BASS[at] });
	const tones = [...bar.chord, bar.chord[0] + 12];
	if (!faltering || at % 2 === 0) events.push({ kind: 'arp', note: tones[ARP[at]] + 12 });
	if (at === 0) events.push({ kind: 'stab', notes: bar.chord });
	return events;
};

/** Whether the score's stray sounds (bells, swells, whispers, thunder) may play in a scene. */
export const STRAYS: Record<Scene, boolean> = { groove: false, falter: true, eerie: true };

/** What a scene does to the levels: the groove's, the eerie score's, and how open the sound is. */
export const SCENE_LEVELS: Record<
	Scene,
	{ groove: number; score: number; ambience: number; brightness: number }
> = {
	// nothing of the eerie score or the city's rain and wind while you are breaking in
	groove: { groove: 1, score: 0, ambience: 0, brightness: 1 },
	falter: { groove: 0.7, score: 0.6, ambience: 0.6, brightness: 0.25 },
	eerie: { groove: 0, score: 1, ambience: 1, brightness: 0.25 }
};
