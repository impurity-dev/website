/**
 * Bodies keep apart (plan 07, owner 2026-12-28: entities overlapped and clipped, and the chase was hard to read): any that stand
 * closer than `gap` on the ground are moved off each other, those that are `held` (placed by a fight, not free to be pushed) staying
 * where they are. Pure: points in, points out.
 */
import type { Vec3Tuple } from '#lib/engine/math/math';

/** One body: where, and whether it may be moved. */
export type Body = { at: Vec3Tuple; held: boolean };

/** `bodies` with the free ones pushed off any they stand too near (`gap` apart on the ground), the same ones in the same order. */
export const keepApart = (bodies: readonly (Body | undefined)[], gap: number): (Body | undefined)[] => {
    const out = bodies.map((b) => b && { ...b, at: [...b.at] as Vec3Tuple });
    // a few passes settle a crowd: each body is pushed by every one it overlaps
    for (let pass = 0; pass < 3; pass++) {
        let moved = false;
        for (let i = 0; i < out.length; i++) {
            const a = out[i];
            if (!a) continue;
            for (let j = i + 1; j < out.length; j++) {
                const b = out[j];
                if (!b || (a.held && b.held)) continue;
                const [dx, dz] = [b.at[0] - a.at[0], b.at[2] - a.at[2]];
                const far = Math.hypot(dx, dz);
                if (far >= gap) continue;
                // exactly on one another: side by side, the lower slot to one side
                const [ux, uz] = far > 1e-6 ? [dx / far, dz / far] : [1, 0];
                const push = gap - far;
                const [pa, pb] = a.held ? [0, 1] : b.held ? [1, 0] : [0.5, 0.5];
                a.at = [a.at[0] - ux * push * pa, a.at[1], a.at[2] - uz * push * pa];
                b.at = [b.at[0] + ux * push * pb, b.at[1], b.at[2] + uz * push * pb];
                moved = true;
            }
        }
        if (!moved) break;
    }
    return out;
};
