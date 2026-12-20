/**
 * What each effect plays: a table, one entry for each name of `Effect` (`synth.ts`), in a file by
 * what the sound is of. A big sound is its family's signature first (`family.ts`), which `Synth`
 * plays before the entry, with whatever is its own over it.
 */
import type { Effect } from '#lib/kit/audio/synth/synth';
import type { Primitives } from '#lib/kit/audio/synth/primitives';
import { EXPLOSION_EFFECTS } from './effects-explosion';
import { ATTACK_EFFECTS } from './effects-attack';
import { GLITCH_EFFECTS } from './effects-glitch';
import { INTERFACE_EFFECTS } from './effects-interface';
import { ARCADE_EFFECTS } from './effects-arcade';
import { WORLD_EFFECTS } from './effects-world';

/** One effect: `at` is when (audio seconds), `voice` scales the pitch of `blip` and no other. */
export type EffectFn = (p: Primitives, at: number, voice: number) => void;

export const EFFECTS: Record<Effect, EffectFn> = {
    ...EXPLOSION_EFFECTS,
    ...ATTACK_EFFECTS,
    ...GLITCH_EFFECTS,
    ...INTERFACE_EFFECTS,
    ...ARCADE_EFFECTS,
    ...WORLD_EFFECTS
};
