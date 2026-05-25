import { Scene } from '@babylonjs/core';
import type { CameraController } from '../cameras/controller';
import { OceanManager } from './ocean';
import { LightningManager } from './lightning';
import { VoxelManager } from '../voxels/manager';
import { DisposableManager } from '../shared/disposable';
import { RenderingManager } from './rendering';

export type EnvironmentManagerProps = {
	scene: Scene;
	camera: CameraController;
};

export class EnvironmentManager {
	private readonly scene: Scene;
	private readonly cameraController: CameraController;
	private readonly disposable: DisposableManager;
	private readonly voxelManager: VoxelManager;
	private readonly oceanManager: OceanManager;
	private readonly lightningManager: LightningManager;
	private readonly renderingManager: RenderingManager;

	constructor(props: EnvironmentManagerProps) {
		const { scene, camera } = props;
		this.scene = scene;
		this.cameraController = camera;
		this.disposable = new DisposableManager();

		this.renderingManager = new RenderingManager({ scene, camera: camera.camera });
		this.voxelManager = new VoxelManager({ scene });
		this.oceanManager = new OceanManager({
			scene,
			voxelManager: this.voxelManager,
			size: 100,
			spacing: 1.2
		});
		this.lightningManager = new LightningManager({ scene });

		this.disposable.add(this.renderingManager);
		this.disposable.add(this.voxelManager);
		this.disposable.add(this.oceanManager);
		this.disposable.add(this.lightningManager);
	}

	update(dt: number) {
		this.oceanManager.update(dt);
		this.lightningManager.update(dt);
	}

	dispose = () => this.disposable.dispose();
}
