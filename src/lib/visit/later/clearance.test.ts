import { describe, expect, it } from 'vitest';
import { BODY, clipsOf } from '#lib/_test/clearance';
import { CELL } from '#lib/engine/voxels/lattice/lattice';
import { seededRandom } from '#lib/_test/random';
import { groundCells, wreckCells } from './approach';
import { EYES, SHORE_LAYOUT } from './shore';

describe('the room to walk the causeway', () => {
    it('has nothing in the way of the head or body from the buoy to the harbour', () => {
        const solids = [...wreckCells(seededRandom(3)), ...groundCells()].map((c) => ({
            at: c.at,
            size: CELL
        }));
        expect(clipsOf(SHORE_LAYOUT, solids, { ...BODY, eyes: EYES })).toEqual([]);
    });
});
