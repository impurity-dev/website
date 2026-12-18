import { wrap } from '#lib/engine/shared/ease';
/**
 * The one song of the whole world: a tune and four chords in A, original to this project.
 * Every mood of the visit, the jukebox's tracks included, is an arrangement of it: the same
 * tune in another mode, at another pace, on other voices. Pure.
 */

/** Semitones over A of each degree. The darker the mood, the more of them are flattened. */
export const MODES = {
    major: [0, 2, 4, 5, 7, 9, 11],
    minor: [0, 2, 3, 5, 7, 8, 10],
    harmonic: [0, 2, 3, 5, 7, 8, 11],
    phrygian: [0, 1, 3, 5, 7, 8, 10],
    locrian: [0, 1, 3, 5, 6, 8, 10]
} as const;
export type Mode = keyof typeof MODES;

/** The degree each of the four bars is built on: in A minor, Am, F, Dm, Em. */
export const PROGRESSION = [0, 5, 3, 4] as const;

/** The tune: degrees over A, eight eighths a bar (-: hold). It opens on a leap of a fifth. */
const _ = undefined;
export const MOTIF: readonly (number | undefined)[] = [...[0, _, 4, _, _, 3, 2, _], ...[5, _, 4, _, 2, _, _, _], ...[3, _, 7, _, _, 6, 5, _], ...[4, _, _, _, 1, _, _, _]];

/** The MIDI note of degree `d` of `mode`, counting from the A at `base`. */
export const degree = (mode: Mode, d: number, base: number) => base + 12 * Math.floor(d / 7) + MODES[mode][wrap(d, 7)];

/** Bar `i` of the four in `mode`: the bass's root, and the triad two octaves over it. */
export const barIn = (mode: Mode, i: number) => {
    const on = PROGRESSION[wrap(i, PROGRESSION.length)];
    // all but the home chord sit under it
    const chord = [0, 2, 4].map((third) => degree(mode, on + third, on ? 45 : 57));
    return { root: chord[0] - 24, chord };
};

/**
 * The tune's note on sixteenth `step`, if one starts there, with each of its eighths lasting
 * `2 * stretch` sixteenths; and how many sixteenths it holds.
 */
export const themeAt = (mode: Mode, step: number, stretch = 1, base = 69) => {
    const eighth = 2 * stretch;
    if (wrap(step, eighth)) return;
    const at = wrap(step / eighth, MOTIF.length);
    const on = MOTIF[at];
    if (on === undefined) return;
    let held = 1;
    while (held < MOTIF.length && MOTIF[wrap(at + held, MOTIF.length)] === undefined) held++;
    return { note: degree(mode, on, base), steps: held * eighth };
};
