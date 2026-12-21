import { describe, expect, it } from 'vitest';
import type { Put } from '#lib/engine/voxels/facade';
import { Material } from '#lib/engine/voxels/town';
import { at } from '#lib/environment/control/transform';
import { LampPost } from './lamp-post';

type Cube = { at: [number, number, number]; material: number; size: number };
const cubes = (emit: (put: Put) => void): Cube[] => {
    const out: Cube[] = [];
    emit((u, y, s, material, size = 0.75) => out.push({ at: [u, y, s], material, size }));
    return out;
};

describe('LampPost', () => {
    it('is a pole from its foot, an arm out over the way and a lantern hung from the arm', () => {
        const post = new LampPost({ side: -1, high: 9 });
        post.place(at([-20, 2, 5]));
        const made = cubes(post.emit);
        const lantern = made.filter((c) => c.material === Material.Lantern);

        expect(Math.min(...made.map((c) => c.at[1]))).toBe(2);
        expect(Math.max(...made.map((c) => c.at[0]))).toBeCloseTo(-17.5, 0);
        expect(lantern).toHaveLength(1);
        expect(lantern[0].at).toEqual(post.anchor('lantern').position.slice() as [number, number, number]);
    });

    it('names its lantern and no other place', () => {
        const post = new LampPost({ side: 1, high: 9 });

        expect(post.anchor('lantern').position[0]).toBe(-2.5);
        expect(() => post.anchor('base')).toThrow("no anchor 'base'");
    });
});
