import {
	addToScene,
	createBox,
	createShaderMaterial,
	removeFromScene,
	setShaderFloat,
	type Mesh,
	type SceneContext,
	type ShaderMaterial
} from '@babylonjs/lite';
import { DisposableManager } from '../shared/disposable';
import type { ShaderManager } from '../shaders/manager';

export type LightningManagerProps = {
	scene: SceneContext;
	shaders: ShaderManager;
};

export const CLOUD_VOLUME_SIZE = 500;
export const CLOUD_VOLUME_HEIGHT = 120;

export class LightningManager {
	private readonly disposable: DisposableManager;
	private readonly shader: ShaderMaterial;
	private readonly cloudVolume: Mesh;

	private time = 0;

	constructor({ scene, shaders }: LightningManagerProps) {
		this.disposable = new DisposableManager();
		this.cloudVolume = createBox(scene.surface.engine, { size: CLOUD_VOLUME_SIZE });
		this.cloudVolume.name = 'cloudVolume';
		this.cloudVolume.pickable = false;
		this.cloudVolume.position.y = CLOUD_VOLUME_HEIGHT;

		this.shader = createShaderMaterial({
			name: 'lightning',
			...shaders.get('lightning'),
			attributes: ['position'],
			uniforms: [
				'world',
				'worldViewProjection',
				'cameraPosition',
				{ name: 'time', type: 'f32' },
				{ name: 'boxCentre', type: 'vec3<f32>', defaultValue: [0, CLOUD_VOLUME_HEIGHT, 0] }
			],
			// The raymarcher outputs coverage in alpha; blend it over the scene behind.
			needAlphaBlending: true,
			backFaceCulling: false
		});
		this.cloudVolume.material = this.shader;

		addToScene(scene, this.cloudVolume);
		this.disposable.addSubscriber(() => removeFromScene(scene, this.cloudVolume));
	}

	update = (dt: number) => {
		this.time += dt;
		setShaderFloat(this.shader, 'time', this.time);
	};

	dispose = () => {
		this.disposable.dispose();
	};
}
