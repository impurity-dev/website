import { describe, expect, it } from 'vitest';
import { Blocks, type Block } from '#lib/engine/voxels/town';

/** What a builder lays, when handed a fresh grid of cubes. */
export const cubesOf = (build: (blocks: Blocks) => void): Block[] => {
    const blocks = new Blocks();
    build(blocks);
    return blocks.out;
};

/**
 * What every builder of cubes owes: it lays some, the same ones each time, each whole (a place on
 * the grid, a size, how far along it is) and none twice in one place.
 */
export const describeCubes = (title: string, build: () => Block[], { least = 1 }: { least?: number } = {}) =>
    describe(title, () => {
        it('lays cubes, each a whole one, none twice over', () => {
            const cubes = build();
            expect(cubes.length).toBeGreaterThanOrEqual(least);
            // counted, not asserted one by one: a builder may lay a hundred thousand
            const whole = ({ at, size, along }: Block) => at.every(Number.isFinite) && size > 0 && along >= 0 && along <= 1;
            expect(cubes.filter((c) => !whole(c))).toEqual([]);
            const places = new Set<string>();
            for (const c of cubes) places.add(`${c.size}:${c.at}`);
            expect(places.size).toBe(cubes.length);
        });

        it('lays the same cubes each time', () => {
            const [a, b] = [build(), build()];

            expect(a.length).toBe(b.length);
            expect(a.every((c, i) => c.seed === b[i].seed && c.material === b[i].material && c.at.every((v, k) => v === b[i].at[k]))).toBe(true);
        });
    });
