import { describe, expect, it, vi } from 'vitest';
import { addToScene, createShaderMaterial, removeFromScene, setShaderFloat, setThinInstances, type Mesh } from '@babylonjs/lite';
import { createFakeScene } from '#lib/_test/lite-mock';
import { seededRandom } from '#lib/_test/random';
import { undeclaredUniforms } from '#lib/_test/shader-uniforms';
import { ShaderLibrary } from '#lib/engine/shaders/library';
import { buildRainStreaks, RAIN, RainEmitter } from './rain';
import { createStormState } from './storm';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));

describe('buildRainStreaks', () => {
    const options = { ...RAIN, count: 200 };
    const { matrices, count } = buildRainStreaks(options, seededRandom(2));

    it('scatters streaks through the rain box', () => {
        expect(count).toBe(200);
        for (let i = 0; i < count; i++) {
            const [x, y, z] = matrices.subarray(i * 16 + 12, i * 16 + 15);
            expect(x).toBeGreaterThanOrEqual(0);
            expect(x).toBeLessThan(2 * options.radius);
            expect(y).toBeGreaterThanOrEqual(0);
            expect(y).toBeLessThan(options.height);
            expect(z).toBeGreaterThanOrEqual(0);
            expect(z).toBeLessThan(2 * options.radius);
        }
    });

    it('makes thin streaks whose long axis points down along the wind', () => {
        const axis = Array.from(matrices.subarray(4, 7));
        expect(Math.hypot(...axis)).toBeCloseTo(options.length);
        expect(axis[1]).toBeLessThan(0);
        expect(Math.sign(axis[0])).toBe(Math.sign(options.wind[0]));
        expect(matrices[0]).toBeCloseTo(options.thickness);
        expect(matrices[10]).toBeCloseTo(options.thickness);
    });
});

describe('RainManager', () => {
    it('adds camera-following rain lit by the storm', () => {
        const scene = createFakeScene();
        const shaders = new ShaderLibrary();
        const rain = new RainEmitter({ scene, shaders, options: { ...RAIN, count: 10 } });
        const mesh = vi.mocked(addToScene).mock.calls[0][1] as Mesh;
        const options = vi.mocked(createShaderMaterial).mock.calls[0][0];
        const material = vi.mocked(createShaderMaterial).mock.results[0].value;

        expect(setThinInstances).toHaveBeenCalledWith(mesh, expect.any(Float32Array), 10);
        expect(undeclaredUniforms(shaders.get('rain'), options.uniforms)).toEqual([]);

        rain.update(1, { ...createStormState(), flash: 1 });
        rain.dispose();

        expect(setShaderFloat).toHaveBeenCalledWith(material, 'time', 1);
        expect(setShaderFloat).toHaveBeenCalledWith(material, 'flash', 1);
        expect(removeFromScene).toHaveBeenCalledWith(scene, mesh);
    });
});
