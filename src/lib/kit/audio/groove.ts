/**
 * The soundtrack: the one song (`theme.ts`), arranged for each mood of the visit. Pure: a
 * step in, what sounds on it out.
 *
 *   groove  the break-in: dark synthwave that builds and drops; held while you are scanned
 *   warp    the dive: the groove fading under the rush
 *   calm    the train and the street: the tune in A major on bells, over a light steady beat
 *   falter  something notices: the same beat turned minor, building bar by bar
 *   chase   hunted down the street: the break-in's drop again, faster, its second degree flat
 *   eerie   the safehouse: no drums, the tune at quarter pace on glass
 *   horror  after it: no beat at all; a choir, a drone and a broken music box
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

/**
 * Beats a minute in each scene. One pace from the break-in to the turn, so they join without a
 * seam; the chase faster; the horror slow. The jukebox keeps `TEMPO` and its tracks' own.
 */
export const TEMPOS: Record<Scene, number> = {
	groove: 118,
	warp: 118,
	calm: 118,
	falter: 118,
	chase: 136,
	eerie: 100,
	horror: 72,
	arcade: TEMPO
};
/** Seconds a sixteenth lasts in `scene`. */
export const stepSeconds = (scene: Scene) => 60 / TEMPOS[scene] / 4;

/** How bad each scene is: going up is announced, and lands with a hit. */
export const DREAD: Record<Scene, number> = {
	groove: 0,
	warp: 0,
	arcade: 0,
	calm: 0,
	falter: 1,
	eerie: 1,
	chase: 2,
	horror: 3
};

export type Voice = 'saw' | 'chip' | 'bell' | 'glass' | 'box';

export type GrooveEvent =
	| { kind: 'kick'; level?: number }
	/** Voices without words, swelling and dying over `steps`. */
	| { kind: 'choir'; notes: readonly number[]; steps: number }
	/** A low note beating against itself. */
	| { kind: 'drone'; note: number; steps: number }
	/** A sound played backwards: it grows, then is gone. */
	| { kind: 'swell'; note: number; steps: number }
	/** High strings sliding where they should not. */
	| { kind: 'shriek'; note: number; steps: number }
	/** Metal dragged on metal. */
	| { kind: 'scrape'; note: number }
	| { kind: 'snare'; level?: number }
	| { kind: 'clap' }
	| { kind: 'tom'; note: number }
	| { kind: 'crash' }
	/** Something very large landing. */
	| { kind: 'impact' }
	/** A climb lasting `steps` sixteenths, into whatever comes next. */
	| { kind: 'riser'; steps: number }
	| { kind: 'hat'; open: boolean; level: number }
	| { kind: 'bass'; note: number; accent: boolean; steps?: number; chip?: boolean }
	| { kind: 'arp'; note: number; level?: number; bright?: number }
	/** The tune itself. */
	| { kind: 'lead'; voice: Voice; note: number; steps: number; octave?: boolean }
	| { kind: 'pad'; notes: readonly number[]; bars?: number; bright?: number }
	/** A bright short arpeggio note. */
	| { kind: 'pluck'; note: number }
	/** A quiet sine under the pads: something else's music, barely there. */
	| { kind: 'ghost'; note: number };

/** Which chord tone the arpeggio takes on each eighth (3 = the root an octave up). */
const ARP = [0, 2, 1, 3, 2, 1, 3, 2] as const;
/** The same in sixteenths, running up past the octave, for the drop's second half. */
const ARP_RUN = [0, 1, 2, 3, 1, 2, 3, 2, 0, 1, 2, 3, 3, 2, 1, 2] as const;

/**
 * The break-in's shape, in bars: an intro heard once, then round and round a build, a drop in
 * two halves and a breakdown. All multiples of four, so the chords and tune stay in step.
 */
export const BREAKIN = { intro: 4, build: 4, drop: 16, rest: 4 } as const;
/** The sixteenth the first drop lands on. */
export const DROP_STEP = (BREAKIN.intro + BREAKIN.build) * STEPS_PER_BAR;

export type Section = 'intro' | 'build' | 'drop' | 'peak' | 'rest';

/** Which part of the break-in bar `bar` is in, and how far into it. */
export const sectionOf = (bar: number): { section: Section; into: number } => {
	const { intro, build, drop, rest } = BREAKIN;
	if (bar < intro) return { section: 'intro', into: bar };
	const round = (bar - intro) % (build + drop + rest);
	if (round < build) return { section: 'build', into: round };
	const dropped = round - build;
	if (dropped < drop / 2) return { section: 'drop', into: dropped };
	if (dropped < drop) return { section: 'peak', into: dropped - drop / 2 };
	return { section: 'rest', into: dropped - drop };
};

/** What the player is doing that the music answers. */
export type BandState = {
	/** The break-in's identity scan is running: the music holds its breath. */
	scanning?: boolean;
	/** How hard the chase drives, 0 (its first legs) to 1 (its last). */
	drive?: number;
	/** In the air off the roof onto the falling train: the music drops out. */
	hush?: boolean;
};

/**
 * Where the chase builds (`drive`): under `full`, the drop alone; from it, the drop and its full
 * half by turns; from `lead`, everything on it all the time, a lead over it and the kick doubled.
 */
export const DRIVE = { full: 0.3, lead: 0.65 } as const;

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

/** The scan: a pulse like a heart, a thin arpeggio, and something climbing. */
const scanEvents = (step: number): GrooveEvent[] => {
	const { at, root, chord, tones } = place(step, 'minor', 1);
	const events: GrooveEvent[] = [];
	if (at === 0 || at === 3) events.push({ kind: 'kick' });
	if (at % 2 === 0) events.push({ kind: 'bass', note: root, accent: at % 8 === 0 });
	if (at % 4 === 2) events.push({ kind: 'arp', note: tones[ARP[at / 2]] + 12, level: 0.5 });
	if (at === 0) events.push({ kind: 'pad', notes: chord, bright: 0.6 });
	if (step % (STEPS_PER_BAR * 2) === 0) events.push({ kind: 'riser', steps: STEPS_PER_BAR * 2 });
	return events;
};

/** The drop: four on the floor, a backbeat, a rolling bass, and the tune. */
const dropEvents = (step: number, mode: Mode, peak: boolean): GrooveEvent[] => {
	const { at, root, tones } = place(step, mode, 1);
	const events: GrooveEvent[] = [];
	if (at % 4 === 0) events.push({ kind: 'kick' });
	if (at === 4 || at === 12) events.push({ kind: 'snare' }, { kind: 'clap' });
	events.push({
		kind: 'hat',
		open: at % 4 === 2,
		level: at % 4 === 2 ? 0.8 : at % 2 ? 0.3 : 0.5
	});
	// the bass rolls, an octave up off the beat
	events.push({ kind: 'bass', note: root + (at % 4 === 2 ? 12 : 0), accent: at % 4 === 2 });
	if (peak)
		events.push({ kind: 'arp', note: tones[ARP_RUN[at]] + 12, level: at % 4 ? 0.55 : 0.8 });
	else if (at % 2 === 0) events.push({ kind: 'arp', note: tones[ARP[at / 2]] });
	for (const event of lead('saw', mode, step, 1))
		events.push(peak ? { ...event, octave: true } : event);
	return events;
};

/** The last bar before something: a climb, a roll that swells, and toms falling into it. */
const fillEvents = (at: number): GrooveEvent[] => {
	if (at === 0) return [{ kind: 'riser', steps: STEPS_PER_BAR }];
	if (at >= 8 && at < 12) return [{ kind: 'snare', level: 0.4 + (at - 8) * 0.15 }];
	return at >= 12 ? [{ kind: 'tom', note: 52 - (at - 12) * 3 }] : [];
};

/** The break-in: dark synthwave that builds and drops (`BREAKIN`). */
const grooveEvents = (step: number): GrooveEvent[] => {
	const { at, root, chord, tones } = place(step, 'minor', 1);
	const { section, into } = sectionOf(Math.floor(step / STEPS_PER_BAR));
	const full = section === 'drop' || section === 'peak';
	const events: GrooveEvent[] = [];
	const bright = section === 'intro' ? 0.35 + into * 0.15 : section === 'rest' ? 0.6 : 1;
	if (at === 0) events.push({ kind: 'pad', notes: [...chord, chord[0] + 12], bright });

	if (section === 'intro') {
		if (step === 0) events.push({ kind: 'impact' });
		if (into >= 2 && at % 8 === 0) events.push({ kind: 'kick' });
		if (at % 2 === 0) {
			events.push({ kind: 'bass', note: root, accent: at % 4 === 0 });
			events.push({ kind: 'arp', note: tones[ARP[at / 2]], level: 0.7, bright });
		}
	} else if (section === 'build') {
		const last = into === BREAKIN.build - 1;
		if (at % 4 === 0 && !(last && at >= 8)) events.push({ kind: 'kick' });
		if (into >= 2 && !last && (at === 4 || at === 12)) events.push({ kind: 'snare' });
		if (into >= 2 || at % 2 === 0)
			events.push({ kind: 'hat', open: false, level: at % 4 === 2 ? 0.8 : 0.4 });
		// the bass starts to roll half way
		if (into >= 2 || at % 2 === 0)
			events.push({ kind: 'bass', note: root, accent: at % 4 === 0 });
		if (at % 2 === 0)
			events.push({ kind: 'arp', note: tones[ARP[at / 2]], bright: 0.5 + into / 6 });
		if (last) events.push(...fillEvents(at));
	} else if (full) {
		if (into === 0 && at === 0)
			events.push(section === 'drop' ? { kind: 'impact' } : { kind: 'crash' });
		events.push(...dropEvents(step, 'minor', section === 'peak'));
	} else {
		// the breakdown: the tune alone over the chords, then the climb back
		if (at === 0) events.push({ kind: 'bass', note: root, accent: true, steps: 14 });
		if (at % 4 === 0) events.push({ kind: 'arp', note: tones[ARP[at / 2]] + 12, level: 0.5 });
		events.push(...lead('saw', 'minor', step, 1));
		if (into === BREAKIN.rest - 1 && at === 0)
			events.push({ kind: 'riser', steps: STEPS_PER_BAR });
	}
	return events;
};

/** The street: wide chords, a light beat that never stops, the tune slow on bells. */
const wonderEvents = (step: number): GrooveEvent[] => {
	const { at, root, chord, tones } = place(step, 'major', 2);
	const events: GrooveEvent[] = [];
	if (at % 4 === 0) events.push({ kind: 'kick', level: 0.55 });
	if (at % 4 === 2) events.push({ kind: 'hat', open: true, level: 0.35 });
	if (at % 2 === 0) {
		events.push({ kind: 'bass', note: root + (at % 4 === 2 ? 12 : 0), accent: at % 8 === 0 });
		events.push({ kind: 'pluck', note: tones[(at / 2) % 4] + 12 });
	}
	if (at === 0) events.push({ kind: 'pad', notes: [...chord, chord[0] + 12], bars: 2 });
	events.push(...lead('bell', 'major', step, 2));
	return events;
};

/**
 * Something notices: the street's beat does not stop, it hardens. Two bars of kick under a held
 * A, then the bass rolls, then the backbeat and the tune, broken off every other bar.
 */
const turnEvents = (step: number): GrooveEvent[] => {
	const bar = Math.floor(step / STEPS_PER_BAR);
	const { at, root, chord, tones } = place(step, 'minor', 1);
	const events: GrooveEvent[] = [];
	if (step === 0) events.push({ kind: 'impact' });
	if (at % 4 === 0) events.push({ kind: 'kick' });
	if (at % 4 === 2) events.push({ kind: 'hat', open: true, level: 0.6 });
	else if (bar >= 2) events.push({ kind: 'hat', open: false, level: 0.35 });
	if (bar >= 2 || at % 2 === 0)
		events.push({ kind: 'bass', note: bar >= 2 ? root : 33, accent: at % 4 === 0 });
	if (at === 0) events.push({ kind: 'pad', notes: chord, bright: Math.min(1, 0.4 + bar * 0.15) });
	if (bar >= 2 && at % 2 === 0) events.push({ kind: 'arp', note: tones[ARP[at / 2]] });
	if (bar >= 4) {
		if (at === 4 || at === 12) events.push({ kind: 'snare' }, { kind: 'clap' });
		if (bar % 2 === 0) events.push(...lead('saw', 'minor', step, 1));
	}
	if (bar % 4 === 3) events.push(...fillEvents(at));
	return events;
};

/** Bars of a half of the chase: a drop, then the same with everything on it. */
const HALF = 8;

/**
 * Hunted: the drop from the first bar, no breakdown, a fill into each half; building with the
 * chase (`drive`), and silent in the air (`hush`).
 */
const chaseEvents = (
	step: number,
	{ drive = 0.5, hush = false }: BandState = {}
): GrooveEvent[] => {
	if (hush) return [];
	const bar = Math.floor(step / STEPS_PER_BAR);
	const { at, chord } = place(step, 'phrygian', 1);
	const peak = drive >= DRIVE.lead || (drive >= DRIVE.full && bar % (HALF * 2) >= HALF);
	const events = dropEvents(step, 'phrygian', peak);
	if (drive >= DRIVE.lead) {
		if (at % 4 === 2) events.push({ kind: 'kick', level: 0.55 });
		if (bar % 2 === 1) events.push(...lead('saw', 'phrygian', step, 1));
	}
	if (at === 0) {
		events.push({ kind: 'pad', notes: chord });
		if (bar % HALF === 0) events.push({ kind: step === 0 ? 'impact' : 'crash' });
	}
	if (bar % HALF === HALF - 1) events.push(...fillEvents(at));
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

/**
 * Horror: nothing keeps time but your own heart. A choir with one voice a semitone off, a drone,
 * the tune high on a broken music box, and things that come and go on their own counts.
 */
const horrorEvents = (step: number): GrooveEvent[] => {
	const { at, root, chord } = place(step, 'locrian', 2);
	const events: GrooveEvent[] = [];
	if (step === 0) events.push({ kind: 'impact' }, { kind: 'shriek', note: 88, steps: 24 });
	if (at === 0) {
		const notes = [chord[0], chord[0] + 1, chord[2]];
		events.push({ kind: 'choir', notes, steps: STEPS_PER_BAR * 2 });
		events.push({ kind: 'drone', note: root, steps: STEPS_PER_BAR * 2 });
	}
	events.push(...lead('box', 'locrian', step, 4, 81));
	// out of step with the chords and with each other, so that it never comes round the same
	if (step % 80 === 48) events.push({ kind: 'swell', note: chord[0] + 12, steps: 16 });
	if (step % 112 === 72) events.push({ kind: 'scrape', note: root + 36 });
	if (step % 144 === 120) events.push({ kind: 'shriek', note: 87, steps: 28 });
	return events;
};

/**
 * What sounds on sixteenth `step` of the piece (counting from its start), in `scene`; in the
 * arcade, on jukebox track `track` (`jukebox.ts`).
 */
export const stepEvents = (
	step: number,
	scene: Scene,
	track = 1,
	state: BandState = {}
): GrooveEvent[] => {
	switch (scene) {
		case 'arcade':
			return trackEvents(step, track);
		case 'calm':
			return wonderEvents(step);
		case 'falter':
			return turnEvents(step);
		case 'chase':
			return chaseEvents(step, state);
		case 'eerie':
			return eerieEvents(step);
		case 'horror':
			return horrorEvents(step);
		// the dive: the groove plays on while it fades
		case 'groove':
			return state.scanning ? scanEvents(step) : grooveEvents(step);
		case 'warp':
			return grooveEvents(step);
	}
};

/** Whether the score's stray sounds (bells, swells, whispers, thunder) may play in a scene. */
export const STRAYS: Record<Scene, boolean> = {
	groove: false,
	warp: false,
	calm: false,
	falter: false,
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
	calm: { groove: 0.8, score: 0, ambience: 0, brightness: 1 },
	falter: { groove: 1, score: 0, ambience: 0.2, brightness: 0.9 },
	chase: { groove: 1, score: 0, ambience: 0.2, brightness: 1 },
	eerie: { groove: 0.6, score: 0.35, ambience: 0.35, brightness: 0.5 },
	horror: { groove: 0.65, score: 0.55, ambience: 0.7, brightness: 0.75 },
	// indoors: the jukebox, warm and close, and the rain only through the glass
	arcade: { groove: 0.65, score: 0, ambience: 0.15, brightness: 0.85 }
};
