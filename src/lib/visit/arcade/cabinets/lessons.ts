/**
 * The arcade's six lessons, one at a time from the attendant over the speakers. Each is a
 * puzzle (`kit/puzzle`): its steps say what the room must look like, never which keys to press,
 * so any way that gets there counts, and the last step is the goal. Each has a hint ladder that
 * ends in the exact line. A lesson done out of turn still counts.
 *
 * FOUR NINES runs as one small distributed system, every cabinet a node, and each lesson works a part
 * of it: done, it leaks a ticket printed with a fact of the owner's (`facts.ts`). The tickets are
 * approvals for the counter's grant of root (sudo), carried into the chase in the power glove.
 *
 * The attendant is VESPER in disguise, getting a new arrival ready for what is coming without
 * saying why. Nothing here names what watches, or says plainly that anyone is watched.
 *
 * Pure: what has been done in the room in (`Progress`), which lessons are cleared out.
 */
import type { PuzzleSpec, Step } from '#lib/kit/puzzle';
import type { Floor } from '#lib/visit/arcade/play/arcade-acts';
import { PRIZES, type Spot } from '#lib/visit/arcade/room/room';

/** What the lessons judge: what has been done in the room so far. */
export type Progress = {
    spot: Spot;
    /** Every spot walked to (a walk once made stays made, so it is never asked for twice). */
    visited: readonly Spot[];
    listed: boolean;
    /** Things read and looked at, cabinets played. */
    read: readonly string[];
    looked: readonly string[];
    played: readonly string[];
    /** A cabinet played from a line Tab finished or Up brought back. */
    helped: boolean;
    /** QUORUM's vote joined (answered or skipped). */
    joined: boolean;
    /** Shell words used, and where (`whoami@booth`). */
    asked: readonly string[];
    floor: Floor;
};

export const LESSON_IDS = ['look', 'scores', 'aisle', 'quorum', 'prize', 'booth'] as const;
export type LessonId = (typeof LESSON_IDS)[number];

/** A step of a lesson, and the very line that goes on from where you are (lit up once hinted). */
type LessonStep = Step<Progress> & { line: (progress: Progress) => string };

export type Lesson = Omit<PuzzleSpec<Progress>, 'steps'> & {
    steps: readonly LessonStep[];
    id: LessonId;
    /** What the attendant says as it is done, a ticket printing. */
    cleared: string;
};

/** `line` once you are at `spot`; until then, the walk there. */
const at =
    (spot: Spot, line: string) =>
    (p: Progress): string =>
        p.spot === spot ? line : `cd ${spot}`;

const holdsPrize = (p: Progress) => p.floor.carried.some((c) => PRIZES.some((z) => z.id === c));

export const LESSONS: readonly Lesson[] = [
    {
        id: 'look',
        title: 'Look around',
        steps: [
            {
                id: 'list',
                line: () => 'ls',
                done: (p) => p.listed || p.looked.length > 0,
                say: 'Welcome to FOUR NINES. Free play tonight. Every cabinet hums on the one wire, and it hears you: ls shows what is here.',
                hints: ['ls shows what is at the spot you are standing at.', 'type: ls']
            },
            {
                id: 'look',
                line: () => 'look doors',
                done: (p) => p.looked.length > 0,
                say: 'Something here looked back at you. Look at it.',
                hints: ['look <thing> turns your head to a thing and says what it is.', 'type: look doors']
            }
        ],
        cleared: 'Eyes open. Keep them that way. Ticket.'
    },
    {
        id: 'scores',
        title: 'The high scores',
        steps: [
            {
                id: 'walk',
                line: () => 'cd wall',
                done: (p) => p.visited.includes('wall') || p.read.includes('scores'),
                say: 'The high score wall is where it keeps its numbers. Every name stops short. Walk over: cd wall.',
                hints: ['cd walks you to another spot.', 'type: cd wall']
            },
            {
                id: 'read',
                line: at('wall', 'cat scores'),
                done: (p) => p.read.includes('scores'),
                say: 'Read the board: cat reads what is written on a thing.',
                hints: ['cat <thing> reads what is written on it.', 'type: cat scores']
            }
        ],
        cleared: 'Years of nights on call, and the board still has room. Ticket.'
    },
    {
        id: 'aisle',
        title: 'The aisle',
        steps: [
            {
                id: 'walk',
                line: () => 'cd row',
                done: (p) => p.visited.includes('row') || p.helped,
                say: 'The cabinets wait down the row, lit for no one: cd row.',
                hints: ['cd row walks you to the cabinets.', 'type: cd row']
            },
            {
                id: 'play',
                line: at('row', 'play packet-run'),
                done: (p) => p.helped,
                say: 'Play one, but let the machine do your typing: start a word and press Tab, or press Up for a line you typed before.',
                hints: ['Tab finishes a word you have started. Up brings back what you typed before.', 'type: play pa, press Tab, then Enter']
            }
        ],
        cleared: 'Lazy fingers are fast fingers. You will want speed soon. Ticket.'
    },
    {
        id: 'quorum',
        title: 'QUORUM’s vote',
        steps: [
            {
                id: 'walk',
                line: () => 'cd row',
                done: (p) => p.visited.includes('row') || p.joined,
                say: 'QUORUM is on the row: nothing happens until most of us agree. cd row.',
                hints: ['cd row walks you to the cabinets.', 'type: cd row']
            },
            {
                id: 'join',
                line: at('row', 'play quorum'),
                done: (p) => p.joined,
                say: 'QUORUM is a vote short, and it has waited a long time. Play it, and type what it asks for. Or skip: it will not mind.',
                hints: ['play quorum, then type the phrase it shows. skip lets it go.', 'type: play quorum']
            }
        ],
        cleared: 'Something asks, you answer or you skip, and the system carries on either way. It will not forget. Ticket.'
    },
    {
        id: 'prize',
        title: 'A prize',
        steps: [
            {
                id: 'token',
                line: at('change', 'use changer'),
                done: (p) => p.floor.tokens > 0 || holdsPrize(p) || !!p.floor.chute,
                say: 'The claw wants tokens, and the change machine gives them away tonight, no questions: cd change.',
                hints: ['use the change machine, then take what it drops.', 'type: cd change, then use changer, then take token']
            },
            {
                id: 'prize',
                line: at('claw', 'use claw'),
                done: holdsPrize,
                say: 'Now the claw: use it, and take what it drops. It never wins the first go: retry.',
                hints: ['use claw, at the claw. Then take prize.', 'type: cd claw, then use claw']
            }
        ],
        cleared: 'Failed once, and it let you try again. Hold on to that. Ticket.'
    },
    {
        id: 'booth',
        title: 'Who you are',
        steps: [
            {
                id: 'whoami',
                line: at('booth', 'whoami'),
                done: (p) => p.asked.includes('whoami@booth'),
                say: 'Last one. Step into the photo booth and ask who you are: whoami. Answer slowly.',
                hints: ['cd booth, then ask the shell who you are.', 'type: cd booth, then whoami']
            },
            {
                id: 'strip',
                line: at('booth', 'use booth'),
                done: (p) => p.asked.includes('whoami@booth') && p.floor.carried.includes('strip'),
                say: 'Now the photo: use the booth, then take the strip.',
                hints: ['use booth prints a strip. take strip picks it up.', 'type: use booth']
            }
        ],
        cleared:
            'That is you, on paper, four frames. Keep it. That is all six. Feed your tickets into the slot at the counter: the glove takes what they buy, and you will want it.'
    }
];

/** Whether a lesson's goal (its last step) has been reached. */
export const learned = (lesson: Lesson, progress: Progress) => lesson.steps.at(-1)!.done(progress);
