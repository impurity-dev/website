/**
 * The open stretches of the ways, where something can see you: the middle of a deck, far from
 * any spire. The causeway's is `later`: held back until another stretch has been met, so the first
 * crossing is for learning to walk. Pure data, worked out from the walking map the first time it
 * is asked for.
 */
import { lengthOfLeg, pointAt, route, WAYS, type Mark } from '#lib/visit/city/metropolis/index';
import type { Vec3Tuple } from '#lib/engine/shared/math';

export type Hunter = 'eye' | 'drone';

export type Zone = {
    id: string;
    way: string;
    hunter: Hunter;
    /** The middle of the stretch, at the height of the feet. */
    at: Vec3Tuple;
    /** How far either side of the middle is open. */
    radius: number;
    /** The stretch, end to end. */
    line: readonly Mark[];
    /** Whether there is anything to press yourself into (`hide`) when a drone dives. */
    cover: boolean;
    /** Not watched until the walk is learned: some other stretch has been come to first. */
    later: boolean;
};

/** Half the length of a watched stretch: crossed at a walk well inside one clear spell. */
export const RADIUS = 18;

/** How far along the causeway's deck (0 to 1) its watched stretch is centred: in the far half. */
export const CAUSEWAY_AT = 0.75;

const PLAN: readonly {
    way: string;
    hunter: Hunter;
    cover?: boolean;
    /** Where along its deck (0 to 1) the stretch is centred; else the middle. */
    along?: number;
    later?: boolean;
}[] = [
    { way: 'causeway', hunter: 'drone', along: CAUSEWAY_AT, later: true },
    { way: 'lift', hunter: 'eye' },
    { way: 'gateway', hunter: 'drone', cover: true },
    { way: 'ledger', hunter: 'eye' },
    { way: 'canal', hunter: 'drone' },
    { way: 'yards', hunter: 'eye' },
    { way: 'keyway', hunter: 'drone', cover: true }
];

/** How far apart the marks of a stretch are. */
const EVERY = 3;

/**
 * The stretch in the middle of a way's longest level part, its deck: the point half way along,
 * and the line of marks from one end of the stretch to the other.
 */
const stretch = (way: string, along?: number): { at: Vec3Tuple; line: Mark[] } => {
    const { from, to } = WAYS.find((w) => w.id === way)!;
    const legs = route(from, to)!;
    const deck = legs.findIndex((leg) => leg.kind === 'deck');
    const before = legs.slice(0, deck).reduce((n, leg) => n + lengthOfLeg(leg), 0);
    const half = before + lengthOfLeg(legs[deck]) * (along ?? 0.5);
    const line: Mark[] = [];
    for (let d = -RADIUS; d <= RADIUS; d += EVERY) {
        const { at, heading } = pointAt(legs, half + d);
        line.push({ at, across: [Math.cos(heading), -Math.sin(heading)] });
    }
    return { at: pointAt(legs, half).at, line };
};

let memo: readonly Zone[] | undefined;
export const zones = (): readonly Zone[] =>
    (memo ??= PLAN.map(({ way, hunter, cover = false, along, later = false }) => ({
        id: `${hunter}:${way}`,
        way,
        hunter,
        ...stretch(way, along),
        radius: RADIUS,
        cover,
        later
    })));
