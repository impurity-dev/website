import {
	AcesToneMapping,
	addTask,
	addTaskAtStart,
	addToScene,
	createBloomPostProcessTask,
	createBox,
	createDirectionalLight,
	createHemisphericLight,
	createImageProcessingTask,
	createRenderTarget,
	createRenderTask,
	createShaderMaterial,
	removeFromScene,
	setFog,
	type BloomPostProcessTask,
	type DirectionalLight,
	type FogConfig,
	type HemisphericLight,
	type Mesh,
	type SceneContext,
	type ShaderMaterial
} from '@babylonjs/lite';
import { DisposableManager } from '../shared/disposable';
import type { ShaderManager } from '../shaders/manager';

/** Babylon's `Scene.FOGMODE_EXP2`. */
export const FOGMODE_EXP2 = 2;

export const CLEAR_COLOR = { r: 0.02, g: 0.01, b: 0.014, a: 1 } as const;

export const FOG: FogConfig = {
	mode: FOGMODE_EXP2,
	density: 0.017,
	start: 0,
	end: 0,
	// wine-dark smog
	color: [0.035, 0.012, 0.02]
};

export const BLOOM = {
	threshold: 0.85,
	weight: 0.25,
	kernel: 32,
	bloomScale: 0.5
} as const;

export const IMAGE_PROCESSING = {
	toneMappingEnabled: true,
	toneMapping: AcesToneMapping,
	exposure: 1.1,
	contrast: 1.2
} as const;

export const SKYBOX_SIZE = 1000;

/** HDR intermediate format so bloom sees values above 1 before tone mapping. */
const HDR_FORMAT: GPUTextureFormat = 'rgba16float';

export class RenderingManager {
	private readonly skyMaterial: ShaderMaterial;
	private readonly skybox: Mesh;
	private readonly hemisphericalLight: HemisphericLight;
	private readonly directionalLight: DirectionalLight;
	private readonly bloom: BloomPostProcessTask;
	private readonly disposable: DisposableManager;

	/**
	 * Expects a scene created with `{ defaultRenderTask: false }`: this manager owns the
	 * frame graph (scene → bloom → image processing → swapchain), replacing Babylon's
	 * `DefaultRenderingPipeline`.
	 */
	constructor({ scene, shaders }: { scene: SceneContext; shaders: ShaderManager }) {
		const engine = scene.surface.engine;
		this.disposable = new DisposableManager();

		// -----------------------------
		// BASE ATMOSPHERE (cinematic fog)
		// -----------------------------
		scene.clearColor = { ...CLEAR_COLOR };
		setFog(scene, { ...FOG, color: [...FOG.color] });

		// -----------------------------
		// RENDER PIPELINE
		// -----------------------------
		// MSAA scene pass resolved into a single-sample HDR target for post-processing.
		const sceneTarget = createRenderTarget({
			lbl: 'scene-msaa',
			format: HDR_FORMAT,
			dFormat: 'depth24plus-stencil8',
			samples: 4,
			size: engine
		});
		const resolveTarget = createRenderTarget({
			lbl: 'scene-resolve',
			format: HDR_FORMAT,
			samples: 1,
			size: engine
		});
		const bloomTarget = createRenderTarget({
			lbl: 'bloom',
			format: HDR_FORMAT,
			samples: 1,
			size: engine
		});

		const sceneTask = createRenderTask(
			{
				name: 'scene',
				rt: sceneTarget,
				rst: resolveTarget,
				clrColor: scene.clearColor,
				clr: true
			},
			engine,
			scene
		);

		// BLOOM (ONLY highlights, not fog washout)
		this.bloom = createBloomPostProcessTask(
			{
				name: 'bloom',
				sourceTexture: resolveTarget,
				targetTexture: bloomTarget,
				sourceSamplingMode: 'linear',
				...BLOOM
			},
			engine,
			scene
		);

		// Image processing / tone mapping, drawn to the swapchain.
		Object.assign(scene.imageProcessing, IMAGE_PROCESSING);
		const imageProcessing = createImageProcessingTask({ source: bloomTarget }, engine, scene);

		addTaskAtStart(scene, sceneTask);
		addTask(scene, this.bloom);
		addTask(scene, imageProcessing);

		// -----------------------------
		// LIGHTING (cinematic balance)
		// -----------------------------

		// Ambient fill (kept very low)
		this.hemisphericalLight = createHemisphericLight([0, 1, 0], 0.15);
		this.hemisphericalLight.groundColor = [0.02, 0.02, 0.03];
		this.hemisphericalLight.diffuseColor = [0.2, 0.2, 0.25];

		// Key light (cinematic sun direction)
		this.directionalLight = createDirectionalLight([-0.4, -1, 0.2], 1.2);
		this.directionalLight.diffuse = [1.0, 0.95, 0.9];
		this.directionalLight.specular = [0.2, 0.2, 0.25];

		// -----------------------------
		// SKYBOX
		// -----------------------------
		this.skybox = createBox(engine, { size: SKYBOX_SIZE });
		this.skybox.name = 'skyBox';
		this.skybox.pickable = false;
		this.skyMaterial = createShaderMaterial({
			name: 'skyMaterial',
			...shaders.get('sky'),
			attributes: ['position'],
			uniforms: [
				'viewProjection',
				'cameraPosition',
				{ name: 'sunPosition', type: 'vec3<f32>', defaultValue: [0, 100, 0] },
				{ name: 'turbidity', type: 'f32', defaultValue: 8 },
				{ name: 'luminance', type: 'f32', defaultValue: 1 },
				{ name: 'skyDistance', type: 'f32', defaultValue: SKYBOX_SIZE / 2 }
			],
			backFaceCulling: false,
			depthWrite: false
		});
		this.skybox.material = this.skyMaterial;
		this.skybox.renderOrder = 0;

		for (const entity of [this.hemisphericalLight, this.directionalLight, this.skybox]) {
			addToScene(scene, entity);
			this.disposable.addSubscriber(() => removeFromScene(scene, entity));
		}
	}

	/** Push bloom settings to the GPU; call once after `registerScene`. */
	onRegistered = () => this.bloom.updateUniforms();

	dispose = () => this.disposable.dispose();
}
