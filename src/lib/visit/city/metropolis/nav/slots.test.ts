import { describe, expect, it } from 'vitest';
import { Kind } from '#lib/engine/voxels/lattice/lattice';
import { homeOf, SHARDS, SLOTS } from '#lib/sims/system';
import { allLotCells, lotCells, lotHome, lotTargets } from './slots';

const home = Array.from({ length: SLOTS }, (_, s) => homeOf(s));

describe('the lots of slots', () => {
    it('are one for each slot, stacked in the column of the shard that holds it', () => {
        const targets = lotTargets(home);
        expect(targets).toHaveLength(SLOTS);
        // the same shard: the same column, one above another
        for (let shard = 0; shard < SHARDS; shard++) {
            const mine = targets.filter((_, s) => home[s] === shard);
            expect(new Set(mine.map((t) => t[2])).size).toBe(1);
            expect(new Set(mine.map((t) => t[1])).size).toBe(mine.length);
        }
        // and different shards in different columns
        expect(new Set(targets.map((t) => t[2])).size).toBe(SHARDS);
    });

    it('follow a move: lifted where it was, crossing between the columns, and settling where it lands', () => {
        const owners = [...home];
        const slot = 4;
        const [from, to] = [owners[slot], (owners[slot] + 1) % SHARDS];
        const resting = lotTargets(owners)[slot];
        const step = (s: 'freeze' | 'handoff' | 'release') => lotTargets(owners, { slot, from, to, step: s })[slot];
        expect(step('freeze')[2]).toBe(resting[2]);
        expect(step('freeze')[1]).toBeGreaterThan(resting[1]);
        const middle = step('handoff');
        expect(middle[2]).toBeGreaterThan(Math.min(lotHome(from, 0)[2], lotHome(to, 0)[2]));
        expect(middle[2]).toBeLessThan(Math.max(lotHome(from, 0)[2], lotHome(to, 0)[2]));
        expect(step('release')[2]).toBe(lotHome(to, 0)[2]);
        // the others stay where they were
        expect(lotTargets(owners, { slot, from, to, step: 'handoff' }).filter((_, s) => s !== slot)).toEqual(lotTargets(owners).filter((_, s) => s !== slot));
    });

    it('are cells of the shard’s colour, white while moving', () => {
        const rest = lotCells([0, 10, 0], 2, false);
        const moving = lotCells([0, 10, 0], 2, true);
        expect(rest.every((c) => c.kind === Kind.Slot && c.seed === 0)).toBe(true);
        expect(moving.every((c) => c.seed === 1)).toBe(true);
        expect(new Set(rest.map((c) => c.along))).toEqual(new Set([1]));
        expect(rest.length).toBe(26);
        expect(allLotCells(lotTargets(home), home).length).toBe(SLOTS * 26);
    });
});
