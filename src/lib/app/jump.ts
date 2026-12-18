/**
 * Where the admin map can take the visit. A jump never moves a machine backwards: the director
 * starts everything afresh and begins at the target, so it is the same however you got there.
 */
import type { Stage as BreakinStage } from '#lib/visit/breakin';
import type { BeatId } from '#lib/visit/story';
import type { LessonId } from '#lib/visit/arcade';

export type Target =
    | { at: 'breakin'; stage: BreakinStage }
    | { at: 'scan' }
    /** `spot`: where to stand in the street or arcade; `lesson`: the arcade's lesson on offer. */
    | { at: 'beat'; beat: BeatId; spot?: string; lesson?: LessonId }
    | { at: 'city'; node: string }
    | { at: 'section'; section: string }
    /** No wave: the door. */
    | { at: 'blackout'; wave?: number | 'review' }
    | { at: 'cinematic' };
