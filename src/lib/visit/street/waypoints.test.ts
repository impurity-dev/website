import { describe, expect, it } from 'vitest';
import { NavAgent, groundOf, lengthOfLeg } from '#lib/kit/waypoints';
import { LEGS, RUNS, wordsOf } from '#lib/visit/street/ways/street-chase';
import { RUN_WAYS, runEnds, standAt, STANDS_IN_ORDER, STREET_LAYOUT } from '#lib/visit/street/buildings/stands';
import { FIRST_LANE, SECOND_LANE } from '#lib/visit/street/buildings/side-alleys';
import { gridOf, STANDS } from '#lib/visit/street/layout';

const walker = (start: string) =>
    new NavAgent({
        ground: groundOf(STREET_LAYOUT, {
            id: 'street-feet',
            start,
            speeds: { walk: 20, run: 32, ride: 20 }
        })
    });

describe('the street’s waypoints', () => {
    it('has every stand, each reachable from the train’s door', () => {
        for (const id of STANDS_IN_ORDER) {
            expect(STREET_LAYOUT.has(id)).toBe(true);
            expect(STREET_LAYOUT.navMesh.itinerary('carriage', id), id).toBeDefined();
        }
    });

    it('walks the stands in the order the road runs', () => {
        expect(STREET_LAYOUT.navMesh.itinerary('doorway', 'stall')).toEqual(['doorway', 'platform', 'gates', 'stairtop', 'stairfoot', 'mouth', 'stall']);
    });

    it('passes the stall, the espresso bar and the first walk’s two alleys, on the way to the arcade', () => {
        expect(STREET_LAYOUT.navMesh.itinerary('stall', 'out')).toEqual(['stall', 'cafe', 'alley', 'lane1', 'backalley', 'lane2', 'out']);
    });

    it('has the first walk’s two stops abreast the new alleys’ mouths, and looking into them', () => {
        for (const [stand, lane] of [
            ['lane1', FIRST_LANE],
            ['lane2', SECOND_LANE]
        ] as const) {
            expect(STANDS[stand]).toBe(lane.s + lane.wide / 2);
            const { position, target } = standAt(stand);
            const [u, , s] = gridOf(target);
            expect(Math.sign(u)).toBe(lane.side);
            expect(Math.abs(s - STANDS[stand])).toBeLessThan(0.01);
            expect(gridOf(position)[2]).toBeCloseTo(STANDS[stand], 3);
        }
    });

    it('has a way for every word of the chase, as long as the way it draws', () => {
        const words = LEGS.flatMap(wordsOf);
        expect(words.length).toBeGreaterThan(10);
        for (const word of words) {
            const { from, to } = runEnds(`run:${word}`);
            const hops = STREET_LAYOUT.navMesh.hopsAlong([from, `run:${word}`, to]);
            const legs = hops.flatMap((h) => h.legs);
            // the way drawn is measured along the ground; the walk also climbs, so is never shorter
            const ground = legs.flatMap((leg) => leg.points.slice(1).map((p, i) => Math.hypot(p[0] - leg.points[i][0], p[2] - leg.points[i][2]))).reduce((n, d) => n + d, 0);
            expect(ground, word).toBeCloseTo(RUN_WAYS[word].length, 3);
            expect(
                legs.reduce((n, leg) => n + lengthOfLeg(leg), 0),
                word
            ).toBeGreaterThanOrEqual(ground - 1e-9);
            expect(RUNS[word].length).toBeGreaterThan(2);
        }
    });

    it('runs a way of the chase by its own points, not another’s between the same ends', () => {
        const [a, b] = ['awnings', 'wires'];
        expect(runEnds(`run:${a}`)).toEqual(runEnds(`run:${b}`));
        const feet = walker('out');
        feet.go(runEnds(`run:${b}`).to, true, [`run:${b}`]);
        for (let t = 0; t < 0.2; t += 1 / 60) feet.step(1 / 60);
        // on the first stretch of the wires way (to its middle), not of the awnings'
        expect(feet.machine.state).toBe(`along:out>run:${b}`);
    });

    it('comes out of one leg where the next begins, so the chase is one walk', () => {
        const feet = walker('out');
        for (const [i, word] of ['crossing', 'lanterns', 'shotengai', 'escape', 'gap', 'train', 'stairs'].entries()) {
            const { from, to } = runEnds(`run:${word}`);
            expect(feet.node, word).toBe(from);
            feet.go(to, true, [`run:${word}`]);
            for (let t = 0; t < 30 && feet.node !== to; t += 1 / 60) feet.step(1 / 60);
            expect(feet.node, `${word} (leg ${i + 1})`).toBe(to);
        }
        expect(feet.node).toBe('barrier');
    });
});
