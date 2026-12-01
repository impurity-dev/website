import { describe, expect, it, vi } from 'vitest';
import { setShaderFloat, setShaderVector3, type ShaderMaterial } from '@babylonjs/lite';
import { applyStorm, createStormState, STORM_UNIFORMS } from './storm';

vi.mock('@babylonjs/lite', () => import('$lib/test/lite-mock'));

describe('storm', () => {
	it('starts dark', () => {
		expect(createStormState()).toEqual({ flash: 0, position: [0, 0, 0] });
	});

	it('declares the uniforms the storm chunk reads', () => {
		expect(STORM_UNIFORMS.map((u) => u.name)).toEqual(['flash', 'flashPos']);
	});

	it('pushes the flash and its position into a material', () => {
		const material = {} as ShaderMaterial;

		applyStorm(material, { flash: 0.7, position: [1, 2, 3] });

		expect(setShaderFloat).toHaveBeenCalledWith(material, 'flash', 0.7);
		expect(setShaderVector3).toHaveBeenCalledWith(material, 'flashPos', [1, 2, 3]);
	});
});
