import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as lite from '@babylonjs/lite';
import { createFakeScene } from '#lib/_test/lite-mock';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import { GREAT, THROAT } from './mouth';
import { Throat, throatDisc } from './throat';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));
beforeEach(() => vi.clearAllMocks());

describe('throatDisc', () => {
    it('is a flat disc, wide enough to pass the gums either way, behind the teeth', () => {
        const m = new Float32Array(16);
        throatDisc().writeMatrix(m, 0);
        const side = GREAT.radius * THROAT.radius * 2;

        expect(m).toHaveLength(16);
        expect([m[0], m[10]]).toEqual([side, side].map(Math.fround));
        expect(m[5]).toBeCloseTo(0.1);
        expect(m[15]).toBe(1);
    });
});

describe('Throat', () => {
    const make = () => new Throat({ scene: createFakeScene() as never, shaders: { get: () => ({}) } as unknown as ShaderLibrary });

    it('lies in the scene hidden until the shutter gives way', () => {
        make();

        expect(lite.addToScene).toHaveBeenCalledOnce();
        expect(lite.setThinInstanceCount).toHaveBeenCalledWith(expect.anything(), 0);
    });

    it('shows once the mouth begins to open, and only once, with how far open it is', () => {
        const throat = make();
        vi.clearAllMocks();
        throat.update(0.1, undefined);
        expect(lite.setThinInstanceCount).not.toHaveBeenCalled();
        throat.update(0.1, 0.5);
        throat.update(0.1, 0.6);

        expect(lite.setThinInstanceCount).toHaveBeenCalledTimes(1);
        expect(lite.setThinInstanceCount).toHaveBeenCalledWith(expect.anything(), 1);
        expect(lite.setShaderFloat).toHaveBeenCalledWith(expect.anything(), 'open', expect.any(Number));
    });

    it('goes when put out, and leaves the scene when disposed', () => {
        const throat = make();
        throat.update(0.1, 5);
        vi.clearAllMocks();
        throat.setActive(false);
        expect(lite.setThinInstanceCount).toHaveBeenCalledWith(expect.anything(), 0);
        throat.dispose();

        expect(lite.removeFromScene).toHaveBeenCalledOnce();
    });
});
