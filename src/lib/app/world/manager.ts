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
import type { EntryController } from './entry';
import type { Messaging } from '../messages';
import { createLifecycle } from './lifecycle';
import { DisposableManager } from '$lib/engine/shared/disposable';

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
	/** Loading until it is running; disposed is for good. */
	private readonly life = createLifecycle();

	constructor(props: ViewportManagerProps) {
		this.life.start();
		const { engine, scene, messages, controller } = props;
		this.engine = engine;
		this.disposable = new DisposableManager();
		this.scene = scene;
		this.controller = controller;
		const { events, commands } = messages;
		for (const release of [
			commands.handle('world.travel', (move) => this.controller.goTo(move)),
			commands.handle('world.step', ({ way }) => void this.controller.step(way)),
			commands.handle('world.turn', ({ way }) => this.controller.turn(way)),
			events.on('shell.facing', (facing) => this.controller.face(facing)),
			events.on('shell.aimed', (aim) => this.controller.aim(aim)),
			events.on('shell.viewed', (view) => this.controller.lookAt(view)),
			events.on('shell.pinged', (ping) => this.controller.ping(ping)),
			events.on('city.signalled', ({ way }) => this.controller.setSignal(way?.from, way?.to)),
			events.on('city.viewed', ({ ward, looking }) =>
				this.controller.cityView(looking ? ward : undefined)
			)
		]) {
			this.disposable.addSubscriber(release);
		}
	}

	resize = () => resizeEngine(this.engine);

	run = async () => {
		await this.controller.onEnter();
		onBeforeRender(this.scene, (deltaMs) => {
			if (this.life.is('disposed')) return;
			this.controller.onUpdate(deltaMs / 1_000);
		});
		await registerScene(this.scene);
		if (this.life.is('disposed')) return;
		this.controller.onRegistered();
		await startEngine(this.engine);
		this.life.send({ type: 'loaded' });
	};

	dispose = async () => {
		if (this.life.is('disposed')) return;
		this.life.send({ type: 'dispose' });
		stopEngine(this.engine);
		this.disposable.dispose();
		await this.controller.onExit();
		disposeScene(this.scene);
		disposeEngine(this.engine);
	};
}
