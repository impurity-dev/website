import { describe, expect, it, vi } from 'vitest';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));

import { createFakeScene, setShaderFloat, setThinInstanceCount } from '#lib/_test/lite-mock';
import { SteamEmitter, steamSeeds } from './steam';
import { seededRandom } from '#lib/_test/random';
import type { ShaderLibrary } from '#lib/engine/shaders/library';

const shaders = { get: () => ({ vertex: '', fragment: '' }) } as unknown as ShaderLibrary;
const options = {
    at: [1, 2, 3] as [number, number, number],
    drift: [0.5, 0] as [number, number],
    puffs: 12,
    life: 3,
    rise: 6,
    size: 2,
    strength: 0.2
};

describe('steam', () => {
    it('spreads its puffs evenly through the cycle, so it never comes in bursts', () => {
        const { matrices, count } = steamSeeds(12, seededRandom(4));
        const moments = Array.from({ length: count }, (_, i) => matrices[i * 16 + 12]).sort();
        moments.slice(1).forEach((m, i) => expect(m - moments[i]).toBeLessThan(2 / count));
        expect(moments.every((m) => m >= 0 && m < 1)).toBe(true);
    });

    it('is laid over what is behind it, never hiding it, and drawn after the solid world', () => {
        const plume = new SteamEmitter({
            scene: createFakeScene() as never,
            shaders,
            name: 'steam',
            options
        });
        const material = (plume as unknown as { material: Record<string, unknown> }).material;
        expect(material).toMatchObject({ blendMode: 'alpha', depthWrite: false });
        plume.update(0.5);
        expect(setShaderFloat).toHaveBeenCalledWith(material, 'time', 0.5);
        plume.setActive(false);
        expect(setThinInstanceCount).toHaveBeenLastCalledWith(expect.anything(), 0);
    });
});
