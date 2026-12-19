import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as lite from '@babylonjs/lite';
import { applyStorm, createStormState, STORM_UNIFORMS } from './storm';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));
beforeEach(() => vi.clearAllMocks());

describe('the storm', () => {
    it('begins dark, the light nowhere', () => {
        expect(createStormState()).toEqual({ flash: 0, position: [0, 0, 0] });
    });

    it('declares the two uniforms its shader chunk reads', () => {
        expect(STORM_UNIFORMS.map((u) => u.name)).toEqual(['flash', 'flashPos']);
    });

    it('hands a flash and where it came from to a material', () => {
        const material = {} as never;
        applyStorm(material, { flash: 0.7, position: [1, 2, 3] });

        expect(lite.setShaderFloat).toHaveBeenCalledWith(material, 'flash', 0.7);
        expect(lite.setShaderVector3).toHaveBeenCalledWith(material, 'flashPos', [1, 2, 3]);
    });
});
