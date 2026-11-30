import {
	attachFreeControl,
	createFreeCamera,
	type FreeCamera,
	type SceneContext,
	type Vec3
} from '@babylonjs/lite';

/** Babylon.js UniversalCamera defaults, kept so the scene framing is unchanged. */
export const CAMERA_NEAR = 1;
export const CAMERA_FAR = 10_000;

export class CameraController {
	public readonly camera: FreeCamera;
	private readonly scene: SceneContext;
	private detach: (() => void) | undefined;

	constructor(scene: SceneContext) {
		this.scene = scene;
		this.camera = createFreeCamera({ x: 0, y: 10, z: 0 }, { x: 10, y: 10, z: 0 });
		this.camera.speed = 0;
		this.camera.nearPlane = CAMERA_NEAR;
		this.camera.farPlane = CAMERA_FAR;
		scene.camera = this.camera;
	}

	attach = (canvas: HTMLCanvasElement) => {
		this.detach?.();
		this.detach = attachFreeControl(this.camera, canvas, this.scene);
	};

	// eslint-disable-next-line @typescript-eslint/no-unused-vars
	update(dt: number) {}

	setTarget(pos: Vec3) {
		this.camera.target.copyFrom(pos);
	}

	dispose = () => {
		this.detach?.();
		this.detach = undefined;
	};
}
