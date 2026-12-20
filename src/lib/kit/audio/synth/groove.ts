/**
 * The soundtrack: the one song (`theme.ts`), arranged for each mood of the visit. Pure: a
 * step in, what sounds on it out.
 *
 *   groove  the break-in: drum and bass, a hacking track; builds and drops, held while you are scanned
 *   warp    the dive: the groove fading under the rush
 *   calm    the train and the street: the tune in A major on bells, over a light steady beat
 *   falter  something notices: the same beat turned minor, building bar by bar
 *   chase   hunted down the street: the break-in's drop again, faster, its second degree flat
 *   eerie   the safehouse: no drums, the tune at quarter pace on glass
 *   horror  after it: no beat at all; a choir, a drone and a broken music box
 *   arcade  the jukebox: the tune in chiptune (`jukebox.ts`)
 */

import { trackEvents } from '#lib/kit/audio/beds/jukebox';
import { morseUnits } from './morse';
import { barIn, themeAt, type Mode } from '#lib/kit/audio/beds/theme';
import { wrap } from '#lib/engine/math/ease';

/** What the soundtrack is doing. */
export type Arrangement = 'groove' | 'warp' | 'calm' | 'falter' | 'chase' | 'eerie' | 'horror' | 'arcade';

export const TEMPO = 100;
/** Seconds a sixteenth note lasts. */
export const STEP = 60 / TEMPO / 4;
export const STEPS_PER_BAR = 16;

/**
 * Beats a minute in each arrangement. The break-in is drum and bass (owner, 2026-12-10); the train
 * to the turn keep one pace, so they join without a seam; the chase faster; the horror slow. The
 * jukebox keeps `TEMPO` and its tracks' own.
 */
export const TEMPOS: Record<Arrangement, number> = {
    groove: 174,
    warp: 174,
    calm: 118,
    falter: 118,
    chase: 136,
    eerie: 100,
    horror: 72,
    arcade: TEMPO
};
/** Seconds a sixteenth lasts in `arrangement`. */
export const stepSeconds = (arrangement: Arrangement) => 60 / TEMPOS[arrangement] / 4;

/** How bad each arrangement is: going up is announced, and lands with a hit. */
export const DREAD: Record<Arrangement, number> = {
    groove: 0,
    warp: 0,
    arcade: 0,
    calm: 0,
    falter: 1,
    eerie: 1,
    chase: 2,
    horror: 3
};

type Voice = 'saw' | 'chip' | 'bell' | 'glass' | 'box';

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
    /** `reese`: two detuned saws through a low-pass instead of the square, 0..1 how gritty. */
    | {
          kind: 'bass';
          note: number;
          accent: boolean;
          steps?: number;
          chip?: boolean;
          reese?: number;
      }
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
    /** The break-in's identity scan is running: the music is a machine booting, soft. */
    scanning?: boolean;
    /** How hard the chase drives, 0 (its first legs) to 1 (its last). */
    drive?: number;
    /** In the air off the roof onto the falling train: the music drops out. */
    hush?: boolean;
    /** The visitor's alias, which the break-in's open hats tap in Morse. */
    alias?: string;
};

/** The words the break-in's hats tap for `alias` (letters and digits only), if any. */
export const hackMorse = (alias: string | undefined) => {
    const words = alias?.replace(/[^a-z0-9]+/gi, ' ').trim();
    return words ? morseUnits(words) : undefined;
};

/**
 * Where the chase builds (`drive`): under `full`, the drop alone; from it, the drop and its full
 * half by turns; from `lead`, everything on it all the time, a lead over it and the kick doubled.
 */
export const DRIVE = { full: 0.3, lead: 0.65 } as const;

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

/** The scan: a machine coming up. A low hum of pad, a soft pulse, a thin arpeggio; no climb, no heart. */
const scanEvents = (step: number): GrooveEvent[] => {
    const { at, root, chord, tones } = place(step, 'minor', 1);
    const events: GrooveEvent[] = [];
    if (at % 8 === 0) events.push({ kind: 'bass', note: root, accent: false });
    if (at % 4 === 2) events.push({ kind: 'arp', note: tones[ARP[at / 2]] + 12, level: 0.35 });
    if (at === 0) events.push({ kind: 'pad', notes: chord, bright: 0.45 });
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
    if (peak) events.push({ kind: 'arp', note: tones[ARP_RUN[at]] + 12, level: at % 4 ? 0.55 : 0.8 });
    else if (at % 2 === 0) events.push({ kind: 'arp', note: tones[ARP[at / 2]] });
    for (const event of lead('saw', mode, step, 1)) events.push(peak ? { ...event, octave: true } : event);
    return events;
};

/** The last bar before something: a climb, a roll that swells, and toms falling into it. */
const fillEvents = (at: number): GrooveEvent[] => {
    if (at === 0) return [{ kind: 'riser', steps: STEPS_PER_BAR }];
    if (at >= 8 && at < 12) return [{ kind: 'snare', level: 0.4 + (at - 8) * 0.15 }];
    return at >= 12 ? [{ kind: 'tom', note: 52 - (at - 12) * 3 }] : [];
};

/** The two-step: kick on the first and the third of the bar's beats, snare on its second and fourth. */
const TWO_STEP = { kicks: [0, 10], snares: [4, 12], ghosts: [7, 15] } as const;

/**
 * The break-in: drum and bass, a hacking track (`BREAKIN`). The intro eases in on a sub and a
 * soft hat, the build brings the two-step and a climb, the drop is the full groove (a rolling
 * reese bass, a ghost snare, the tune), the peak adds grit and the arpeggio, and the open hats
 * tap the visitor's alias in Morse.
 */
const grooveEvents = (step: number, alias?: string): GrooveEvent[] => {
    const { at, root, chord, tones } = place(step, 'minor', 1);
    const { section, into } = sectionOf(Math.floor(step / STEPS_PER_BAR));
    const full = section === 'drop' || section === 'peak';
    const events: GrooveEvent[] = [];
    const bright = section === 'intro' ? 0.35 + into * 0.15 : section === 'rest' ? 0.6 : 1;
    if (at === 0) events.push({ kind: 'pad', notes: [...chord, chord[0] + 12], bright });
    const kick = (TWO_STEP.kicks as readonly number[]).includes(at);
    const snare = (TWO_STEP.snares as readonly number[]).includes(at);

    if (section === 'intro') {
        // no hit to open: the machine has just come on (the `boot` sound), and the music eases in
        if (at === 0) events.push({ kind: 'bass', note: root, accent: false, steps: 14 });
        if (into >= 2 && at === 0) events.push({ kind: 'kick' });
        if (at % 2 === 0 && (into >= 1 || at % 4 === 0)) events.push({ kind: 'hat', open: false, level: at % 4 === 2 ? 0.45 : 0.25 });
        if (at % 4 === 2 && into >= 2) events.push({ kind: 'arp', note: tones[ARP[at / 2]] + 12, level: 0.4, bright });
    } else if (section === 'build') {
        const last = into === BREAKIN.build - 1;
        if (kick && into >= 1 && !(last && at >= 8)) events.push({ kind: 'kick' });
        if (snare && into >= 2 && !last) events.push({ kind: 'snare' });
        if (into >= 2 || at % 2 === 0) events.push({ kind: 'hat', open: false, level: at % 4 === 2 ? 0.7 : 0.35 });
        if (at === 0 || (into >= 2 && at === 10)) events.push({ kind: 'bass', note: root, accent: true, steps: at === 0 ? 9 : 4 });
        if (at % 2 === 0 && into >= 1) events.push({ kind: 'arp', note: tones[ARP[at / 2]], bright: 0.5 + into / 6 });
        if (last) events.push(...fillEvents(at));
    } else if (full) {
        const peak = section === 'peak';
        if (into === 0 && at === 0) events.push(peak ? { kind: 'crash' } : { kind: 'impact' }, { kind: 'kick' });
        else if (kick) events.push({ kind: 'kick' });
        if (snare) events.push({ kind: 'snare' }, ...(peak ? [{ kind: 'clap' } as const] : []));
        if ((TWO_STEP.ghosts as readonly number[]).includes(at)) events.push({ kind: 'snare', level: 0.22 });
        // every sixteenth, the open ones tapping the alias where there is one
        const morse = hackMorse(alias);
        const heard = (section === 'peak' ? BREAKIN.drop / 2 : 0) * STEPS_PER_BAR + into * STEPS_PER_BAR + at;
        const open = morse && heard < morse.length + STEPS_PER_BAR ? (morse[heard] ?? false) : at === 6 || at === 14;
        events.push({ kind: 'hat', open, level: open ? 0.8 : at % 2 ? 0.3 : 0.5 });
        // the reese rolls with the kicks: long on the downbeat, short on the second, a flick up at the end
        const grit = peak ? 1 : 0.5;
        if (at === 0) events.push({ kind: 'bass', note: root, accent: true, steps: 9, reese: grit });
        if (at === 10) events.push({ kind: 'bass', note: root, accent: false, steps: 4, reese: grit });
        if (at === 14) events.push({ kind: 'bass', note: root + 12, accent: true, steps: 2, reese: grit });
        if (peak) events.push({ kind: 'arp', note: tones[ARP_RUN[at]] + 12, level: at % 4 ? 0.45 : 0.7 });
        else if (at % 2 === 0) events.push({ kind: 'arp', note: tones[ARP[at / 2]], level: 0.7 });
        for (const event of lead('saw', 'minor', step, 1)) events.push(peak ? { ...event, octave: true } : event);
    } else {
        // the breakdown: the tune alone over the sub, a hat ticking, then the climb back
        if (at === 0) events.push({ kind: 'bass', note: root, accent: true, steps: 14 });
        if (at % 4 === 0) events.push({ kind: 'arp', note: tones[ARP[at / 2]] + 12, level: 0.5 });
        if (at % 4 === 2) events.push({ kind: 'hat', open: false, level: 0.3 });
        events.push(...lead('saw', 'minor', step, 1));
        if (into === BREAKIN.rest - 1 && at === 0) events.push({ kind: 'riser', steps: STEPS_PER_BAR });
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
    if (bar >= 2 || at % 2 === 0) events.push({ kind: 'bass', note: bar >= 2 ? root : 33, accent: at % 4 === 0 });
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
const chaseEvents = (step: number, { drive = 0.5, hush = false }: BandState = {}): GrooveEvent[] => {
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
 * What sounds on sixteenth `step` of the piece (counting from its start), in `arrangement`; in the
 * arcade, on jukebox track `track` (`jukebox.ts`).
 */
export const stepEvents = (step: number, arrangement: Arrangement, track = 1, state: BandState = {}): GrooveEvent[] => {
    switch (arrangement) {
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
            return state.scanning ? scanEvents(step) : grooveEvents(step, state.alias);
        case 'warp':
            return grooveEvents(step, state.alias);
    }
};

/** Whether the score's stray sounds (bells, swells, whispers, thunder) may play in a arrangement. */
export const STRAYS: Record<Arrangement, boolean> = {
    groove: false,
    warp: false,
    calm: false,
    falter: false,
    chase: false,
    eerie: true,
    horror: true,
    arcade: false
};

/** What a arrangement does to the levels: the groove's, the eerie score's, and how open the sound is. */
export const ARRANGEMENT_LEVELS: Record<Arrangement, { groove: number; score: number; ambience: number; brightness: number }> = {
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
    arcade: { groove: 0.8, score: 0, ambience: 0.15, brightness: 0.85 }
};
