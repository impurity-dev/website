import { describe, expect, it } from 'vitest';
import { rng } from '#lib/core/data/rng';
import type { Put } from '#lib/engine/voxels/facade';
import { at } from '#lib/environment/control/transform';
import { Rooftop } from './rooftop';

type Cube = { at: [number, number, number]; material: number; size: number };
const cubes = (emit: (put: Put) => void): Cube[] => {
    const out: Cube[] = [];
    emit((u, y, s, material, size = 0.75) => out.push({ at: [u, y, s], material, size }));
    return out;
};

const roof = (props: Partial<ConstructorParameters<typeof Rooftop>[0]> = {}) => {
    const top = new Rooftop({ side: 1, depth: 20, long: 24, tank: false, antenna: false, dish: false, ...props });
    top.place(at([10, 40, 0]));
    return top;
};

describe('Rooftop', () => {
    it('has only what it is told: a bare roof has no more than its plants, all on the roof', () => {
        const bare = cubes((put) => roof().emit(put, rng(1)));
        const full = cubes((put) => roof({ tank: true, antenna: true, dish: true }).emit(put, rng(1)));

        expect(full.length).toBeGreaterThan(bare.length + 200);
        expect(full.every((c) => c.at[1] >= 40)).toBe(true);
    });

    it('puts things where its random says, and the same each time', () => {
        const lay = (seed: number) => cubes((put) => roof({ tank: true, antenna: true }).emit(put, rng(seed)));

        expect(lay(3)).toEqual(lay(3));
        expect(lay(3)).not.toEqual(lay(4));
    });
});
