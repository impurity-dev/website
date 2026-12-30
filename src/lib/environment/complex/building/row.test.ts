import { describe, expect, it } from 'vitest';
import { rng } from '#lib/core/data/rng';
import { styleOf, type Building } from '#lib/engine/voxels/facade';
import { Blocks, Material } from '#lib/engine/voxels/town';
import { at } from '#lib/environment/control/transform';
import { Row } from './row';

const spec = (s0: number, seed: number): Building => ({ side: 1, s0, s1: s0 + 15, storeys: 4, depth: 12, seed, style: styleOf(rng(seed), 4) });
const buildings = [spec(0, 1), spec(15, 2), spec(30, 3)];
const row = () => {
    const made = new Row({ buildings, faces: { plus: 10, minus: 10 }, lampBack: 2 });
    made.place(at([0, 0, 0]));
    return made;
};

describe('Row', () => {
    it('lays a lamp before every other building, between its first and the next', () => {
        const blocks = new Blocks();
        row().lamps(blocks);
        const lanterns = blocks.out.filter((b) => b.material === Material.Lantern);

        expect(lanterns.map((b) => Math.round(b.at[2] / 5))).toEqual([2, 8]);
        expect(lanterns.every((b) => b.at[0] < 8)).toBe(true);
    });

    it('lays its buildings as well as its lamps', () => {
        const lamps = new Blocks();
        const whole = new Blocks();
        row().lamps(lamps);
        row().emit(whole);

        expect(whole.out.length).toBeGreaterThan(lamps.out.length * 10);
    });
});
