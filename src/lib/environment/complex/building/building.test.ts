import { describe, expect, it } from 'vitest';
import { rng } from '#lib/core/data/rng';
import { styleOf } from '#lib/engine/voxels/facade';
import { Blocks } from '#lib/engine/voxels/town';
import { Frontage } from './building';

const spec = { side: 1 as const, s0: 0, s1: 12, storeys: 6, depth: 13.5, seed: 0.4, style: styleOf(rng(3), 6) };

describe('Frontage', () => {
    it('lays a building, in full or from far off, on the floor it is placed on', () => {
        const full = new Blocks();
        const far = new Blocks();
        Frontage.of(spec, { floor: 0, face: 20 }).emit(full);
        Frontage.of(spec, { floor: 0, face: 20 }).far(far);

        expect(full.out.length).toBeGreaterThan(far.out.length);
        expect(far.out.length).toBeGreaterThan(0);
    });

    it('names its roof, above its floor and over its middle, and no other place', () => {
        const house = Frontage.of(spec, { floor: 2, face: 20 });
        const [x, y, z] = house.anchor('roof').position;

        expect([x, z]).toEqual([20, 6]);
        expect(y).toBeGreaterThan(2);
        expect(() => house.anchor('door')).toThrow("no anchor 'door'");
    });
});
