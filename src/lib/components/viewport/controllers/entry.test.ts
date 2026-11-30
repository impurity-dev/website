import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeScene } from '$lib/test/lite-mock';
import { CameraController } from '../cameras/controller';
import { EnvironmentManager } from '../environments/entry';
import { ShaderManager } from '../shaders/manager';
import { EntryController } from './entry';

vi.mock('@babylonjs/lite', () => import('$lib/test/lite-mock'));
vi.mock('../cameras/controller', () => ({
	CameraController: vi.fn(
		class {
			attach = vi.fn();
			update = vi.fn();
			dispose = vi.fn();
		}
	)
}));
vi.mock('../environments/entry', () => ({
	EnvironmentManager: vi.fn(
		class {
			onRegistered = vi.fn();
			update = vi.fn();
			dispose = vi.fn();
		}
	)
}));
vi.mock('../../core/logging');

const canvas = {} as HTMLCanvasElement;

describe('EntryController', () => {
	let controller: EntryController;
	let scene: ReturnType<typeof createFakeScene>;
	let shaders: ShaderManager;

	beforeEach(() => {
		scene = createFakeScene();
		shaders = new ShaderManager();
		controller = new EntryController({ scene, canvas, shaders });
	});

	const camera = () => vi.mocked(CameraController).mock.instances[0];
	const environment = () => vi.mocked(EnvironmentManager).mock.instances[0];

	it('builds the camera and environment on enter', async () => {
		await controller.onEnter();

		expect(CameraController).toHaveBeenCalledWith(scene);
		expect(camera().attach).toHaveBeenCalledWith(canvas);
		expect(EnvironmentManager).toHaveBeenCalledWith({ scene, shaders });
	});

	it('forwards updates to the camera and environment', async () => {
		await controller.onEnter();

		controller.onUpdate(0.016);

		expect(camera().update).toHaveBeenCalledWith(0.016);
		expect(environment().update).toHaveBeenCalledWith(0.016);
	});

	it('ignores updates before enter', () => {
		expect(() => controller.onUpdate(0.016)).not.toThrow();
	});

	it('notifies the environment once the scene is registered', async () => {
		await controller.onEnter();

		controller.onRegistered();

		expect(environment().onRegistered).toHaveBeenCalledOnce();
	});

	it('disposes the camera and environment on exit and stops updating them', async () => {
		await controller.onEnter();

		await controller.onExit();
		controller.onUpdate(0.016);

		expect(camera().dispose).toHaveBeenCalledOnce();
		expect(environment().dispose).toHaveBeenCalledOnce();
		expect(environment().update).not.toHaveBeenCalled();
	});
});
