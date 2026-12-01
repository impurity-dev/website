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
import type { EventBus, Events } from '../events/bus';
import { DisposableManager } from './shared/disposable';

export type ViewportManagerProps = {
	scene: SceneContext;
	engine: EngineContext;
	bus: EventBus<Events>;
	controller: EntryController;
};

export class ViewportManager {
	private readonly engine: EngineContext;
	private readonly scene: SceneContext;
	private readonly controller: EntryController;
	private readonly bus: EventBus<Events>;
	private readonly disposable: DisposableManager;
	private disposed = false;

	constructor(props: ViewportManagerProps) {
		const { engine, scene, bus, controller } = props;
		this.engine = engine;
		this.bus = bus;
		this.disposable = new DisposableManager();
		this.scene = scene;
		this.controller = controller;
		const unsub = this.bus.on('goto', (args) => this.controller.goTo(args));
		this.disposable.addSubscriber(unsub);
		this.disposable.addSubscriber(this.bus.on('aim', (aim) => this.controller.aim(aim)));
		this.disposable.addSubscriber(this.bus.on('view', (view) => this.controller.lookAt(view)));
		this.disposable.addSubscriber(this.bus.on('ping', (ping) => this.controller.ping(ping)));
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
