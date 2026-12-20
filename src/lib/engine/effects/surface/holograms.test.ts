import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as lite from '@babylonjs/lite';
import { createFakeScene } from '#lib/_test/lite-mock';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import { Holograms, type Hologram } from './holograms';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));
beforeEach(() => vi.clearAllMocks());

const sheets: Hologram[] = [
    { at: [1, 2, 3], facing: [0, 2], wide: 10, high: 20, tint: [1, 0.5, 0.25] },
    { at: [4, 5, 6], facing: [3, 0], wide: 8, high: 6, tint: [0, 1, 0] }
];
const make = () => new Holograms({ scene: createFakeScene() as never, shaders: { get: () => ({}) } as unknown as ShaderLibrary, name: 'holo', holograms: sheets });
const laid = () => (lite.setThinInstances as ReturnType<typeof vi.fn>).mock.calls.at(-1)![1] as Float32Array;

describe('Holograms', () => {
    it('lays each as a matrix: across it, up it and out of it, its colour in the spare row, all lit at first', () => {
        make();
        const m = laid();

        expect(m).toHaveLength(32);
        // the first faces +z: out of it is z, across it is -x
        expect([m[0], m[2]]).toEqual([0, 0.05].map(Math.fround));
        expect(m[3]).toBe(1);
        expect(m[4 + 1]).toBe(20);
        expect(m[8]).toBe(-10);
        expect(Array.from(m.slice(12, 16))).toEqual([1, 2, 3, 1]);
        expect(m[16 + 3]).toBe(0);
        expect(m[16 + 7]).toBe(1);
    });

    it('brings each on in its own time, laying them again only when something has changed', () => {
        const holo = make();
        vi.clearAllMocks();
        holo.power((i) => (i ? -1 : 100));
        const first = laid();
        holo.power((i) => (i ? -1 : 100));

        expect(lite.setThinInstances).toHaveBeenCalledTimes(1);
        expect(first[5]).toBe(20);
        expect(first[16 + 5]).toBe(0);
    });

    it('lights each simply on, with no ignition, once its moment has come, when less motion is asked for', () => {
        const holo = make();
        vi.clearAllMocks();
        holo.power((i) => (i ? -5 : 0.1), true);
        const m = laid();

        expect([m[5], m[8]]).toEqual([20, -10]);
        expect(m[3]).toBe(1);
        expect(m[16 + 5]).toBe(0);
    });

    it('shows or hides them all, and counts time for the shader', () => {
        const holo = make();
        holo.setActive(false);
        expect(lite.setThinInstanceCount).toHaveBeenLastCalledWith(expect.anything(), 0);
        holo.power(() => 100);
        expect(lite.setThinInstanceCount).toHaveBeenLastCalledWith(expect.anything(), 0);
        holo.setActive(true);
        holo.update(0.25);

        expect(lite.setThinInstanceCount).toHaveBeenLastCalledWith(expect.anything(), 2);
        expect(lite.setShaderFloat).toHaveBeenCalledWith(expect.anything(), 'time', 0.25);
    });

    it('leaves the scene when disposed', () => {
        make().dispose();

        expect(lite.removeFromScene).toHaveBeenCalledOnce();
    });
});
