import { createBox, type EngineContext, type Mesh } from '@babylonjs/lite';

/**
 * Factory for unit-cube voxel meshes. Lite meshes are plain data that callers add to
 * (and remove from) the scene themselves, so each consumer owns the voxel it receives.
 */
export class VoxelManager {
	private readonly engine: EngineContext;

	constructor({ engine }: { engine: EngineContext }) {
		this.engine = engine;
	}

	getVoxel = (id: string): Mesh => {
		const voxel = createBox(this.engine, { size: 1 });
		voxel.name = id;
		voxel.pickable = false;
		return voxel;
	};
}
