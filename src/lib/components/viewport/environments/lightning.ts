import { Mesh, MeshBuilder, ShaderMaterial, type Scene } from '@babylonjs/core';
import { DisposableManager } from '../shared/disposable';

export type LightningManagerProps = {
	scene: Scene;
};

export class LightningManager {
	private readonly scene: Scene;
	private readonly disposable: DisposableManager;
	private readonly shader: ShaderMaterial;
	private readonly cloudVolume: Mesh;

	private time = 0;

	constructor({ scene }: LightningManagerProps) {
		this.scene = scene;
		this.disposable = new DisposableManager();
		this.cloudVolume = MeshBuilder.CreateBox('cloudVolume', { size: 500 }, scene);
		this.cloudVolume.position.y = 120;
		this.shader = new ShaderMaterial(
			'lightning',
			this.scene,
			{
				vertex: 'lightning',
				fragment: 'lightning'
			},
			{
				attributes: ['position'],
				uniforms: [
					'world',
					'worldViewProjection',
					'time',
					'cameraPosition',
					'boxCentre',
					'vFogInfos',
					'vFogColor'
				]
			}
		);
		this.shader.backFaceCulling = false;
		this.cloudVolume.material = this.shader;
	}

	update = (dt: number) => {
		this.time += dt;
		this.shader.setFloat('time', this.time);
		this.shader.setVector3('cameraPosition', this.scene.activeCamera!.position);
		this.shader.setVector3('boxCentre', this.cloudVolume.position);
	};

	dispose = () => {
		this.disposable.dispose();
	};
}
