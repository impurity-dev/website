import {
	Color3,
	Color4,
	DefaultRenderingPipeline,
	DirectionalLight,
	HemisphericLight,
	Mesh,
	MeshBuilder,
	Scene,
	Vector3,
	type Camera
} from '@babylonjs/core';
import { SkyMaterial } from '@babylonjs/materials/sky';
import { DisposableManager } from '../shared/disposable';

export class RenderingManager {
	private readonly skyMaterial: SkyMaterial;
	private readonly skybox: Mesh;
	private readonly hemisphericalLight: HemisphericLight;
	private readonly directionalLight: DirectionalLight;
	private readonly pipeline: DefaultRenderingPipeline;
	private readonly disposable: DisposableManager;

	constructor({ camera, scene }: { camera: Camera; scene: Scene }) {
		// -----------------------------
		// BASE ATMOSPHERE (cinematic fog)
		// -----------------------------
		scene.clearColor = new Color4(0.01, 0.01, 0.015, 1);

		scene.fogMode = Scene.FOGMODE_EXP2;
		scene.fogDensity = 0.02;
		scene.fogColor = new Color3(0.02, 0.02, 0.03);

		// -----------------------------
		// RENDER PIPELINE
		// -----------------------------
		this.pipeline = new DefaultRenderingPipeline('pipeline', true, scene, [camera]);

		// BLOOM (ONLY highlights, not fog washout)
		this.pipeline.bloomEnabled = true;
		this.pipeline.bloomThreshold = 0.85;
		this.pipeline.bloomWeight = 0.25;
		this.pipeline.bloomKernel = 32;
		this.pipeline.bloomScale = 0.5;

		// Image processing / tone mapping
		this.pipeline.imageProcessingEnabled = true;

		scene.imageProcessingConfiguration.toneMappingEnabled = true;
		scene.imageProcessingConfiguration.toneMappingType = 2; // ACES in Babylon enum-safe numeric fallback

		scene.imageProcessingConfiguration.exposure = 1.1;
		scene.imageProcessingConfiguration.contrast = 1.2;

		// -----------------------------
		// LIGHTING (cinematic balance)
		// -----------------------------

		// Ambient fill (kept very low)
		this.hemisphericalLight = new HemisphericLight('hemi', new Vector3(0, 1, 0), scene);
		this.hemisphericalLight.intensity = 0.15;
		this.hemisphericalLight.groundColor = new Color3(0.02, 0.02, 0.03);
		this.hemisphericalLight.diffuse = new Color3(0.2, 0.2, 0.25);

		// Key light (cinematic sun direction)
		this.directionalLight = new DirectionalLight('dir', new Vector3(-0.4, -1, 0.2), scene);
		this.directionalLight.intensity = 1.2;
		this.directionalLight.diffuse = new Color3(1.0, 0.95, 0.9);
		this.directionalLight.specular = new Color3(0.2, 0.2, 0.25);

		// -----------------------------
		// SKYBOX
		// -----------------------------
		this.skybox = MeshBuilder.CreateBox('skyBox', { size: 1000 }, scene);

		this.skyMaterial = new SkyMaterial('skyMaterial', scene);
		this.skyMaterial.backFaceCulling = false;

		this.skyMaterial.useSunPosition = true;
		this.skyMaterial.sunPosition = new Vector3(0, 100, 0);

		this.skyMaterial.turbidity = 8;
		this.skyMaterial.luminance = 1;

		this.skybox.material = this.skyMaterial;
		this.skybox.infiniteDistance = true;

		// -----------------------------
		// DISPOSAL
		// -----------------------------
		this.disposable = new DisposableManager();
		this.disposable.add(this.skybox);
		this.disposable.add(this.skyMaterial);
		this.disposable.add(this.directionalLight);
		this.disposable.add(this.hemisphericalLight);
		this.disposable.add(this.pipeline);
	}

	dispose = () => this.disposable.dispose();
}
