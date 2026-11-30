import {
	addToScene,
	createShaderMaterial,
	removeFromScene,
	setShaderFloat,
	setThinInstances,
	type Mesh,
	type SceneContext,
	type ShaderMaterial
} from '@babylonjs/lite';
import { DisposableManager } from '../shared/disposable';
import { translationToArray, type Vec3Tuple } from '../shared/math';
import type { ShaderManager } from '../shaders/manager';
import type { VoxelManager } from '../voxels/manager';

export type OceanManagerProps = {
	scene: SceneContext;
	size: number;
	spacing: number;
	voxelManager: VoxelManager;
	shaders: ShaderManager;
};

export const OCEAN_GLOW = {
	glowDeep: [0.03, 0.2, 0.6],
	glowMid: [0.0, 0.7, 0.65],
	glowCrest: [0.9, 0.6, 0.1]
} as const satisfies Record<string, Readonly<Vec3Tuple>>;

/**
 * Translation matrices for a `(2 * size)²` grid of voxels on the XZ plane,
 * covering `[-size, size)` cells on each axis, `spacing` units apart.
 */
export const buildOceanGrid = (size: number, spacing: number) => {
	const side = Math.max(0, 2 * size);
	const count = side * side;
	const matrices = new Float32Array(count * 16);
	let i = 0;
	for (let x = -size; x < size; x++) {
		for (let z = -size; z < size; z++) {
			translationToArray(x * spacing, 0, z * spacing, matrices, i++ * 16);
		}
	}
	return { matrices, count };
};

export class OceanManager {
	private readonly disposable: DisposableManager;
	private readonly voxel: Mesh;
	private readonly shader: ShaderMaterial;
	private time: number = 0;

	constructor({ scene, size, spacing, voxelManager, shaders }: OceanManagerProps) {
		this.disposable = new DisposableManager();
		this.voxel = voxelManager.getVoxel('ocean');
		this.shader = createShaderMaterial({
			name: 'ocean',
			...shaders.get('ocean'),
			attributes: ['position', 'normal'],
			uniforms: [
				'view',
				'viewProjection',
				{ name: 'time', type: 'f32' },
				{ name: 'glowDeep', type: 'vec3<f32>', defaultValue: OCEAN_GLOW.glowDeep },
				{ name: 'glowMid', type: 'vec3<f32>', defaultValue: OCEAN_GLOW.glowMid },
				{ name: 'glowCrest', type: 'vec3<f32>', defaultValue: OCEAN_GLOW.glowCrest }
			],
			backFaceCulling: true
		});
		this.voxel.material = this.shader;

		const { matrices, count } = buildOceanGrid(size, spacing);
		setThinInstances(this.voxel, matrices, count);

		addToScene(scene, this.voxel);
		this.disposable.addSubscriber(() => removeFromScene(scene, this.voxel));
	}

	update = (dt: number) => {
		this.time += dt;
		setShaderFloat(this.shader, 'time', this.time);
	};

	dispose = () => this.disposable.dispose();
}
