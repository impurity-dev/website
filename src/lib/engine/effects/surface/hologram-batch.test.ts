import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as lite from '@babylonjs/lite';
import { createFakeScene } from '#lib/_test/lite-mock';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import { Hologram, yawOf } from './hologram';
import { HologramBatch } from './hologram-batch';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));
beforeEach(() => vi.clearAllMocks());

const sheets = () => [
    new Hologram({ transform: { position: [1, 2, 3], rotation: [0, yawOf([0, 2]), 0], scale: [10, 20, 1] }, tint: [1, 0.5, 0.25] }),
    new Hologram({ transform: { position: [4, 5, 6], rotation: [0, yawOf([3, 0]), 0], scale: [8, 6, 1] }, tint: [0, 1, 0] })
];
const make = (holograms = sheets()) => new HologramBatch({ scene: createFakeScene() as never, shaders: { get: () => ({}) } as unknown as ShaderLibrary, name: 'holo', holograms });
const laid = () => (lite.setThinInstances as ReturnType<typeof vi.fn>).mock.calls.at(-1)![1] as Float32Array;

describe('HologramBatch', () => {
    it('lays each hologram as a matrix, in order, all lit at first', () => {
        make();
        const m = laid();

        expect(m).toHaveLength(32);
        expect(Array.from(m.slice(12, 16))).toEqual([1, 2, 3, 1]);
        expect(Array.from(m.slice(28, 32))).toEqual([4, 5, 6, 1]);
        expect([m[5], m[16 + 5]]).toEqual([20, 6]);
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

    it('lays again once one is placed or painted, not before', () => {
        const [a, b] = sheets();
        const holo = make([a, b]);
        vi.clearAllMocks();
        holo.power(() => 100);
        expect(lite.setThinInstances).not.toHaveBeenCalled();
        b.paint([1, 1, 1]);
        holo.power(() => 100);

        expect(lite.setThinInstances).toHaveBeenCalledTimes(1);
        expect(laid()[16 + 3]).toBe(1);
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

    it('takes more holograms and gives them up, laying the series again', () => {
        const [a, b] = sheets();
        const holo = make([a]);
        holo.add(b);
        expect(holo.size).toBe(2);
        expect(laid()).toHaveLength(32);
        holo.remove(a);
        holo.remove(a);
        expect(holo.size).toBe(1);
        expect(laid()).toHaveLength(16);
        expect(laid()[12]).toBe(4);
    });

    it('leaves the scene when disposed', () => {
        make().dispose();

        expect(lite.removeFromScene).toHaveBeenCalledOnce();
    });
});
