/** The beats of the opening, by id: what the story is at (its script is `visit/story/script/story-script.ts`). */
export type BeatId =
    | 'ride'
    | 'platform'
    | 'roam'
    | 'arcade'
    | 'leave'
    | 'stare'
    | 'stir'
    | 'notice'
    | 'seen'
    | 'turned'
    | 'chase1'
    | 'chase2'
    | 'chase3'
    | 'chase4'
    | 'chase5'
    | 'chase6'
    | 'chase7'
    | 'cliff'
    | 'fall'
    | 'through'
    | 'safe'
    | 'crew'
    | 'signal'
    | 'round'
    | 'drone'
    | 'phrase'
    | 'ghost'
    | 'rules'
    | 'valgrind'
    | 'flee1'
    | 'flee2'
    | 'flee3'
    | 'arrived';

/** The beats of the chase, from the mouth breaking out over the arcade to the edge before the fall. */
const CHASE: readonly BeatId[] = ['seen', 'turned', 'chase1', 'chase2', 'chase3', 'chase4', 'chase5', 'chase6', 'chase7', 'cliff'];

/** Whether `beat` is in the chase: the Watcher's overlay (the eye on the static, with its spotlight) is put away there; the HUD figure stays (owner, 2026-12-26). */
export const inChase = (beat: BeatId | undefined) => beat !== undefined && CHASE.includes(beat);
