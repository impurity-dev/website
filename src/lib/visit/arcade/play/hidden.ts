/**
 * Everything in FOUR NINES that carries a hidden message (docs/TUTORIAL.md 5.2): what it is on the
 * surface, what it hides, how it is encoded, and a way to decode it from the thing itself, so a
 * test can prove each one is really there. Nothing here is said plainly where a visitor reads
 * in passing; looking twice at a thing (`look` it again) gives its `second` line, a little odder,
 * never an explanation, and the floor tells the world it was noticed (`arcade.noticed`).
 *
 * The vocabulary: I SEE YOU, ICU, FACE, STAY, SMILE, WE KEEP COPIES, 11408, 9999, the ring and
 * dot of the eye. Never about the owner, never a scare.
 */
import { EERIE_LINE, JUKEBOX, MORSE_LOOP, readMorse, SAMPLE_RATE, stepAfter, stepOf, STEPS_PER_BAR, trackEvents } from '#lib/kit/audio';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/** The initials down the high score board, a row each: read across, WE KEEP COPIES. */
export const SCORE_INITIALS = ['WEK', 'EEP', 'COP', 'IES'] as const;

/** The save still on DEEP STACK (`ls -a` at the row): nobody's name, an age that is the iris service's uptime. */
export const SAVE_TEXT = ['DEEP STACK  ·  SLOT 1', 'PLAYER: ', 'SAVED: 11408 DAYS AGO', 'CONTINUE? Y/N'] as const;

/** QUORUM's attract card: its capitals spell STAY. */
export const QUORUM_CARD = 'Seats for three. Two agree, the gate holds. All three, it opens. Your vote decides.';

/** How QUORUM's third lamp blinks while nobody plays: ICU in Morse (the shader's `QUORUM_BLINK`). */
export const QUORUM_BLINK = 'ICU';

/** RAINLINE's high score table, on its attract screen (the shader draws it). */
export const RAINLINE_SCORES = [
    { name: 'I', score: 9999 },
    { name: 'C', score: 8812 },
    { name: 'U', score: 7703 }
] as const;

export type Hidden = {
    id: string;
    /** The thing it hides in (what is looked at twice). */
    thing: string;
    /** What anyone sees or hears. */
    surface: string;
    /** What it hides. */
    message: string;
    encoding: 'acrostic' | 'notes' | 'morse' | 'tempo' | 'reversed' | 'capitals' | 'initials' | 'detail';
    /** What it decodes to, read from the thing itself (none: it hides in a picture, not words). */
    decode?: () => string;
    /** Looking twice: a slightly odder line. */
    second?: string;
};

const track = (title: string) => JUKEBOX.find((t) => t.title === title)!;
const n = (title: string) => JUKEBOX.indexOf(track(title)) + 1;
const digits = (line: string) => line.match(/\d{4,}/)?.[0] ?? '';

export const HIDDEN: readonly Hidden[] = [
    {
        id: 'tracklist',
        thing: 'jukebox',
        surface: 'seven synthwave tracks on the jukebox',
        message: 'I SEE YOU',
        encoding: 'acrostic',
        decode: () => JUKEBOX.map((t) => t.title[0]).join(''),
        second: 'someone has gone over the first letter of every title in pen.'
    },
    {
        id: 'hook',
        thing: 'static-bloom',
        surface: 'the hook of Static Bloom',
        message: 'FACE',
        encoding: 'notes',
        decode: () =>
            (track('Static Bloom').hook ?? [])
                .filter((note) => note >= 0)
                .map((note) => NOTE_NAMES[note % 12])
                .join('')
    },
    {
        id: 'hats',
        thing: 'echo-park',
        surface: 'the open hats of Echo Park 2084',
        message: 'I SEE YOU',
        encoding: 'morse',
        decode: () => {
            const steps = MORSE_LOOP * STEPS_PER_BAR;
            const open = Array.from({ length: steps }, (_, step) => !!trackEvents(step, n('Echo Park 2084')).find((e) => e.kind === 'hat' && e.open));
            // the Morse is the start of the loop, up to the first silence longer than a word's gap
            const end = open.findIndex((on, i) => !on && open.slice(i, i + 12).every((u) => !u));
            return readMorse(open.slice(0, end));
        }
    },
    {
        id: 'tempo',
        thing: 'overdrive-heart',
        surface: 'the tempo of Overdrive Heart',
        message: '11408',
        encoding: 'tempo',
        decode: () => String(Math.round((60 / stepOf(n('Overdrive Heart')) / 4) * 100))
    },
    {
        id: 'tail',
        thing: 'overdrive-heart',
        surface: 'the loop of Overdrive Heart',
        message: '9999',
        encoding: 'tempo',
        decode: () => {
            // how much longer its four bars run than four bars, in samples
            const loop = STEPS_PER_BAR * 4;
            const steps = Array.from({ length: loop }, (_, s) => stepAfter(n('Overdrive Heart'), s));
            const extra = steps.reduce((a, b) => a + b, 0) - loop * stepOf(n('Overdrive Heart'));
            return String(Math.round(extra * SAMPLE_RATE));
        }
    },
    {
        id: 'reversed',
        thing: 'underpass',
        surface: 'a quiet line under the pads at the end of Underpass',
        message: EERIE_LINE.join(' '),
        encoding: 'reversed',
        decode: () => [...(track('Underpass').ghost ?? [])].reverse().join(' ')
    },
    {
        id: 'spikes',
        thing: 'packet-run',
        surface: 'the lag spikes on PACKET RUN’s wires',
        message: 'the ring and dot',
        encoding: 'detail',
        second: 'the lag spikes on the wires make a shape, if you take them all in at once.'
    },
    {
        id: 'quorum-blink',
        thing: 'quorum',
        surface: 'QUORUM’s third lamp, blinking while nobody plays',
        message: 'ICU',
        encoding: 'morse',
        decode: () => QUORUM_BLINK,
        second: 'while nobody plays, the third lamp blinks a little rhythm: short short, long short long short, short short long.'
    },
    {
        id: 'quorum-card',
        thing: 'quorum',
        surface: 'QUORUM’s attract card',
        message: 'STAY',
        encoding: 'capitals',
        decode: () => QUORUM_CARD.replace(/[^A-Z]/g, '')
    },
    {
        id: 'rainline-names',
        thing: 'rainline',
        surface: 'RAINLINE’s high score table',
        message: 'ICU',
        encoding: 'initials',
        decode: () => RAINLINE_SCORES.map((s) => s.name).join(''),
        second: 'its attract screen shows the high scores now and then: three names, a letter each.'
    },
    {
        id: 'scores-initials',
        thing: 'scores',
        surface: 'the initials down the high score board',
        message: 'WE KEEP COPIES',
        encoding: 'initials',
        decode: () => SCORE_INITIALS.join(''),
        second: 'the initials run on from one row into the next, if you read them across.'
    },
    {
        id: 'deep-stack',
        thing: 'deep-stack',
        surface: 'a dead cabinet with a note on it',
        message: '11408',
        encoding: 'detail',
        decode: () => SAVE_TEXT.join(' ').match(/\d{5}/)?.[0] ?? '',
        second: 'under the first note, an older one: UNPLUGGED. IT KEPT SAVING GAMES NOBODY HAD PLAYED.'
    },
    {
        id: 'claw-pile',
        thing: 'claw',
        surface: 'the prizes in the claw machine',
        message: 'I SEE YOU',
        encoding: 'detail',
        second: 'every prize in the pile is turned to face the glass. your side of it.'
    },
    {
        id: 'keychain',
        thing: 'keychain',
        surface: 'a FOUR NINES keychain',
        message: '11408',
        encoding: 'detail',
        decode() {
            return digits(this.second!);
        },
        second: 'a serial on the back of the ring: 11408. the dot in the middle is glossier than the rest.'
    },
    {
        id: 'figure',
        thing: 'figure',
        surface: 'a capsule-toy cyber-runner, one of six',
        message: 'FACE',
        encoding: 'detail',
        second: 'you turn it in your fingers. the coat is the one you came in. the face, near enough.'
    },
    {
        id: 'globe',
        thing: 'globe',
        surface: 'a snow globe of the street',
        message: 'I SEE YOU',
        encoding: 'detail',
        second: 'a tiny figure stands in the street inside it, just where you came in.'
    },
    {
        id: 'stickers',
        thing: 'stickers',
        surface: 'a sheet of SMILE! stickers',
        message: '9999',
        encoding: 'detail',
        decode() {
            return digits(this.second!);
        },
        second: 'every face on the sheet looks toward the same corner. printed along the edge: 9999.'
    },
    {
        id: 'shirt',
        thing: 'shirt',
        surface: 'a FOUR NINES t-shirt',
        message: 'FACE',
        encoding: 'detail',
        decode() {
            return this.second!.match(/FACE/)?.[0] ?? '';
        },
        second: 'the care label: WASH COLD. DO NOT TUMBLE. DO NOT ENROL FACE.'
    },
    {
        id: 'strip',
        thing: 'strip',
        surface: 'your photo strip',
        message: 'WE KEEP COPIES',
        encoding: 'detail',
        second: 'there are five frames, not four. in the fifth the stool is empty: taken before you sat down.'
    },
    {
        id: 'prize-bag',
        thing: 'prizes',
        surface: 'the prize bags on the counter',
        message: 'WE KEEP COPIES',
        encoding: 'detail',
        second: 'a stack of prize bags beside them, FOUR NINES in neon pink. the fine print: ALL PURCHASES KEPT.'
    }
];

/** What hides in a thing, if anything does, for a second look. */
export const hiddenIn = (thing: string) => HIDDEN.find((h) => h.thing === thing && h.second);
