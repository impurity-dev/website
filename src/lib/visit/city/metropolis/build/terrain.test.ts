import { onDeck } from '#lib/visit/city/metropolis/wards/towns';
import { describe, expect, it } from 'vitest';
import { blocked } from '#lib/visit/city/metropolis/nav/nav';
import { wayTiles, distanceAlong, risenCells, standing, stepRise, TERRAIN, type Ground } from './terrain';

const tiles = wayTiles().causeway;
const total = tiles.at(-1)!.d;
const rested = (g: Ground, seconds = 3) => {
    const rise = new Float32Array(tiles.length);
    for (let t = 0; t < seconds; t += 1 / 30) stepRise(rise, tiles, g, 1 / 30);
    return rise;
};

describe('every shut way', () => {
    it('has tiles that keep clear of the city, from end to end', () => {
        const all = wayTiles();
        expect(Object.keys(all)).toEqual(['causeway', 'lift', 'gateway', 'ledger', 'canal', 'yards', 'keyway']);
        for (const [id, list] of Object.entries(all)) {
            expect(list.length, id).toBeGreaterThan(100);
            // nothing of the city stands where the visitor walks: the tile's top, a cell above, is free
            const hit = list.filter((t) => blocked([t.cell.at[0], t.cell.at[1] + 2.2, t.cell.at[2]], 0.9));
            expect(hit.length, id).toBe(0);
        }
    });
});

describe('the ground that comes out of the water', () => {
    it('lies in a line three tiles wide from the harbour to Edge, on the lattice', () => {
        expect(tiles.length).toBeGreaterThan(100);
        expect(total).toBeGreaterThan(80);
        expect(tiles.every((t, i) => i === 0 || t.d >= tiles[i - 1].d)).toBe(true);
        expect(tiles.every((t) => Math.abs(t.cell.at[0] / 1.5 - Math.round(t.cell.at[0] / 1.5)) < 1e-9)).toBe(true);
        // the visitor's own space is not filled: nothing of the city stands where the tiles are
        expect(tiles.filter((t) => blocked([t.cell.at[0], t.cell.at[1] + 1.5, t.cell.at[2]], 0.9)).length).toBe(0);
    });

    it('stays under the water until the way is called', () => {
        const rise = rested({ revealed: 0, player: 0, whole: true });
        expect(rise.every((r) => r === 0)).toBe(true);
        expect(risenCells(tiles, rise)).toEqual([]);
    });

    it('rises from the near end in a wave, and the whole way shows while it does', () => {
        const half = total / 2;
        const rise = rested({ revealed: half, player: 0, whole: true });
        const up = tiles.map((t, i) => [t.d, rise[i]] as const);
        expect(up.filter(([d]) => d <= half).every(([, r]) => r === 1)).toBe(true);
        expect(up.filter(([d]) => d > half).every(([, r]) => r === 0)).toBe(true);
    });

    it('only a little stands round the visitor on the way: ahead rises to meet them, behind sinks', () => {
        const at = total / 2;
        const g: Ground = { revealed: Infinity, player: at, whole: false };
        const rise = rested(g);
        const standingNow = tiles.filter((_, i) => rise[i] === 1).map((t) => t.d);
        expect(Math.max(...standingNow)).toBeLessThanOrEqual(at + TERRAIN.ahead + 0.01);
        expect(Math.min(...standingNow)).toBeGreaterThanOrEqual(at - TERRAIN.behind - 0.01);
        expect(standingNow.length).toBeLessThan(tiles.length * 0.8);
        // walk on: what was ahead is under foot, what was behind has sunk
        const further = { ...g, player: at + 30 };
        const next = new Float32Array(rise);
        for (let t = 0; t < 3; t += 1 / 30) stepRise(next, tiles, further, 1 / 30);
        const sunk = tiles.findIndex((t) => t.d < at - TERRAIN.behind + 20 && t.d > at - TERRAIN.behind);
        expect(rise[sunk]).toBe(1);
        expect(next[sunk]).toBe(0);
    });

    it('rises and sinks over a short time, not at once', () => {
        const rise = new Float32Array(tiles.length);
        stepRise(rise, tiles, { revealed: Infinity, player: 0, whole: true }, 0.1);
        expect(rise[0]).toBeGreaterThan(0);
        expect(rise[0]).toBeLessThan(0.5);
        const drawn = risenCells(tiles, rise);
        expect(drawn[0].at[1]).toBeLessThan(tiles[0].cell.at[1]);
        expect(drawn[0].at[1]).toBeGreaterThan(tiles[0].cell.at[1] - TERRAIN.depth);
    });

    it('knows where along the way a point is', () => {
        expect(distanceAlong(tiles, tiles[0].cell.at)).toBeLessThan(2);
        expect(Math.abs(distanceAlong(tiles, tiles.at(-1)!.cell.at) - total)).toBeLessThan(2);
        expect(standing(tiles[0], { revealed: 0, player: 0, whole: true })).toBe(false);
        // risen, near, and still sunk while it is set aside for a door
        expect(standing(tiles[0], { revealed: 99, player: 0, whole: true })).toBe(true);
        expect(standing(tiles[0], { revealed: 99, player: 0, whole: true, aside: true })).toBe(false);
    });
});

describe('the ground over a deck', () => {
    it('is the deck: no way tile lies on a ward’s deck', () => {
        const tiles = Object.values(wayTiles()).flat();
        expect(tiles.length).toBeGreaterThan(0);
        expect(tiles.filter((t) => onDeck(t.cell.at[0], t.cell.at[2]))).toEqual([]);
    });
});
