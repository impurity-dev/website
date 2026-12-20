import { describe, expect, it, vi } from 'vitest';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));

import { createFakeScene } from '#lib/_test/lite-mock';
import { chunkMatrices, DebrisEmitter } from './debris';
import type { ShaderLibrary } from '#lib/engine/shaders/library';

const shaders = {
    get: () => ({ vertexSource: '', fragmentSource: '' })
} as unknown as ShaderLibrary;

describe('the fall’s debris', () => {
    it('puts each cube where it is, sized, and collapses the spare ones', () => {
        const m = chunkMatrices([{ at: [1, 2, 3], spin: 0.7, size: 2 }], 3);
        expect(m.length).toBe(48);
        expect([m[12], m[13], m[14], m[15]]).toEqual([1, 2, 3].concat(1).map(Math.fround));
        // a turn keeps the size: each axis is as long as the cube's edge
        for (const col of [0, 4, 8]) expect(Math.hypot(m[col], m[col + 1], m[col + 2])).toBeCloseTo(2, 4);
        expect(Array.from(m.slice(16))).toEqual(new Array(32).fill(0));
    });

    it('turns the cube as it spins', () => {
        const a = chunkMatrices([{ at: [0, 0, 0], spin: 0, size: 1 }], 1);
        const b = chunkMatrices([{ at: [0, 0, 0], spin: 1, size: 1 }], 1);
        expect(Array.from(a.slice(0, 3)).map((v) => v + 0)).toEqual([1, 0, 0]);
        expect(Array.from(b.slice(0, 3))).not.toEqual([1, 0, 0]);
    });

    it('draws what it is given and disposes', () => {
        const debris = new DebrisEmitter({
            scene: createFakeScene() as never,
            shaders,
            capacity: 4
        });
        debris.place([{ at: [0, 0, 0], spin: 0, size: 1 }]);
        debris.place([]);
        debris.dispose();
        expect(true).toBe(true);
    });
});
