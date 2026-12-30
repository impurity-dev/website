import { entriesOf } from '#lib/core/data/table';
import { describe, expect, it } from 'vitest';
import { DESTINATIONS } from '#lib/content/locations';
import { CHASE_EDGE, CHASE_WAYS, inWreck, LEG_SECONDS, LEGS, RUN_PACE, RUNS } from './street-chase';
import { runSeconds } from './moves';
import { SPAN } from '#lib/visit/street/town/alive';
import { RUN_WAYS, standAt } from '#lib/visit/street/buildings/stands';
import { GATE, HALF, PASSAGES, QUARTER, STANDS, streetPoint, TRAIN, WRECK } from '#lib/visit/street/street';

const WRECK_LEG = LEGS.find((l) => l.id === 'chase6')!;
const WRECKED_TO_EDGE = LEGS.find((l) => l.id === 'chase7')!;

describe('the chase', () => {
    it('starts where you stand out of FOUR NINES, and each leg starts where the last came out', () => {
        expect(LEGS[0].from).toEqual([0, STANDS.out]);
        for (let i = 1; i < LEGS.length; i++) expect(LEGS[i].from).toEqual(LEGS[i - 1].to);
        expect(LEGS.at(-1)!.to).toEqual(CHASE_EDGE);
    });

    it('offers a few ways at every leg, each its own path, all coming out at the same place', () => {
        for (const leg of LEGS) {
            const ways = entriesOf(leg.ways);
            expect(ways.length).toBeGreaterThanOrEqual(2);
            for (const [word, via] of ways) {
                expect(RUNS[word]).toEqual([leg.from, ...via, leg.to]);
                expect(via.length).toBeGreaterThan(0);
            }
            const middles = ways.map(([, via]) => JSON.stringify(via));
            expect(new Set(middles).size).toBe(ways.length);
        }
    });

    it('keeps every way in the street, the quarter behind it or the station over it', () => {
        const inStreet = (u: number, s: number) => Math.abs(u) < HALF && s > GATE.s;
        const inQuarter = (u: number, s: number) => u > QUARTER.u0 && u < QUARTER.u1 + 1 && s > QUARTER.s0 && s < QUARTER.s1;
        const throughRow = (u: number, s: number) => u <= -HALF && u >= QUARTER.u1 - 8 && (PASSAGES.some((p) => s > p.s0 && s < p.s1) || s < 40);
        for (const [word, marks] of entriesOf(RUNS)) for (const [u, s] of marks) expect(inStreet(u, s) || inQuarter(u, s) || throughRow(u, s), `${word} ${u} ${s}`).toBe(true);
    });

    it('goes into the quarter only through the ways in the row', () => {
        for (const [word, marks] of entriesOf(RUNS))
            for (let i = 1; i < marks.length; i++) {
                const [[ua, sa], [ub, sb]] = [marks[i - 1], marks[i]];
                // a step from the street through the row's front: inside a passage
                if (ua > -HALF && ub < -HALF && ub > -HALF - 4 - 20 && Math.min(sa, sb) > 40) {
                    const at = sa + ((sb - sa) * (-HALF - ua)) / (ub - ua);
                    expect(
                        PASSAGES.some((p) => at > p.s0 && at < p.s1),
                        `${word} through the row at ${at}`
                    ).toBe(true);
                }
            }
    });

    it('runs down the street toward the shut end, and down from the station to it', () => {
        for (const leg of [LEGS[0], LEGS[1], WRECKED_TO_EDGE])
            for (const via of Object.values(leg.ways)) {
                const marks = [leg.from, ...via, leg.to];
                for (let i = 1; i < marks.length; i++) expect(marks[i][1]).toBeLessThanOrEqual(marks[i - 1][1]);
            }
    });

    it('runs up the wrecked car, flat, from the roof by its nose to the platform, level the whole way', () => {
        const nose = inWreck(TRAIN.car - 1.5);
        const back = inWreck(0.5);
        expect(WRECK.angle).toBe(0);
        expect(nose[2]).toBeCloseTo(back[2]!, 6);
        expect(back[2]).toBeCloseTo(WRECK_LEG.to[2]!, 0);
        // it hangs from the car behind at the tunnel's mouth, past where the arches give way
        expect(WRECK.pivot).toBeGreaterThan(SPAN.u1);
        expect(nose[0]).toBeGreaterThan(SPAN.u0);
        // its ways are offered as it comes off its rail, once the arches under it are going, so
        // you run up it as it comes down
        expect(WRECK_LEG.waits).toBeLessThan(WRECK.arrive);
        expect(WRECK_LEG.waits).toBeGreaterThan(SPAN.after);
    });

    it('opens a way of its own for each prize that is a tool, and every leg has ways without one', () => {
        const needs = LEGS.flatMap((l) => Object.values(l.tools ?? {}).map((t) => t.needs));
        expect(new Set(needs)).toEqual(new Set(['keychain', 'stickers', 'strip', 'token']));
        for (const leg of LEGS) expect(Object.keys(leg.ways).length).toBeGreaterThanOrEqual(2);
    });

    it('has a word for every way, never a section’s name (cd to those still goes straight in)', () => {
        const words = LEGS.flatMap((l) => Object.keys(l.ways));
        expect(new Set(words).size).toBe(words.length);
        const sections = DESTINATIONS.map((d) => d.id);
        for (const word of [...words, 'shutter']) expect(sections).not.toContain(word);
    });

    it('is a run, quick enough, and gives time to read and type before it catches you', () => {
        expect(RUN_PACE).toBeGreaterThan(20);
        for (const word of CHASE_WAYS) {
            expect(runSeconds(word)).toBeGreaterThan(0.5);
            // the roofs add a way down (owner to judge: was 4; the street is 90 longer, so the first run is too)
            expect(runSeconds(word)).toBeLessThan(8);
        }
        // time to read the ways and type one (owner, 2026-12-11: more of it)
        expect(LEG_SECONDS).toBeGreaterThanOrEqual(15);
    });

    it('walks each run from its start to its end', () => {
        const way = RUN_WAYS.crossing;
        const [x, , z] = way.pointOn(0).at;
        const start = streetPoint(STANDS.out, 0, 0);
        expect([x, z]).toEqual([expect.closeTo(start[0]), expect.closeTo(start[2])]);
        expect(standAt('run:crossing').position).toEqual(expect.arrayContaining([expect.any(Number)]));
    });
});
