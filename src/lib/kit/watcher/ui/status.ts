import { RULES } from '#lib/kit/watcher/hunt/rules';
import type { WatcherSnapshot } from '#lib/kit/watcher/watcher';

/** What the HUD says about you, from safest to worst; `ghost` is outside the game. */
export type HudState = 'secure' | 'noticed' | 'scanning' | 'exposed' | 'traced' | 'ghost';

export type HudStatus = {
    state: HudState;
    label: string;
    /** How close it is to finding you. */
    risk: string;
    /** Integrity is low enough that one more failure traces you. */
    critical: boolean;
};

export const COPY: Record<HudState, { label: string; risk: string }> = {
    secure: { label: 'HIDDEN', risk: 'LOW' },
    noticed: { label: 'SOMETHING STIRS', risk: 'RISING' },
    scanning: { label: 'BEING WATCHED', risk: 'HIGH' },
    exposed: { label: 'IT SEES YOU', risk: 'LOCKED ON' },
    traced: { label: 'TRACED', risk: 'BURNED' },
    ghost: { label: 'GHOST', risk: 'NONE' }
};

const CRITICAL = { label: 'WEAK SIGNAL', risk: '1 MISS LEFT' };

const stateOf = ({ traced, encounter, phase, ghost }: WatcherSnapshot): HudState => {
    if (traced) return 'traced';
    if (encounter || phase === 'locked') return 'exposed';
    // it still prowls in ghost mode, but it cannot see you
    if (ghost) return 'ghost';
    if (phase === 'searching') return 'scanning';
    return phase === 'stirring' ? 'noticed' : 'secure';
};

export const hudStatus = (snapshot: WatcherSnapshot): HudStatus => {
    const state = stateOf(snapshot);
    const critical = !snapshot.ghost && !snapshot.traced && snapshot.integrity <= RULES.damage;
    // unseen, but one failure from the end: say so rather than reassure
    const copy = critical && state === 'secure' ? CRITICAL : COPY[state];
    return { state, ...copy, critical };
};
