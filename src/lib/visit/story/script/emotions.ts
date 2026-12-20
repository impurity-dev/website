/** How each speaker feels at each moment of the opening and after it. Data, for the face. */
import type { Emotion } from '#lib/kit/face';
import { BEATS, TIPS, type BeatId, type Speaker } from './story-script';

export const BEAT_EMOTION: Record<BeatId, Emotion> = {
    ride: 'calm',
    platform: 'calm',
    roam: 'curious',
    arcade: 'calm',
    leave: 'curious',
    stare: 'uneasy',
    stir: 'uneasy',
    notice: 'glitch',
    seen: 'alarmed',
    turned: 'afraid',
    chase1: 'alarmed',
    chase2: 'alarmed',
    chase3: 'determined',
    chase4: 'determined',
    chase5: 'afraid',
    chase6: 'afraid',
    chase7: 'determined',
    cliff: 'alarmed',
    fall: 'afraid',
    through: 'relieved',
    safe: 'relieved',
    crew: 'calm',
    signal: 'curious',
    round: 'determined',
    drone: 'uneasy',
    phrase: 'determined',
    ghost: 'curious',
    rules: 'determined',
    valgrind: 'alarmed',
    flee1: 'afraid',
    flee2: 'determined',
    flee3: 'alarmed',
    arrived: 'relieved'
};

/** The crew's tips, once the opening is over. */
const TIP_EMOTION: Record<keyof typeof TIPS, Emotion> = {
    realm: 'curious',
    home: 'relieved',
    rerouted: 'curious',
    stirring: 'uneasy',
    intercept: 'alarmed',
    evaded: 'relieved',
    seen: 'alarmed',
    traced: 'afraid'
};

/** What `who` feels as they say `text`, during `beat` (none: after the opening). */
export const emotionOf = (who: Speaker, text: string, beat: BeatId | undefined): Emotion => {
    // WINSLOW with something else's hand in him
    if (who === 'overrun') return 'glitch';
    // the Watcher does not feel: it looks
    if (who === 'watcher') return 'angry';
    if (beat) return BEAT_EMOTION[beat];
    const tip = (Object.keys(TIPS) as (keyof typeof TIPS)[]).find((id) => TIPS[id].text === text);
    return tip ? TIP_EMOTION[tip] : 'calm';
};

/** How far something else has hold of WINSLOW, beat by beat: it creeps, then takes him at `notice`. */
const CORRUPTION: Partial<Record<BeatId, number>> = {
    ride: 0,
    platform: 0.1,
    roam: 0.2,
    arcade: 0.2,
    leave: 0.35,
    stare: 0.5,
    stir: 0.7,
    notice: 1
};

export const corruptionOf = (who: Speaker, beat: BeatId | undefined): number => ((who === 'butler' || who === 'overrun') && beat ? (CORRUPTION[beat] ?? 0) : 0);

/** WINSLOW is killed as his last line is typed, at `notice`: how far he has come apart (0 to 1). */
export const dyingOf = (who: Speaker, beat: BeatId | undefined, typed: number, length: number) =>
    who === 'overrun' && beat === 'notice' && length > 0 ? Math.min(1, typed / length) : 0;

/**
 * VESPER and ORIN speak before the crew has been met (VESPER introduces herself at `safe`): the
 * visitor does not know them yet, so their icon is a mystery. Everything before `safe` in the
 * opening's order counts, so the crew's words in the run are `???` too.
 */
export const unmet = (who: Speaker, beat: BeatId | undefined): boolean =>
    (who === 'vesper' || who === 'orin') && beat !== undefined && BEATS.findIndex((b) => b.id === beat) < BEATS.findIndex((b) => b.id === 'safe');
