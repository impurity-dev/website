import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as lite from '@babylonjs/lite';
import { createFakeScene } from '#lib/_test/lite-mock';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import { Portal } from './portal';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));
beforeEach(() => vi.clearAllMocks());

const make = (round = false) =>
    new Portal({
        scene: createFakeScene() as never,
        shaders: { get: () => ({}) } as unknown as ShaderLibrary,
        spec: { at: [1, 2, 3], facing: [0, 0, 1], half: [2, 3], round, tint: [0.1, 0.9, 0.4] }
    });

describe('Portal', () => {
    it('is a sheet across the doorway, facing out of it, hidden until it burns', () => {
        make();
        const [, matrix, count] = (lite.setThinInstances as ReturnType<typeof vi.fn>).mock.calls[0];

        expect(count).toBe(1);
        // across (along x for a door facing +z), the width and height, and where it stands
        expect(Array.from(matrix as Float32Array)).toEqual([4, 0, -0, 0, 0, 6, 0, 0, 0, 0, 1, 0, 1, 2, 3, 1]);
        expect(lite.setThinInstanceCount).toHaveBeenCalledWith(expect.anything(), 0);
        expect(lite.addToScene).toHaveBeenCalledOnce();
    });

    it('takes its tint and whether it is round from the spec', () => {
        make(true);

        expect(lite.setShaderUniform).toHaveBeenCalledWith(expect.anything(), 'tint', [0.1, 0.9, 0.4]);
        expect(lite.setShaderFloat).toHaveBeenCalledWith(expect.anything(), 'round', 1);
    });

    it('shows once it burns, and only once, then hides when it does not', () => {
        const portal = make();
        vi.clearAllMocks();
        portal.update(0.1, 0);
        expect(lite.setThinInstanceCount).not.toHaveBeenCalled();
        portal.update(0.1, 0.5);
        portal.update(0.1, 0.8);
        expect(lite.setThinInstanceCount).toHaveBeenCalledTimes(1);
        portal.update(0.1, 0);

        expect(lite.setThinInstanceCount).toHaveBeenLastCalledWith(expect.anything(), 0);
        expect(lite.setShaderFloat).toHaveBeenCalledWith(expect.anything(), 'power', 0.8);
    });

    it('counts time for the shader', () => {
        const portal = make();
        portal.update(0.25, 1);
        portal.update(0.25, 1);

        expect(lite.setShaderFloat).toHaveBeenLastCalledWith(expect.anything(), 'power', 1);
        expect(lite.setShaderFloat).toHaveBeenCalledWith(expect.anything(), 'time', 0.5);
    });

    it('goes when put out, but does nothing when told it is active', () => {
        const portal = make();
        portal.update(0.1, 1);
        vi.clearAllMocks();
        portal.setActive(true);
        expect(lite.setThinInstanceCount).not.toHaveBeenCalled();
        portal.setActive(false);
        portal.update(0.1, 1);

        expect(lite.setThinInstanceCount).toHaveBeenCalledWith(expect.anything(), 0);
        expect(lite.setThinInstanceCount).toHaveBeenLastCalledWith(expect.anything(), 1);
    });

    it('leaves the scene when disposed', () => {
        make().dispose();

        expect(lite.removeFromScene).toHaveBeenCalledOnce();
    });
});
