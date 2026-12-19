import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as lite from '@babylonjs/lite';
import { createFakeScene } from '#lib/_test/lite-mock';
import { seededRandom } from '#lib/_test/random';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import { createStormState } from './storm';
import { groundSpray, SPLASH_COUNT, SprayEmitter } from './spray';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));
beforeEach(() => vi.clearAllMocks());

describe('groundSpray', () => {
    it('throws more the higher the ground has come, from two fifths to the whole', () => {
        expect(groundSpray([0, 0], 0, seededRandom(1)).count).toBe(Math.round(SPLASH_COUNT * 0.4));
        expect(groundSpray([0, 0], 1, seededRandom(1)).count).toBe(SPLASH_COUNT);
        expect(groundSpray([0, 0], 9, seededRandom(1)).count).toBe(SPLASH_COUNT);
        expect(groundSpray([0, 0], -4, seededRandom(1)).count).toBe(Math.round(SPLASH_COUNT * 0.4));
    });

    it('packs a matrix and four numbers of colour for each, round the place asked', () => {
        const { matrices, colors, count } = groundSpray([100, 50], 1, seededRandom(1));

        expect(matrices).toHaveLength(count * 16);
        expect(colors).toHaveLength(count * 4);
        for (let i = 0; i < count; i++) {
            expect(Math.abs(matrices[i * 16 + 12] - 100)).toBeLessThanOrEqual(1.5);
            expect(Math.abs(matrices[i * 16 + 14] - 50)).toBeLessThanOrEqual(1.5);
            expect(Math.hypot(colors[i * 4], colors[i * 4 + 1])).toBeCloseTo(1);
        }
    });

    it('is the same for the same random', () => {
        expect(groundSpray([1, 2], 0.5, seededRandom(4))).toEqual(groundSpray([1, 2], 0.5, seededRandom(4)));
    });
});

describe('SprayEmitter', () => {
    const make = () => {
        const scene = createFakeScene();
        const emitter = new SprayEmitter({ scene: scene as never, shaders: { get: () => ({}) } as unknown as ShaderLibrary });
        return { emitter, scene };
    };

    it('puts the sea’s spray and the ground’s into the scene, the ground’s hidden until a splash', () => {
        make();

        expect(lite.addToScene).toHaveBeenCalledTimes(2);
        expect(lite.setThinInstanceCount).toHaveBeenCalledWith(expect.anything(), 0);
    });

    it('throws a splash where the ground came up, unless less motion is asked for', () => {
        const { emitter } = make();
        vi.clearAllMocks();
        emitter.splash([1, 2], 1, true);
        expect(lite.setThinInstances).not.toHaveBeenCalled();
        emitter.splash([1, 2], 1, false, seededRandom(1));

        expect(lite.setThinInstances).toHaveBeenCalledOnce();
        expect(lite.setThinInstanceColors).toHaveBeenCalledOnce();
    });

    it('hides the splash again once its seconds are up, and the clock reaches the shader', () => {
        const { emitter } = make();
        emitter.splash([0, 0], 1, false, seededRandom(1));
        vi.clearAllMocks();
        emitter.update(0.5, createStormState());
        expect(lite.setThinInstanceCount).not.toHaveBeenCalled();
        emitter.update(1, createStormState());

        expect(lite.setThinInstanceCount).toHaveBeenCalledWith(expect.anything(), 0);
        expect(lite.setShaderFloat).toHaveBeenCalledWith(expect.anything(), 'time', 1.5);
    });

    it('puts all of it out when set inactive, and throws no splash then', () => {
        const { emitter } = make();
        emitter.setActive(false);
        vi.clearAllMocks();
        emitter.splash([0, 0], 1, false);
        expect(lite.setThinInstances).not.toHaveBeenCalled();
        emitter.setActive(true);

        expect(lite.setThinInstanceCount).toHaveBeenCalledWith(expect.anything(), expect.any(Number));
        expect((lite.setThinInstanceCount as ReturnType<typeof vi.fn>).mock.calls.at(-1)![1]).toBeGreaterThan(0);
    });

    it('takes itself out of the scene when disposed', () => {
        const { emitter } = make();
        emitter.dispose();

        expect(lite.removeFromScene).toHaveBeenCalledTimes(2);
    });
});
