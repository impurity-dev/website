import type { SceneContext } from '@babylonjs/lite';
import { OceanManager } from './ocean';
import { LightningManager } from './lightning';
import { VoxelManager } from '../voxels/manager';
import { DisposableManager } from '../shared/disposable';
import { RenderingManager } from './rendering';
import type { ShaderManager } from '../shaders/manager';

export type EnvironmentManagerProps = {
	scene: SceneContext;
	shaders: ShaderManager;
};

export const OCEAN_SIZE = 100;
export const OCEAN_SPACING = 1.2;

export class EnvironmentManager {
	private readonly disposable: DisposableManager;
	private readonly voxelManager: VoxelManager;
	private readonly oceanManager: OceanManager;
	private readonly lightningManager: LightningManager;
	private readonly renderingManager: RenderingManager;

	constructor(props: EnvironmentManagerProps) {
		const { scene, shaders } = props;
		this.disposable = new DisposableManager();

		this.renderingManager = new RenderingManager({ scene, shaders });
		this.voxelManager = new VoxelManager({ engine: scene.surface.engine });
		this.oceanManager = new OceanManager({
			scene,
			shaders,
			voxelManager: this.voxelManager,
			size: OCEAN_SIZE,
			spacing: OCEAN_SPACING
		});
		this.lightningManager = new LightningManager({ scene, shaders });

		this.disposable.add(this.renderingManager);
		this.disposable.add(this.oceanManager);
		this.disposable.add(this.lightningManager);
	}

	/** Call once after `registerScene`. */
	onRegistered = () => this.renderingManager.onRegistered();

	update(dt: number) {
		this.oceanManager.update(dt);
		this.lightningManager.update(dt);
	}

	dispose = () => this.disposable.dispose();
}
