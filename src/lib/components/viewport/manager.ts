import {
	disposeEngine,
	disposeScene,
	onBeforeRender,
	registerScene,
	resizeEngine,
	startEngine,
	stopEngine,
	type EngineContext,
	type SceneContext
} from '@babylonjs/lite';
import type { EntryController } from './controllers/entry';
import type { Messaging } from '../events/messages';
import { DisposableManager } from './shared/disposable';

export type ViewportManagerProps = {
	scene: SceneContext;
	engine: EngineContext;
	messages: Messaging;
	controller: EntryController;
};

export class ViewportManager {
	private readonly engine: EngineContext;
	private readonly scene: SceneContext;
	private readonly controller: EntryController;
	private readonly disposable: DisposableManager;
	private disposed = false;

	constructor(props: ViewportManagerProps) {
		const { engine, scene, messages, controller } = props;
		this.engine = engine;
		this.disposable = new DisposableManager();
		this.scene = scene;
		this.controller = controller;
		const { events, commands } = messages;
		for (const release of [
			commands.handle('world.travel', (move) => this.controller.goTo(move)),
			events.on('shell.aimed', (aim) => this.controller.aim(aim)),
			events.on('shell.viewed', (view) => this.controller.lookAt(view)),
			events.on('shell.pinged', (ping) => this.controller.ping(ping))
		]) {
			this.disposable.addSubscriber(release);
		}
	}

	resize = () => resizeEngine(this.engine);

	run = async () => {
		await this.controller.onEnter();
		onBeforeRender(this.scene, (deltaMs) => {
			if (this.disposed) return;
			this.controller.onUpdate(deltaMs / 1_000);
		});
		await registerScene(this.scene);
		if (this.disposed) return;
		this.controller.onRegistered();
		await startEngine(this.engine);
	};

	dispose = async () => {
		if (this.disposed) return;
		this.disposed = true;
		stopEngine(this.engine);
		this.disposable.dispose();
		await this.controller.onExit();
		disposeScene(this.scene);
		disposeEngine(this.engine);
	};
}
