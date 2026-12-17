import { arcadeThingAt } from './arcade-ground';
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
import type { Place, Station } from '#lib/visit/story';
import type { Regard } from '#lib/visit/street';
import { WORLD_MOOD, type Atmosphere } from '#lib/app/atmosphere';
import type { Messaging } from '#lib/app/messages';
import { cueHead } from './cues';
import { createLifecycle } from './lifecycle';
import { DisposableManager } from '#lib/engine/shared/disposable';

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
		if (place === 'arcade') this.controller.setStation(`arcade:${station ?? 'door'}` as Stand);
		else this.controller.setStation(station as Stand | undefined);
	};

	/** Turn the head to what the opening says is looked at. */
	private regard = ({ place, thing }: { place: Place; thing: string | undefined }) => {
		// in a place of its own (the safehouse), the place turns the head itself
		if (place === 'safehouse') this.controller.glanceWithin(thing, place);
		else if (place === 'arcade')
			this.controller.direct(thing ? arcadeThingAt(thing) : undefined);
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
			controller.husks(where.husks);
		}
		for (const release of [
			commands.handle('world.travel', (move) => this.controller.goTo(move)),
			commands.handle('world.reset', ({ realm }) => this.controller.reset(realm)),
			commands.handle('world.warpIn', () => this.controller.warpIn()),
			commands.handle('world.step', ({ way }) => void this.controller.step(way)),
			commands.handle('world.turn', ({ way }) => this.controller.turn(way)),
			events.on('shell.facing', (facing) => this.controller.face(facing)),
			// the opening says where you stand and what you look at; the world follows
			events.on('opening.stood', (stood) => this.stand(stood)),
			events.on('opening.regarded', (regarded) => this.regard(regarded)),
			// in the chase: the ways on offer are aimed at, and the world slows while you choose
			events.on('opening.offered', ({ ways, tones }) => this.controller.offer(ways, tones)),
			events.on('opening.paced', ({ rate }) => this.controller.paced(rate)),
			events.on('opening.threatened', ({ attack }) => this.controller.threatened(attack)),
			events.on('opening.husks', ({ list }) => this.controller.husks(list)),
			events.on('opening.acted', ({ gesture, deed }) => {
				if (gesture) this.controller.gesture(gesture);
				if (deed) this.controller.acted(deed);
			}),
			events.on('wrist.changed', ({ raised }) => this.controller.wrist(raised)),
			events.on('arcade.glimpsed', ({ tell }) => this.controller.glimpsed(tell)),
			// what the opening has done to a place by now (the street's doors, its camera, its signs)
			events.on('story.beat', ({ beat }) => this.controller.beat(beat)),
			// calm until the eye notices you, then turning from the tower out
			events.on('atmosphere.changed', ({ to }) => this.controller.setMood(WORLD_MOOD[to])),
			// with no body to be seen but the arms, the head is how a typed thing is seen to be done
			commands.handle('world.gesture', ({ name }) => this.controller.gesture(name)),
			...cueHead(events, controller),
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
