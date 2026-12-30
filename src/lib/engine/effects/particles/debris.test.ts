import { describe, expect, it, vi } from 'vitest';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));

import { createFakeScene, removeFromScene, setThinInstanceCount, setThinInstances } from '#lib/_test/lite-mock';
import { Chunk, DebrisEmitter } from './debris';
import type { ShaderLibrary } from '#lib/engine/shaders/library';

const shaders = {
    get: () => ({ vertexSource: '', fragmentSource: '' })
} as unknown as ShaderLibrary;

const specs = (n: number) => Array.from({ length: n }, (_, i) => ({ at: [i, 0, 0] as [number, number, number], spin: 0, size: 1 }));
const laid = () => vi.mocked(setThinInstances).mock.calls.at(-1)![1] as Float32Array;

describe('the fall’s debris', () => {
    it('writes each cube where it is, sized, and a turn keeps the size', () => {
        const m = new Float32Array(16);
        const chunk = new Chunk();
        chunk.set({ at: [1, 2, 3], spin: 0.7, size: 2 });
        chunk.writeMatrix(m, 0);
        expect([m[12], m[13], m[14], m[15]]).toEqual([1, 2, 3].concat(1).map(Math.fround));
        for (const col of [0, 4, 8]) expect(Math.hypot(m[col], m[col + 1], m[col + 2])).toBeCloseTo(2, 4);
    });

    it('turns the cube as it spins', () => {
        const [a, b] = [new Float32Array(16), new Float32Array(16)];
        const chunk = new Chunk();
        chunk.set({ at: [0, 0, 0], spin: 0, size: 1 });
        chunk.writeMatrix(a, 0);
        chunk.set({ at: [0, 0, 0], spin: 1, size: 1 });
        chunk.writeMatrix(b, 0);
        expect(Array.from(a.slice(0, 3)).map((v) => v + 0)).toEqual([1, 0, 0]);
        expect(Array.from(b.slice(0, 3))).not.toEqual([1, 0, 0]);
    });

    it('draws exactly what it is given, up to its capacity, and nothing for none', () => {
        const debris = new DebrisEmitter({ scene: createFakeScene() as never, shaders, capacity: 4 });
        vi.mocked(setThinInstanceCount).mockClear();
        debris.place(specs(3));
        expect(debris.count).toBe(3);
        expect(setThinInstances).toHaveBeenLastCalledWith(expect.anything(), expect.any(Float32Array), 3);
        expect([laid()[12], laid()[28], laid()[44]]).toEqual([0, 1, 2]);
        debris.place(specs(9));
        expect(debris.count).toBe(4);
        debris.place([]);
        expect(setThinInstanceCount).toHaveBeenLastCalledWith(expect.anything(), 0);
    });

    it('allocates no buffer once made, however many frames', () => {
        const debris = new DebrisEmitter({ scene: createFakeScene() as never, shaders, capacity: 4 });
        const made = vi.spyOn(globalThis, 'Float32Array');
        for (let i = 0; i < 20; i++) debris.place(specs(4));
        expect(made).not.toHaveBeenCalled();
        made.mockRestore();
    });

    it('is out of the scene once disposed', () => {
        const debris = new DebrisEmitter({ scene: createFakeScene() as never, shaders, capacity: 4 });
        debris.dispose();
        expect(removeFromScene).toHaveBeenCalledTimes(1);
    });

    it('hides and shows what it draws without losing it', () => {
        const debris = new DebrisEmitter({ scene: createFakeScene() as never, shaders, capacity: 4 });
        debris.place(specs(2));
        debris.setActive(false);
        expect(setThinInstanceCount).toHaveBeenLastCalledWith(expect.anything(), 0);
        debris.place(specs(3));
        expect(setThinInstanceCount).toHaveBeenLastCalledWith(expect.anything(), 0);
        debris.setActive(true);
        expect(setThinInstanceCount).toHaveBeenLastCalledWith(expect.anything(), 3);
    });
});
