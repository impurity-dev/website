/**
 * The tells (docs/TUTORIAL.md 5.1): moments in FOUR NINES that are a little too knowing, each seen
 * once in a visit, at most one while a lesson is on offer, growing from easy to miss to hard to
 * miss in the order the lessons bring you to them. Each is told to the world as
 * `arcade.glimpsed`, and the world, the sound and the log answer it. Looking again at what it
 * touched gives an `after` line.
 *
 * Never named, never plain: nothing says what watches, or that anyone is watched.
 * Pure: a moment in, whether it sets a tell off and what is said.
 */
import type { LessonId } from '#lib/visit/arcade/cabinets/lessons';
import type { Spot } from '#lib/visit/arcade/room/room';

export const TELLS = ['scores', 'demo', 'quorum', 'claw', 'photo', 'receipt'] as const;
export type Tell = (typeof TELLS)[number];

/** A line just heard on the floor: its words, where you stand after it, and whether you walked. */
export type Moment = { name: string; args: readonly string[]; spot: Spot; walked: boolean };

export type TellDef = {
    id: Tell;
    /** The lesson it comes with: never before that lesson is on offer, so they escalate. */
    lesson: LessonId | 'done';
    /** Whether this moment sets it off. */
    when: (moment: Moment) => boolean;
    /** What the log shows as it happens (`alias`: the visitor's, in capitals). */
    lines: (alias: string) => string[];
    /** Looking at `thing` afterwards adds `line`. */
    after?: { thing: string; line: string };
};

const walkedTo = (spot: Spot) => (m: Moment) => m.walked && m.spot === spot;

export const TELL_DEFS: readonly TellDef[] = [
    {
        id: 'scores',
        lesson: 'scores',
        when: (m) => m.name === 'cat' && m.args[0] === 'scores',
        lines: (alias) => [`0. ${alias}  9999  30 FEB`, 'the top row flickers out, as if read.'],
        after: { thing: 'scores', line: 'there is a blank row at the very top.' }
    },
    {
        id: 'demo',
        lesson: 'aisle',
        when: (m) => m.name === 'play' && m.args[0] === 'packet-run',
        lines: () => ['the picture jumps, once, like a blink.'],
        after: { thing: 'packet-run', line: 'it runs clean now. too clean.' }
    },
    {
        id: 'quorum',
        lesson: 'quorum',
        when: (m) => m.name === 'play' && m.args[0] === 'quorum',
        lines: () => ['the third lamp is already lit before the demo starts. then it is not.']
    },
    {
        id: 'claw',
        lesson: 'prize',
        when: walkedTo('claw'),
        lines: () => ['the claw has drifted to the front of the case, your side of it. you did not see it move.'],
        after: { thing: 'claw', line: 'the claw is back in the middle, where it was. was it?' }
    },
    {
        id: 'photo',
        lesson: 'booth',
        when: walkedTo('booth'),
        lines: () => ['behind the half-drawn curtain the booth’s flash goes off. nobody is in there.'],
        after: {
            thing: 'samples',
            line: 'the newest strip shows this spot, from inside the booth. nobody in it.'
        }
    },
    {
        id: 'receipt',
        lesson: 'done',
        when: walkedTo('counter'),
        lines: (alias) => ['the printer on the counter chatters and pushes out a receipt.', `FOUR NINES · ALWAYS OPEN · 1 VISIT · ${alias} · KEPT`, 'you have not bought anything.']
    }
];

/** What a tell does, by its name. */
export const tellDef = (tell: Tell) => TELL_DEFS.find((t) => t.id === tell)!;
