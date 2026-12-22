import { describe, expect, it } from 'vitest';
import { moverAt } from '#lib/engine/voxels/figures/movers';
import { BIN, FIRST_LANE, KNOCK_AFTER, RATS } from '#lib/visit/street/buildings/lanes';
import { HALF, PAVED, streetPoint } from '#lib/visit/street/layout';
import { AlleyRats } from './rats';

/** The movers in order: a scurrying rat for each place, the rat that knocks the bin, the bin standing, the bin down. */
const made = () => {
    const rats = new AlleyRats();
    const n = RATS.length;
    return { rats, scurry: rats.movers.slice(0, n), knock: rats.movers[n], standing: rats.movers[n + 1], fallen: rats.movers[n + 2] };
};

describe('the alley rats', () => {
    it('is a scurrying rat for each place one sits, the one that knocks the bin, and the bin standing and down, the same each time', () => {
        const { rats } = made();
        expect(rats.movers).toHaveLength(RATS.length + 3);
        expect(new AlleyRats().movers).toEqual(rats.movers);
    });

    it('keeps every scurrying rat moving, to and fro on its own short way, on the floor', () => {
        for (const m of made().scurry) {
            expect(m.speed).toBeGreaterThan(0);
            expect(m.way[0]).toEqual(m.way.at(-1));
            expect(moverAt(m, 3).at[1]).toBe(PAVED);
        }
    });

    it('runs the knocking rat from far back to the bin in the time the walk gives it, and on past, from when the walk says it runs', () => {
        const { rats, knock } = made();
        expect(rats.hidden(knock, { rat: false, knocked: false }, 5)).toBe(true);
        expect(rats.hidden(knock, { rat: true, knocked: false }, 5)).toBe(false);
        const bin = streetPoint(FIRST_LANE.s + 1.5, FIRST_LANE.side * (HALF + BIN.d + 1.5), 0);
        // five seconds on the clock, and the run began then: KNOCK_AFTER seconds later it is at the bin
        const at = moverAt(knock, 5 + KNOCK_AFTER).at;
        expect(Math.hypot(at[0] - bin[0], at[2] - bin[2])).toBeLessThan(0.5);
        expect(knock.speed).toBeGreaterThan(5);
        expect(moverAt(knock, 5 + KNOCK_AFTER * 2).at).not.toEqual(at);
    });

    it('draws the bin standing till it is knocked, and then down, in the one place', () => {
        const { rats, standing, fallen } = made();
        expect([standing, fallen].map((m) => rats.hidden(m, { rat: true, knocked: false }, 0))).toEqual([false, true]);
        expect([standing, fallen].map((m) => rats.hidden(m, { rat: true, knocked: true }, 0))).toEqual([true, false]);
        expect(standing.speed).toBe(0);
        expect(moverAt(standing, 9).at).toEqual(moverAt(fallen, 0).at);
        expect(fallen.parts.length).toBeGreaterThan(standing.parts.length);
    });
});
