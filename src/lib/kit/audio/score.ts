/**
 * The score, as data: an original piece that never repeats exactly. A low drone moves
 * between uneasy chords while single bell notes and dissonant swells drift over it.
 */

/** Equal temperament: MIDI note number to hertz. */
export const pitch = (note: number) => 440 * 2 ** ((note - 69) / 12);

/**
 * Chords over an A pedal (the song's key, `theme.ts`), each with a note that does not belong:
 * the flat second, the tritone, the major seventh against minor.
 */
export const CHORDS: readonly (readonly number[])[] = [
    [33, 40, 45, 48], // A minor, bare
    [33, 39, 45, 50], // with the tritone
    [33, 41, 46, 48], // flat second above the pedal
    [33, 40, 44, 48], // minor with a major seventh
    [31, 38, 45, 46] // the floor drops
];

/** Notes the bells may strike: A phrygian, plus the tritone. */
export const BELLS: readonly number[] = [69, 70, 72, 74, 75, 76, 77, 81, 82];

/** Seconds a chord holds; it moves sooner when things are tense. */
export const chordSeconds = (tension: number) => 16 - tension * 9;

/** The next chord: never the same one again, and home more often than not. */
export const nextChord = (current: number, random: () => number) => {
    if (current !== 0 && random() < 0.45) return 0;
    const others = CHORDS.map((_, i) => i).filter((i) => i !== current);
    return others[Math.floor(random() * others.length) % others.length];
};

export type ScoreEvent =
    { kind: 'bell'; note: number; pan: number } | { kind: 'swell'; note: number } | { kind: 'clank'; pan: number } | { kind: 'whisper'; pan: number } | { kind: 'thunder' };

/** Chance per second of each stray sound. */
export const odds = (tension: number): Record<ScoreEvent['kind'], number> => ({
    bell: 0.16 - tension * 0.08,
    swell: 0.035 + tension * 0.16,
    clank: 0.05,
    whisper: 0.022 + tension * 0.03,
    thunder: 0.03
});

/** The stray sounds that begin during one second of the piece. */
export const strays = (tension: number, random: () => number): ScoreEvent[] => {
    const events: ScoreEvent[] = [];
    const chance = odds(tension);
    const pan = () => random() * 1.6 - 0.8;
    const bell = () => BELLS[Math.floor(random() * BELLS.length) % BELLS.length];
    if (random() < chance.bell) events.push({ kind: 'bell', note: bell(), pan: pan() });
    // a swell sits a semitone off a bell note: it should sound wrong
    if (random() < chance.swell) events.push({ kind: 'swell', note: bell() - 13 });
    if (random() < chance.clank) events.push({ kind: 'clank', pan: pan() });
    if (random() < chance.whisper) events.push({ kind: 'whisper', pan: pan() });
    if (random() < chance.thunder) events.push({ kind: 'thunder' });
    return events;
};
