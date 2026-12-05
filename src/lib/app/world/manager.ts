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
import type { EntryController, Stand } from './entry';
import type { Place, Station } from '$lib/visit/story';
import type { Regard } from '$lib/visit/street';
import { WORLD_MOOD, type Atmosphere } from '../atmosphere';
import type { Messaging } from '../messages';
import { createLifecycle } from './lifecycle';
import { DisposableManager } from '$lib/engine/shared/disposable';

export type ViewportManagerProps = {
	scene: SceneContext;
	engine: EngineContext;
	messages: Messaging;
	controller: EntryController;
	/** The mood of the visit now: the world is built in it, and follows `atmosphere.changed`. */
	atmosphere?: Atmosphere;
};

export class ViewportManager {
	private readonly engine: EngineContext;
	private readonly scene: SceneContext;
	private readonly controller: EntryController;
	private readonly disposable: DisposableManager;
	/** Loading until it is running; disposed is for good. */
	private readonly life = createLifecycle();

	/** Stand where the opening says: at a spot of the arcade, or a stand of the street or approach. */
	private stand = ({ place, station }: { place: Place; station: Station | undefined }) => {
		if (place === 'arcade') this.controller.within(String(station ?? 'door'));
		else this.controller.setStation(station as Stand | undefined);
	};

	/** Turn the head to what the opening says is looked at. */
	private regard = ({ place, thing }: { place: Place; thing: string | undefined }) => {
		// in a place of its own (the arcade, the safehouse), the place turns the head itself
		if (place === 'arcade' || place === 'safehouse') this.controller.glanceWithin(thing, place);
		else this.controller.direct(thing as Regard | undefined);
	};

	constructor(props: ViewportManagerProps) {
		this.life.start();
		const { engine, scene, messages, controller, atmosphere = 'angry' } = props;
		this.engine = engine;
		this.disposable = new DisposableManager();
		this.scene = scene;
		this.controller = controller;
		const { events, commands } = messages;
		controller.setMood(WORLD_MOOD[atmosphere]);
		// built after the opening began: stand where it has got to
		const where = commands.ask('opening.where', {});
		if (where) {
			controller.beat(where.beat);
			this.stand(where);
			this.regard({ place: where.place, thing: where.regard });
		}
		for (const release of [
			commands.handle('world.travel', (move) => this.controller.goTo(move)),
			commands.handle('world.materialise', () => this.controller.materialise()),
			commands.handle('world.step', ({ way }) => void this.controller.step(way)),
			commands.handle('world.turn', ({ way }) => this.controller.turn(way)),
			events.on('shell.facing', (facing) => this.controller.face(facing)),
			// the opening says where you stand and what you look at; the world follows
			events.on('opening.stood', (stood) => this.stand(stood)),
			events.on('opening.regarded', (regarded) => this.regard(regarded)),
			events.on('opening.acted', ({ gesture, deed }) => {
				if (gesture) this.controller.gesture(gesture);
				if (deed) this.controller.acted(deed);
			}),
			events.on('arcade.glimpsed', ({ tell }) => this.controller.glimpsed(tell)),
			// what the opening has done to a place by now (the street's doors, its camera, its signs)
			events.on('story.beat', ({ beat }) => this.controller.beat(beat)),
			// calm until the eye notices you, then turning from the tower out
			events.on('atmosphere.changed', ({ to }) => this.controller.setMood(WORLD_MOOD[to])),
			// with no body to be seen, the head is how a typed thing is seen to be done
			commands.handle('world.gesture', ({ name }) => this.controller.gesture(name)),
			events.on('rewards.taken', () => this.controller.gesture('take')),
			events.on('hub.worked', () => this.controller.gesture('work')),
			events.on('hub.solved', ({ toward }) => {
				this.controller.gesture('solved');
				this.controller.glance(toward);
			}),
			events.on('watcher.acted', ({ what }) => {
				if (what === 'evaded' || what === 'escaped') this.controller.gesture('dodge');
				if (what === 'seen' || what === 'scare') this.controller.gesture('jolt');
			}),
			events.on('shell.aimed', (aim) => this.controller.aim(aim)),
			events.on('shell.viewed', (view) => this.controller.lookAt(view)),
			events.on('shell.pinged', (ping) => {
				this.controller.ping(ping);
				this.controller.gesture('sweep');
			}),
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
