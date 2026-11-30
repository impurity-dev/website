import { describe, expect, it, vi } from 'vitest';
import { attachFreeControl, createFreeCamera } from '@babylonjs/lite';
import { createFakeScene } from '$lib/test/lite-mock';
import { CAMERA_FAR, CAMERA_NEAR, CameraController } from './controller';

vi.mock('@babylonjs/lite', () => import('$lib/test/lite-mock'));

const canvas = {} as HTMLCanvasElement;

describe('CameraController', () => {
	it('creates a stationary free camera looking along +X and makes it the scene camera', () => {
		const scene = createFakeScene();
		const { camera } = new CameraController(scene);

		expect(createFreeCamera).toHaveBeenCalledWith({ x: 0, y: 10, z: 0 }, { x: 10, y: 10, z: 0 });
		expect(camera.speed).toBe(0);
		expect(camera.nearPlane).toBe(CAMERA_NEAR);
		expect(camera.farPlane).toBe(CAMERA_FAR);
		expect(scene.camera).toBe(camera);
	});

	it('attaches free controls to the canvas', () => {
		const scene = createFakeScene();
		const controller = new CameraController(scene);

		controller.attach(canvas);

		expect(attachFreeControl).toHaveBeenCalledWith(controller.camera, canvas, scene);
	});

	it('detaches the previous controls when re-attaching and on dispose', () => {
		const controller = new CameraController(createFakeScene());
		controller.attach(canvas);
		const firstDetach = vi.mocked(attachFreeControl).mock.results[0].value;
		controller.attach(canvas);
		const secondDetach = vi.mocked(attachFreeControl).mock.results[1].value;

		controller.dispose();
		controller.dispose();

		expect(firstDetach).toHaveBeenCalledOnce();
		expect(secondDetach).toHaveBeenCalledOnce();
	});

	it('retargets the camera', () => {
		const controller = new CameraController(createFakeScene());

		controller.setTarget({ x: 1, y: 2, z: 3 });

		expect(controller.camera.target).toMatchObject({ x: 1, y: 2, z: 3 });
	});
});
