import { logger } from '../../core/logging';
import { Controller } from './controller';
import { CameraController } from '../cameras/controller';
import { EnvironmentManager } from '../environments/entry';

export class EntryController extends Controller {
	private camera: CameraController | undefined;
	private environment: EnvironmentManager | undefined;

	onEnter = async () => {
		const { scene, canvas, shaders } = this;
		this.camera = new CameraController(scene);
		this.camera.attach(canvas);
		this.environment = new EnvironmentManager({ scene, shaders });
		this.disposable.add(this.camera);
		this.disposable.add(this.environment);
	};

	onRegistered = () => this.environment?.onRegistered();

	onUpdate = (delta: number) => {
		this.camera?.update(delta);
		this.environment?.update(delta);
	};

	goTo = (args: { from: string; to: string }) => {
		logger.info(args);
	};

	onExit = async () => {
		this.disposable.dispose();
		this.camera = undefined;
		this.environment = undefined;
	};
}
