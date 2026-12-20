import { describe, expect, it } from 'vitest';
import { moverAt, moverMatrices } from '#lib/engine/voxels/figures/movers';
import { siteAxis, STREET_SITE } from '#lib/kit/atlas';
import { PLACES, STREETS } from '#lib/visit/city/metropolis/nav/plan';
import { searchlightsAt } from '#lib/visit/city/metropolis/weather/searchlights';
import { SHORE } from '#lib/visit/later/shore';
import { SKYWAY } from '#lib/visit/city/metropolis/wards/streets';
import { ASIDE, BargeFleet, bargeWays, BARGE_SPEED, boats, LANES, roadCars } from './city-traffic';

const POINTS = Object.values(SHORE).map(([x, , z]): [number, number] => [x, z]);
const CAUSEWAY_LEGS = POINTS.slice(1).map((to, i) => [POINTS[i], to] as const);

describe('what goes about the city', () => {
    it('puts cars up on the decks of the roads, going both ways', () => {
        const cars = roadCars(STREETS);
        expect(cars.length).toBeGreaterThan(20);
        for (const car of cars) {
            const { at } = moverAt(car, 5);
            expect(at[1]).toBeGreaterThan(SKYWAY.street - 5);
        }
        // each way of a road is the other's, run backwards
        expect(moverAt(cars[0], 0).heading[0]).not.toBe(moverAt(cars.at(-1)!, 0).heading[0]);
    });

    it('keeps the boats on open water: clear of every ward and of the town on the way in', () => {
        for (const lane of LANES) {
            const [a, b] = [lane[0], lane.at(-1)!];
            for (let k = 0; k <= 1; k += 0.02) {
                const [x, z] = [a[0] + (b[0] - a[0]) * k, a[2] + (b[2] - a[2]) * k];
                // the line is 60 along the street's way, and its town's quay 216 toward the city
                const [ax, az] = siteAxis(STREET_SITE);
                const [ox, , oz] = STREET_SITE.origin;
                const along = (x - ox) * ax + (z - oz) * az;
                expect(along).toBeLessThan(60 - 216 - 25);
                // nor over the causeway, where you walk
                for (const [from, to] of CAUSEWAY_LEGS) {
                    const [dx, dz] = [to[0] - from[0], to[1] - from[1]];
                    const k = Math.max(0, Math.min(1, ((x - from[0]) * dx + (z - from[1]) * dz) / (dx * dx + dz * dz)));
                    expect(Math.hypot(x - from[0] - dx * k, z - from[1] - dz * k)).toBeGreaterThan(50);
                }
                for (const ward of PLACES) expect(Math.hypot(x - ward.centre[0], z - ward.centre[2])).toBeGreaterThan(90);
            }
        }
        const fleet = boats();
        expect(fleet.length).toBeGreaterThan(15);
        for (const boat of fleet) {
            const [a, b] = [moverAt(boat, 0).at, moverAt(boat, 2).at];
            expect(Math.hypot(a[0] - b[0], a[2] - b[2])).toBeGreaterThan(5);
        }
    });

    it('rides the boats up and down on the swell', () => {
        const [boat] = boats();
        const heights = [0, 1, 2, 3].map((t) => moverMatrices([boat], t)[13]);
        expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(0.2);
    });

    it('swings its shafts of light up over the roofs, never in the Watcher’s red', () => {
        const [then, later] = [searchlightsAt(0), searchlightsAt(4)];
        then.forEach((shaft, i) => {
            expect(shaft.tip[1]).toBeGreaterThan(shaft.apex[1] + 200);
            expect(later[i].tip[0]).not.toBeCloseTo(shaft.tip[0]);
            const [r, g, b] = shaft.tint!;
            expect(r < 0.8 || g > 0.25 || b > 0.5).toBe(true);
        });
    });
});

describe('the log’s barges', () => {
    const fleet = () => new BargeFleet({ ways: bargeWays(STREETS), partitions: 3 });
    const flowing = [0, 1, 2].map(() => ({ depth: 0, stuck: false }));

    it('keep to the canals, one for each partition and room for the dead letters', () => {
        expect(bargeWays(STREETS).length).toBeGreaterThan(0);
        expect(fleet().movers).toHaveLength(3 + ASIDE);
    });

    it('go while the partition flows, slow as readers fall behind, and stand still with a red lamp when stuck', () => {
        const f = fleet();
        const before = f.movers[0].from;
        f.step(1, flowing);
        expect(f.movers[0].from - before).toBeCloseTo(BARGE_SPEED);
        expect(f.lamp(0)).toBe(false);
        const slow = f.movers[0].from;
        f.step(1, [{ depth: 4, stuck: false }, flowing[1], flowing[2]]);
        expect(f.movers[0].from - slow).toBeLessThan(BARGE_SPEED);
        const stuck = f.movers[0].from;
        const others = f.movers[1].from;
        f.step(5, [{ depth: 9, stuck: true }, flowing[1], flowing[2]]);
        expect(f.movers[0].from).toBe(stuck);
        expect(f.movers[1].from).toBeGreaterThan(others);
        expect(f.lamp(0)).toBe(true);
        expect(f.lamp(1)).toBe(false);
        // freed, it goes and its lamp is out
        f.step(1, flowing);
        expect(f.lamp(0)).toBe(false);
    });

    it('moor one barge for each dead letter, and none when there is none', () => {
        const f = fleet();
        const shown = (aside: number) => f.movers.filter((m) => !f.hidden(aside)(m)).length;
        expect(shown(0)).toBe(3);
        expect(shown(2)).toBe(5);
        expect(shown(ASIDE)).toBe(3 + ASIDE);
        const aside = f.movers[3].from;
        f.step(3, flowing);
        expect(f.movers[3].from).toBe(aside);
    });

    it('keep the same number of boxes lit or red, so the swarm can draw them', () => {
        const f = fleet();
        const count = f.movers[0].parts.length;
        f.step(1, [{ depth: 9, stuck: true }, flowing[1], flowing[2]]);
        expect(f.movers[0].parts).toHaveLength(count);
    });
});
