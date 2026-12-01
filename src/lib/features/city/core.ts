import {
	addToScene,
	createBox,
	createStandardMaterial,
	removeFromScene,
	setThinInstances,
	type Mesh,
	type SceneContext,
	type Vec3
} from '@babylonjs/lite';
import {
	composeToArray,
	quatFromEulerToRef,
	type QuatTuple,
	type Vec3Tuple
} from '$lib/engine/shared/math';

export type CoreVoxel = {
	base: Vec3Tuple;
	scale: number;
	offset: number;
};

export const CORE_RADIUS = 2.2;
export const CORE_SPACING = 0.28;
/** Fraction of candidate voxels randomly culled for a ragged silhouette. */
export const CORE_CULL_CHANCE = 0.15;

/**
 * Fill a sphere of `radius` with voxels on a `spacing` grid, randomly dropping
 * ~{@link CORE_CULL_CHANCE} of them. `random` is injectable for deterministic tests.
 */
export const generateCoreVoxels = (
	radius = CORE_RADIUS,
	spacing = CORE_SPACING,
	random: () => number = Math.random
): CoreVoxel[] => {
	const voxels: CoreVoxel[] = [];
	for (let x = -radius; x <= radius; x += spacing) {
		for (let y = -radius; y <= radius; y += spacing) {
			for (let z = -radius; z <= radius; z += spacing) {
				if (Math.sqrt(x * x + y * y + z * z) > radius) continue;
				if (random() > 1 - CORE_CULL_CHANCE) continue;
				voxels.push({
					base: [x, y, z],
					scale: 0.9 + random() * 0.3,
					offset: random() * 100
				});
			}
		}
	}
	return voxels;
};

type Scratch = { pos: Vec3Tuple; scale: Vec3Tuple; quat: QuatTuple };
const createScratch = (): Scratch => ({ pos: [0, 0, 0], scale: [1, 1, 1], quat: [0, 0, 0, 1] });

/** Write each voxel's animated world matrix for `time` into `out` (16 floats per voxel). */
export const writeCoreMatrices = (
	voxels: readonly CoreVoxel[],
	time: number,
	out: Float32Array,
	scratch: Scratch = createScratch()
): Float32Array => {
	const { pos, scale, quat } = scratch;
	for (let i = 0; i < voxels.length; i++) {
		const v = voxels[i];
		const [px, py, pz] = v.base;
		const dist = Math.sqrt(px * px + py * py + pz * pz);

		// CORE SPIN FIELD
		const angle = time * 0.4 + dist * 0.8;
		const c = Math.cos(angle);
		const s = Math.sin(angle);
		const rx = px * c - pz * s;
		const rz = px * s + pz * c;

		// BREATHING — keep structure centered
		const pulse = 1 + Math.sin(time * 2 + v.offset) * 0.1;
		pos[0] = rx * pulse;
		pos[1] = py * pulse + Math.sin(time + v.offset) * 0.05; // subtle float
		pos[2] = rz * pulse;

		// ROTATION
		quatFromEulerToRef(time * 0.2, time * 0.3 + v.offset, 0, quat);

		// SCALE
		const sc = v.scale * (1 + Math.sin(time + v.offset) * 0.05);
		scale[0] = scale[1] = scale[2] = sc;

		composeToArray(scale, quat, pos, out, i * 16);
	}
	return out;
};

export class CoreManager {
	private readonly scene: SceneContext;
	private readonly voxelMesh: Mesh;
	private readonly matrices: Float32Array;
	private readonly voxels: CoreVoxel[];
	private readonly scratch = createScratch();

	private time = 0;

	constructor({ scene, position, id }: { scene: SceneContext; position: Vec3; id: string }) {
		this.scene = scene;

		// VOXEL SOURCE
		this.voxelMesh = createBox(scene.surface.engine, { size: 1 });
		this.voxelMesh.name = id;
		this.voxelMesh.position.copyFrom(position);

		const mat = createStandardMaterial();
		mat.emissiveColor = [0.08, 0.8, 0.25];
		mat.diffuseColor = [0.01, 0.01, 0.01];
		mat.specularColor = [0, 0, 0];
		this.voxelMesh.material = mat;

		// BUILD VOXELS
		this.voxels = generateCoreVoxels();
		this.matrices = writeCoreMatrices(
			this.voxels,
			0,
			new Float32Array(this.voxels.length * 16),
			this.scratch
		);
		setThinInstances(this.voxelMesh, this.matrices, this.voxels.length);
		addToScene(scene, this.voxelMesh);
	}

	update(dt: number) {
		this.time += dt;
		writeCoreMatrices(this.voxels, this.time, this.matrices, this.scratch);
		// Re-submitting the same buffer bumps the thin-instance version so Lite re-uploads it.
		setThinInstances(this.voxelMesh, this.matrices, this.voxels.length);
	}

	dispose = () => removeFromScene(this.scene, this.voxelMesh);
}
