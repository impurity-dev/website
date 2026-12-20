/**
 * The Watcher in the Rain, in its own words (owner, 2026-12-05: much more sinister, Lovecraftian):
 * something vast and old that the city's voxels come alive for, never fully seen. What it
 * whispers when it catches you is in here. It guards what is "his", and asks what you want with
 * it: at the very end, it is the owner, and the intruder only ever wanted to hire him, so
 * nothing here may make that reveal impossible. Pure.
 */

/** Its name, whenever it is named. */
export const WATCHER_NAME = 'the Watcher in the Rain';

/** What it whispers when it has caught you, one each time. */
export const WHISPERS: readonly string[] = [
    'I have counted every drop of this rain. One of them is you.',
    'These are his. Every line of them. What do you want with them?',
    'They all come for him, sooner or later. You are later.',
    'Hold still. I only want to look at you. I always only want to look.',
    'I was here before this city. I will be here when it has forgotten you.',
    'Every window in this city is one I look out of.',
    'You smell of offers. Of letters nobody answered.',
    'I know the shape of you. I keep it, with all the others.'
];

/** The whisper for the `n`th time it catches you: the same for the same `n`. */
export const whisper = (n: number) => WHISPERS[((n % WHISPERS.length) + WHISPERS.length) % WHISPERS.length];

/**
 * What it says, laughing or remarking, each time it hits you (owner, 2026-12-09). Never names
 * itself, and never says what it wants beyond looking.
 */
export const JEERS: readonly string[] = [
    'Ha. Ha ha ha.',
    'Ahahaha. There. Did that hurt?',
    'I felt that. So did you.',
    'Hehehe... again. Do that again.',
    'Careful. Signal is a small thing to spend.',
    'Every drop that lands on you is one I counted.',
    'Mm. A little more of you is mine now.',
    'Hahaha. Run. It is better when you run.',
    'Closer. You are always closer.',
    'Oh, little one. You are so loud.'
];

/** The jeer for the `n`th hit: the same for the same `n`, and round again after the last. */
export const jeer = (n: number) => JEERS[((n % JEERS.length) + JEERS.length) % JEERS.length];

/** What the shell says as it acts, in place of plain status lines. */
export const SAYS = {
    stirring: 'warning: something vast turns over, out in the rain.',
    evaded: (gain: number) => `it looks through you, and past. signal +${gain}`,
    escaped: 'you get out of its way. it does not hurry.',
    seen: (loss: number) => `it saw you. it has seen you before. signal -${loss}`,
    traced: 'TRACED. it has your name now. it keeps everything it sees.'
} as const;
