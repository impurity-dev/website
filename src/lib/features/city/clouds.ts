import {
	addToScene,
	createBox,
	createShaderMaterial,
	removeFromScene,
	setShaderFloat,
	setThinInstanceCount,
	setThinInstances,
	type Mesh,
	type SceneContext,
	type ShaderMaterial
} from '@babylonjs/lite';
import { DisposableManager } from '$lib/engine/shared/disposable';
import { composeToArray } from '$lib/engine/shared/math';
import { tileableFbm } from '$lib/engine/shared/noise';
import type { ShaderManager } from '$lib/engine/shaders/manager';
import { applyStorm, STORM_UNIFORMS, type StormState } from './storm';

export type CloudOptions = {
	/** The cloud tile spans [-extent, extent) on X and Z and repeats around the camera. */
	extent: number;
	/** Height of the cloud base. */
	baseY: number;
	/** Grid step between cloud voxels; voxels are scaled to match. */
	voxelSize: number;
	/** Noise level above which the sky is overcast (lower = more coverage). */
	threshold: number;
	/** Most voxels a column can stack above the base. */
	maxThickness: number;
	seed: number;
};

export const CLOUDS: CloudOptions = {
	extent: 288,
	// far above everything but the tower, which climbs on up into it
	baseY: 214,
	voxelSize: 8,
	threshold: 0.36,
	maxThickness: 4,
	seed: 7
};

/** World units per second the ceiling drifts, on X and Z. */
export const CLOUD_WIND: [number, number] = [0.8, 1.4];
/** Radii around the tower over which the ceiling parts. */
export const CLOUD_CLEARING: [number, number] = [10, 34];
/** Clouds are high and big; fog them as if they were this fraction as far away. */
export const CLOUD_FOG_SCALE = 0.24;

/**
 * A storm ceiling on a seamless tile: for each column, tileable fBm decides whether it
 * is overcast and how thick (and low-hanging) the cloud is there.
 */
export const generateCloudVoxels = (options: CloudOptions = CLOUDS) => {
	const { extent, baseY, voxelSize: s, threshold, maxThickness, seed } = options;
	const columns = Math.round((2 * extent) / s);
	const positions: number[] = [];

	for (let i = 0; i < columns; i++) {
		for (let j = 0; j < columns; j++) {
			const n = tileableFbm(i / columns, j / columns, 4, 4, seed);
			if (n < threshold) continue;
			const density = Math.min(1, (n - threshold) / (1 - threshold) / 0.45);
			const thickness = 1 + Math.round(density * (maxThickness - 1));
			// Denser cloud also sags lower: a bruised, uneven underside.
			const sag = Math.round(density * 2);
			const x = -extent + i * s;
			const z = -extent + j * s;
			for (let k = -sag; k < thickness - sag; k++) positions.push(x, baseY + k * s, z);
		}
	}

	const count = positions.length / 3;
	const matrices = new Float32Array(count * 16);
	const scale = s * 1.02; // a hair oversized so neighbours never show cracks
	for (let i = 0; i < count; i++) {
		composeToArray(
			[scale, scale, scale],
			[0, 0, 0, 1],
			[positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]],
			matrices,
			i * 16
		);
	}
	return { matrices, count, columns };
};

export class CloudManager {
	private readonly disposable = new DisposableManager();
	private readonly mesh: Mesh;
	private readonly material: ShaderMaterial;
	private readonly total: number;
	private time = 0;

	constructor({
		scene,
		shaders,
		options = CLOUDS
	}: {
		scene: SceneContext;
		shaders: ShaderManager;
		options?: CloudOptions;
	}) {
		this.mesh = createBox(scene.surface.engine, { size: 1 });
		this.mesh.name = 'clouds';
		this.mesh.pickable = false;
		this.material = createShaderMaterial({
			name: 'clouds',
			...shaders.get('clouds'),
			attributes: ['position', 'normal'],
			uniforms: [
				'view',
				'viewProjection',
				'cameraPosition',
				{ name: 'time', type: 'f32' },
				{ name: 'cloudWind', type: 'vec2<f32>', defaultValue: CLOUD_WIND },
				{ name: 'cloudClearing', type: 'vec2<f32>', defaultValue: CLOUD_CLEARING },
				{ name: 'cloudExtent', type: 'f32', defaultValue: options.extent },
				{ name: 'fogScale', type: 'f32', defaultValue: CLOUD_FOG_SCALE },
				...STORM_UNIFORMS
			]
		});
		this.mesh.material = this.material;

		const { matrices, count } = generateCloudVoxels(options);
		this.total = count;
		setThinInstances(this.mesh, matrices, count);

		addToScene(scene, this.mesh);
		this.disposable.addSubscriber(() => removeFromScene(scene, this.mesh));
	}

	update = (dt: number, storm: StormState) => {
		this.time += dt;
		setShaderFloat(this.material, 'time', this.time);
		applyStorm(this.material, storm);
	};

	setActive = (active: boolean) => setThinInstanceCount(this.mesh, active ? this.total : 0);

	dispose = () => this.disposable.dispose();
}
