/**
 * For tests: walk every hop of a place's waypoints and find what is in the way of the walker,
 * a body from the knees (a step is no clip) to just over the eyes.
 */
import type { Vec3Tuple } from '#lib/engine/shared/math';
import { lengthOfLeg, pointAt, type Layout } from '#lib/kit/waypoints';

/** Something solid: a cube's middle and its side, in the walker's own measures. */
export type Solid = { at: Vec3Tuple; size: number };

export type Body = { half: number; knees: number; eyes: number; over: number };

export const BODY = { half: 0.4, knees: 0.8, over: 0.3 } as const;

/**
 * Every hop of `place` that runs through something, once each way: where, and what. `local` takes
 * a point of a way into the measures the solids are in; `skip` lets a hop pass what is gone by
 * the time it is walked.
 */
export const clipsOf = (
    place: Layout,
    solids: readonly Solid[],
    body: Body,
    {
        local = (p) => p,
        skip = () => false,
        step = 0.25
    }: {
        local?: (p: Vec3Tuple) => Vec3Tuple;
        skip?: (hop: { from: string; to: string }, solid: Solid) => boolean;
        step?: number;
    } = {}
): string[] => {
    const CELL = 4;
    const cells = new Map<string, Solid[]>();
    const key = (x: number, z: number) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
    for (const s of solids) {
        const k = key(s.at[0], s.at[2]);
        cells.set(k, [...(cells.get(k) ?? []), s]);
    }
    const near = (x: number, z: number) => {
        const out: Solid[] = [];
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) out.push(...(cells.get(key(x + i * CELL, z + j * CELL)) ?? []));
        return out;
    };
    const seen = new Set<string>();
    const clips: string[] = [];
    for (const from of place.navMesh.waypoints)
        for (const to of place.navMesh.neighbours(from)) {
            const pair = [from, to].sort().join('|');
            if (seen.has(pair)) continue;
            seen.add(pair);
            const hop = place.navMesh.hop(from, to)!;
            const total = hop.legs.reduce((n, leg) => n + lengthOfLeg(leg), 0);
            for (let d = 0; d <= total; d += step) {
                const [x, y, z] = local(pointAt(hop.legs, d).at);
                const hit = near(x, z).find(
                    (s) =>
                        !skip(hop, s) &&
                        Math.abs(s.at[0] - x) < s.size / 2 + body.half &&
                        Math.abs(s.at[2] - z) < s.size / 2 + body.half &&
                        s.at[1] + s.size / 2 > y + body.knees &&
                        s.at[1] - s.size / 2 < y + body.eyes + body.over
                );
                if (hit) {
                    clips.push(`${from} > ${to} at ${d.toFixed(2)}: ${hit.at.join(', ')} (${hit.size})`);
                    break;
                }
            }
        }
    return clips;
};
