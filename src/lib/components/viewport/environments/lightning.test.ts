import { describe, expect, it, vi } from 'vitest';
import {
	addToScene,
	createBox,
	createShaderMaterial,
	removeFromScene,
	setShaderFloat,
	type Mesh
} from '@babylonjs/lite';
import { createFakeScene } from '$lib/test/lite-mock';
import { declaredUniforms, referencedFields } from '$lib/test/shader-uniforms';
import { ShaderManager } from '../shaders/manager';
import { CLOUD_VOLUME_HEIGHT, CLOUD_VOLUME_SIZE, LightningManager } from './lightning';

vi.mock('@babylonjs/lite', () => import('$lib/test/lite-mock'));

const setup = () => {
	const scene = createFakeScene();
	const shaders = new ShaderManager();
	const lightning = new LightningManager({ scene, shaders });
	const volume = vi.mocked(createBox).mock.results[0].value as unknown as Mesh;
	const options = vi.mocked(createShaderMaterial).mock.calls[0][0];
	const material = vi.mocked(createShaderMaterial).mock.results[0].value;
	return { scene, shaders, lightning, volume, options, material };
};

describe('LightningManager', () => {
	it('builds an elevated cloud volume and adds it to the scene', () => {
		const { scene, volume, material } = setup();

		expect(createBox).toHaveBeenCalledWith(scene.surface.engine, { size: CLOUD_VOLUME_SIZE });
		expect(volume.position.y).toBe(CLOUD_VOLUME_HEIGHT);
		expect(volume.material).toBe(material);
		expect(addToScene).toHaveBeenCalledWith(scene, volume);
	});

	it('renders the raymarched volume blended and double-sided', () => {
		const { options } = setup();
		expect(options).toMatchObject({ needAlphaBlending: true, backFaceCulling: false });
	});

	it('centres the raymarch box on the volume', () => {
		const { options } = setup();
		expect(options.uniforms).toContainEqual(
			expect.objectContaining({ name: 'boxCentre', defaultValue: [0, CLOUD_VOLUME_HEIGHT, 0] })
		);
	});

	it('declares every uniform the WGSL reads', () => {
		const { shaders, options } = setup();
		const { vertexSource, fragmentSource } = shaders.get('lightning');
		const declared = declaredUniforms(options.uniforms);

		for (const source of [vertexSource, fragmentSource]) {
			for (const name of referencedFields(source, 'shaderUniforms'))
				expect(declared).toContain(name);
			for (const name of referencedFields(source, 'shaderSystem')) expect(declared).toContain(name);
		}
	});

	it('accumulates time on update', () => {
		const { lightning, material } = setup();

		lightning.update(1);
		lightning.update(2);

		expect(setShaderFloat).toHaveBeenLastCalledWith(material, 'time', 3);
	});

	it('removes the volume on dispose', () => {
		const { scene, lightning, volume } = setup();

		lightning.dispose();

		expect(removeFromScene).toHaveBeenCalledWith(scene, volume);
	});
});
