import { MeshBuilder, type Mesh, type Scene } from '@babylonjs/core';
import { DisposableManager } from '../shared/disposable';

export class VoxelManager {
	private readonly voxel: Mesh;
	private readonly disposable: DisposableManager;

	constructor({ scene }: { scene: Scene }) {
		this.voxel = MeshBuilder.CreateBox('voxel', { size: 1 }, scene);
		this.voxel.isPickable = false;
		this.voxel.doNotSyncBoundingInfo = true;
		this.voxel.alwaysSelectAsActiveMesh = true;
		this.disposable = new DisposableManager();
		this.disposable.add(this.voxel);
	}

	getVoxel = (id: string) => this.voxel.clone(id);

	dispose = () => this.disposable.dispose();
}
