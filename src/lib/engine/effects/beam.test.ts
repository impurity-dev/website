import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as lite from '@babylonjs/lite';
import { createFakeScene } from '#lib/_test/lite-mock';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import { Beam } from './beam';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));
beforeEach(() => vi.clearAllMocks());

const make = () => new Beam({ scene: createFakeScene() as never, shaders: { get: () => ({}) } as unknown as ShaderLibrary, name: 'b', tint: [1, 0.5, 0.2] });

describe('Beam', () => {
    it('is a cone in the scene, laid over everything solid, with the tint it was made with', () => {
        make();
        const options = (lite.createShaderMaterial as ReturnType<typeof vi.fn>).mock.calls[0][0];

        expect(lite.addToScene).toHaveBeenCalledOnce();
        expect(options.uniforms.find((u: { name: string }) => u.name === 'tint').defaultValue).toEqual([1, 0.5, 0.2]);
        expect(options.blendMode).toBe('additive');
    });

    it('is aimed from an apex to a tip, with a radius and a power', () => {
        const beam = make();
        beam.set({ apex: [1, 2, 3], tip: [4, 5, 6], radius: 7, power: 0.5 }, 0.25);

        expect(lite.setShaderVector3).toHaveBeenCalledWith(expect.anything(), 'apex', [1, 2, 3]);
        expect(lite.setShaderVector3).toHaveBeenCalledWith(expect.anything(), 'tip', [4, 5, 6]);
        expect(lite.setShaderFloat).toHaveBeenCalledWith(expect.anything(), 'radius', 7);
        expect(lite.setShaderFloat).toHaveBeenCalledWith(expect.anything(), 'power', 0.5);
        expect(lite.setShaderFloat).toHaveBeenCalledWith(expect.anything(), 'time', 0.25);
    });

    it('changes its colour only when the shape says so', () => {
        const beam = make();
        beam.set({ apex: [0, 0, 0], tip: [0, 1, 0], radius: 1, power: 1 }, 0);
        expect(lite.setShaderVector3).not.toHaveBeenCalledWith(expect.anything(), 'tint', expect.anything());
        beam.set({ apex: [0, 0, 0], tip: [0, 1, 0], radius: 1, power: 1, tint: [1, 0, 0] }, 0);

        expect(lite.setShaderVector3).toHaveBeenCalledWith(expect.anything(), 'tint', [1, 0, 0]);
    });

    it('collapses to a point with no radius when switched off, so it costs no pixels', () => {
        const beam = make();
        beam.set(undefined, 0.1);

        expect(lite.setShaderFloat).toHaveBeenCalledWith(expect.anything(), 'power', 0);
        expect(lite.setShaderFloat).toHaveBeenCalledWith(expect.anything(), 'radius', 0);
        expect(lite.setShaderVector3).toHaveBeenCalledWith(expect.anything(), 'apex', [0, 0, 0]);
        expect(lite.setShaderVector3).toHaveBeenCalledWith(expect.anything(), 'tip', [0, 0, 0]);
    });

    it('draws no radius for a shape of no power, and counts time across calls', () => {
        const beam = make();
        beam.set({ apex: [0, 0, 0], tip: [0, 1, 0], radius: 9, power: 0 }, 1);
        beam.set(undefined, 1);

        expect(lite.setShaderFloat).toHaveBeenCalledWith(expect.anything(), 'radius', 0);
        expect(lite.setShaderFloat).toHaveBeenLastCalledWith(expect.anything(), 'radius', 0);
        expect(lite.setShaderFloat).toHaveBeenCalledWith(expect.anything(), 'time', 2);
    });

    it('leaves the scene when disposed', () => {
        make().dispose();

        expect(lite.removeFromScene).toHaveBeenCalledOnce();
    });
});
