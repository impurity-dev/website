/**
 * The soundtrack: the one song (`theme.ts`), arranged for each mood of the visit. Pure: a
 * step in, what sounds on it out.
 *
 *   groove  the break-in: dark synthwave, the tune on a saw every other time round
 *   warp    the dive: the groove fading under the rush
 *   calm    the train and the street: awe, the tune in A major at half pace on bells
 *   falter  something notices: the same, slipping into the minor, the tune breaking off
 *   chase   hunted down the street: the tune driven, its second degree flattened
 *   eerie   the safehouse: no drums, the tune at quarter pace on glass
 *   horror  after it: the tune on a broken voice, its fifth now a tritone
 *   arcade  the jukebox: the tune in chiptune (`jukebox.ts`)
 */

import { trackEvents } from './jukebox';
import { barIn, themeAt, type Mode } from './theme';

/** What the soundtrack is doing. */
export type Scene = 'groove' | 'warp' | 'calm' | 'falter' | 'chase' | 'eerie' | 'horror' | 'arcade';

export const TEMPO = 100;
/** Seconds a sixteenth note lasts. */
export const STEP = 60 / TEMPO / 4;
export const STEPS_PER_BAR = 16;

export type Voice = 'saw' | 'chip' | 'bell' | 'glass' | 'broken';

export type GrooveEvent =
	| { kind: 'kick' }
	| { kind: 'snare' }
	| { kind: 'hat'; open: boolean; level: number }
	| { kind: 'bass'; note: number; accent: boolean; steps?: number; chip?: boolean }
	| { kind: 'arp'; note: number }
	/** The tune itself. */
	| { kind: 'lead'; voice: Voice; note: number; steps: number }
	| { kind: 'pad'; notes: readonly number[]; bars?: number }
	/** A bright short arpeggio note. */
	| { kind: 'pluck'; note: number }
	/** A quiet sine under the pads: something else's music, barely there. */
	| { kind: 'ghost'; note: number };

/** Which chord tone the arpeggio takes on each eighth (3 = the root an octave up). */
const ARP = [0, 2, 1, 3, 2, 1, 3, 2] as const;
/** The kick: the downbeat, the middle and a push just after it. */
const KICKS = [0, 8, 11];

const wrap = (n: number, size: number) => ((n % size) + size) % size;

/**
 * Where `step` falls when each chord holds `stretch` bars: the sixteenth within the chord, the
 * chord itself (its tones with the octave), and how many times the four have gone round.
 */
const place = (step: number, mode: Mode, stretch: number) => {
	const length = STEPS_PER_BAR * stretch;
	const index = Math.floor(step / length);
	const { root, chord } = barIn(mode, index);
	return {
		at: wrap(step, length),
		root,
		chord,
		tones: [...chord, chord[0] + 12],
		pass: Math.floor(index / 4)
	};
};

const lead = (voice: Voice, mode: Mode, step: number, stretch: number, base?: number) => {
	const note = themeAt(mode, step, stretch, base);
	return note ? [{ kind: 'lead', voice, ...note } as const] : [];
};

/** The break-in: a backbeat, a bass rolling on every sixteenth, eighths over it. */
const grooveEvents = (step: number): GrooveEvent[] => {
	const { at, root, chord, tones, pass } = place(step, 'minor', 1);
	const events: GrooveEvent[] = [];
	if (KICKS.includes(at)) events.push({ kind: 'kick' });
	if (at === 4 || at === 12) events.push({ kind: 'snare' });
	if (at % 2 === 0) events.push({ kind: 'hat', open: at === 14, level: at % 4 === 2 ? 1 : 0.4 });
	// an octave up at the ends of halves
	events.push({
		kind: 'bass',
		note: root + (at === 7 || at === 15 ? 12 : 0),
		accent: at % 2 === 0
	});
	if (at % 2 === 0) events.push({ kind: 'arp', note: tones[ARP[at / 2]] });
	if (at === 0) events.push({ kind: 'pad', notes: chord });
	if (pass % 2 === 0) events.push(...lead('saw', 'minor', step, 1));
	return events;
};

/** Awe: wide chords two bars long, a rising sparkle, the tune slow on bells. */
const wonderEvents = (step: number, faltering: boolean): GrooveEvent[] => {
	const mode: Mode = faltering ? 'minor' : 'major';
	const { at, root, chord, tones } = place(step, mode, 2);
	const events: GrooveEvent[] = [];
	if (at % (faltering ? 32 : 16) === 0) events.push({ kind: 'kick' });
	if (!faltering && at % 8 === 4) events.push({ kind: 'hat', open: true, level: 0.25 });
	if (at % 16 === 0) events.push({ kind: 'bass', note: root, accent: true, steps: 14 });
	if (at % (faltering ? 8 : 2) === 0)
		events.push({ kind: 'pluck', note: tones[(at / 2) % 4] + 12 });
	if (at === 0) events.push({ kind: 'pad', notes: [...chord, chord[0] + 12], bars: 2 });
	// faltering, the tune breaks off half way through each chord
	if (!faltering || at < 16) events.push(...lead('bell', mode, step, 2));
	return events;
};

/** Hunted: four on the floor, sixteenth hats, the tune driven. */
const chaseEvents = (step: number): GrooveEvent[] => {
	const { at, root, chord } = place(step, 'phrygian', 1);
	const events: GrooveEvent[] = [];
	if (at % 4 === 0) events.push({ kind: 'kick' });
	if (at === 4 || at === 12) events.push({ kind: 'snare' });
	events.push({ kind: 'hat', open: false, level: at % 4 === 2 ? 1 : 0.5 });
	events.push({ kind: 'bass', note: root + (at % 4 === 3 ? 12 : 0), accent: at % 4 === 0 });
	if (at === 0) events.push({ kind: 'pad', notes: chord });
	events.push(...lead('saw', 'phrygian', step, 1));
	return events;
};

/** The safehouse: nothing keeps time; the tune as a slow music box over held chords. */
const eerieEvents = (step: number): GrooveEvent[] => {
	const { at, root, chord } = place(step, 'harmonic', 4);
	const events: GrooveEvent[] = [];
	if (at === 0) {
		events.push({ kind: 'bass', note: root, accent: false, steps: 56 });
		events.push({ kind: 'pad', notes: chord, bars: 4 });
	}
	events.push(...lead('glass', 'harmonic', step, 4));
	return events;
};

/** Horror: a lurching double thud, a held root, the tune wrong and low. */
const horrorEvents = (step: number): GrooveEvent[] => {
	const { at, root, chord } = place(step, 'locrian', 2);
	const events: GrooveEvent[] = [];
	if (at === 0 || at === 3) events.push({ kind: 'kick' });
	if (at === 0) {
		events.push({ kind: 'bass', note: root, accent: true, steps: 30 });
		events.push({ kind: 'pad', notes: chord, bars: 2 });
	}
	events.push(...lead('broken', 'locrian', step, 2, 57));
	return events;
};

/**
 * What sounds on sixteenth `step` of the piece (counting from its start), in `scene`; in the
 * arcade, on jukebox track `track` (`jukebox.ts`).
 */
export const stepEvents = (step: number, scene: Scene, track = 1): GrooveEvent[] => {
	switch (scene) {
		case 'arcade':
			return trackEvents(step, track);
		case 'calm':
		case 'falter':
			return wonderEvents(step, scene === 'falter');
		case 'chase':
			return chaseEvents(step);
		case 'eerie':
			return eerieEvents(step);
		case 'horror':
			return horrorEvents(step);
		// the dive: the groove plays on while it fades
		case 'groove':
		case 'warp':
			return grooveEvents(step);
	}
};

/** Whether the score's stray sounds (bells, swells, whispers, thunder) may play in a scene. */
export const STRAYS: Record<Scene, boolean> = {
	groove: false,
	warp: false,
	calm: false,
	falter: true,
	chase: false,
	eerie: true,
	horror: true,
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
	falter: { groove: 0.8, score: 0.4, ambience: 0.6, brightness: 0.4 },
	chase: { groove: 0.9, score: 0.5, ambience: 1, brightness: 0.7 },
	eerie: { groove: 0.9, score: 0.35, ambience: 0.35, brightness: 0.5 },
	horror: { groove: 0.8, score: 1, ambience: 1, brightness: 0.35 },
	// indoors: the jukebox, warm and close, and the rain only through the glass
	arcade: { groove: 0.95, score: 0, ambience: 0.15, brightness: 0.85 }
};
