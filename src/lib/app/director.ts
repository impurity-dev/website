/**
 * The machine of machines that runs the experience.
 *
 *   app: chooser → boot → scan → world
 *                                  └ scenes: waiting · opening · explore ·
 *                                            blackout · cinematic
 *                                      opening ─ the story's machine (a state per beat)
 *                                                  └ cover ─ the eye's round
 *                                      blackout ─ the fight's machine
 *
 * Each scene's own machine is its child: entering the scene starts it, leaving stops it,
 * and the events the scene receives (`tick`, `leave`...) reach it first. Only
 * this starts and stops scenes, so two can never run at once; when a child comes to its
 * end by itself it says so and the director follows. Others ask with commands and hear
 * what happened as events.
 */
import { Machine, type StateDef } from '$lib/core/machine';
import { MAX_STEP } from '$lib/core/time';
import { EventBus } from '$lib/core/messaging/bus';
import { CommandBus } from '$lib/core/messaging/command-bus';
import { serveFight, type Blackout } from '$lib/visit/blackout';
import { mapView, serveMap } from '$lib/sims/topology';
import { avatar, serveCity } from '$lib/visit/city/realm';
import { live } from '$lib/sims/system';
import { createHub, serveHub } from '$lib/visit/city/hub';
import { cancelScan, generateAlias } from '$lib/kit/identity';
import type { Stage } from '$lib/visit/breakin';
import { HIDEOUT, HUB_ID } from '$lib/content/locations';
import type { Target } from './jump';
import { directAmbush } from '$lib/visit/city/ambush';
import { serveRewards, REWARDS, type createCollection, type RewardId } from '$lib/kit/rewards';
import { BEATS, directStory, serveOpening, type Story } from '$lib/visit/story';
import { serveWatcher, type Watcher } from '$lib/kit/watcher';
import type { Commands, Events, Messaging, Replies } from './messages';
import { publish } from './publish';
import { createAtmosphere, whereOf } from './atmosphere';
import type { Scene } from './scenes';

export type AppStatus = 'chooser' | 'boot' | 'scan' | 'world';

export type ExperienceEvent =
	| { type: 'tick'; dt: number }
	| { type: 'choose' }
	| { type: 'booted' }
	| { type: 'granted'; alias: string }
	| { type: 'reset' }
	| { type: 'ready' }
	| { type: 'blackout'; held: readonly RewardId[] }
	| { type: 'leave' }
	| { type: 'depart' }
	| { type: 'cinematic' }
	| { type: 'cinematicEnd' }
	// a scene's own machine saying it has come to its end
	| { type: 'storyOver' }
	| { type: 'fightOver' };

export type ExperienceSnapshot = {
	app: AppStatus;
	/** The scene being played, once in the world. */
	scene: Scene | undefined;
	alias: string | undefined;
	/** Changes with every jump: whatever holds a visit's leftovers is made anew. */
	visit: number;
	/** Where the break-in begins. */
	breakin: Stage;
};

export type ExperienceParts = {
	story: Story;
	blackout: Blackout;
	watcher: Watcher;
	collection: ReturnType<typeof createCollection>;
	/** An identity scan has the screen: all clocks stop. */
	scanning?: () => boolean;
};

export { MAX_STEP };

export const createExperience = (parts: ExperienceParts) => {
	const { story, blackout, watcher, collection, scanning = () => false } = parts;
	const messages: Messaging = {
		events: new EventBus<Events>(),
		commands: new CommandBus<Commands, Replies>()
	};
	const { events, commands } = messages;
	/** The city's journey: one machine for where the visitor is and what is in the way. */
	const hub = createHub({ ghost: () => watcher.snapshot().ghost });
	hub.start();
	/** What can happen to a visitor on the way. */
	const ambushes = directAmbush(messages, avatar, {
		ghost: () => watcher.snapshot().ghost,
		sheltered: () => watcher.sheltered,
		reduced: () =>
			typeof window !== 'undefined' &&
			!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
	});

	// nothing in the opening runs against a clock for someone who asked for less motion
	story.motion(
		typeof window !== 'undefined' &&
			!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
	);

	let alias: string | undefined;
	let visit = 0;
	let breakin: Stage = 'cold';
	/** A jump asked for while the 3D world was still on its way. */
	let pending: Target | undefined;
	/** What the next fight starts with. */
	let carried: readonly RewardId[] = [];

	/** Whether the 3D world has come up (or given up): it loads behind the identity scan. */
	const world = new Machine<'down' | 'up', { type: 'up' | 'down' }>({
		id: 'world-link',
		initial: 'down',
		states: {
			down: { to: ['up'], on: { up: () => 'up' } },
			up: { to: ['down'], on: { down: () => 'down' } }
		}
	});

	const fight = ({ held }: { held: readonly RewardId[] }): Scene => {
		carried = held;
		return 'blackout';
	};
	const cinematic = (): Scene => 'cinematic';
	/** Free play: nothing runs but the crew's tips and the Watcher. */
	const passing = ({ dt }: { dt: number }) => {
		hub.tick(dt);
		story.tick(dt);
		watcher.tick(Math.min(MAX_STEP, dt));
		ambushes.tick(Math.min(MAX_STEP, dt), () => !!watcher.snapshot().encounter);
	};

	/** Where free play can be left for. */
	const PLAY: readonly Scene[] = ['blackout', 'cinematic'];

	const states: Record<Scene, StateDef<Scene, ExperienceEvent>> = {
		waiting: {
			to: ['opening', 'explore', ...PLAY],
			// the world may have come up while the identity scan still had the screen
			enter: () => {
				if (world.is('up')) scenes.send({ type: 'ready' });
			},
			on: {
				tick: passing,
				ready: () => (story.started && !story.active ? 'explore' : 'opening'),
				blackout: fight,
				cinematic
			}
		},
		opening: {
			to: ['explore'],
			child: story.steps,
			// nothing else is allowed to start: `skip` is the way out
			on: { storyOver: () => (story.active ? undefined : 'explore') }
		},
		explore: {
			to: ['opening', ...PLAY],
			// the crew says what is in the way, once a visit
			enter: () => hub.welcome(),
			on: {
				tick: passing,
				ready: () => (story.started ? undefined : 'opening'),
				blackout: fight,
				cinematic,
				depart: () => {}
			}
		},
		blackout: {
			to: ['explore', 'cinematic'],
			child: blackout.phases,
			enter: () => void scenes.send({ type: 'blackout', held: carried }),
			on: {
				cinematic,
				fightOver: () => (blackout.open ? undefined : 'explore')
			}
		},
		cinematic: {
			to: ['explore', 'blackout'],
			enter: () => watcher.dismiss(),
			on: {
				cinematicEnd: () => 'explore',
				blackout: fight,
				depart: () => 'explore'
			}
		}
	};

	const scenes = new Machine<Scene, ExperienceEvent>({
		id: 'scenes',
		initial: 'waiting',
		states
	});

	/** Everything a visit has done is forgotten. */
	const fresh = () => {
		story.reset();
		blackout.close();
		collection.reset();
		mapView.close();
		avatar.reset();
		hub.reset();
		ambushes.ambush.reset();
		watcher.restore();
	};

	const app = new Machine<AppStatus, ExperienceEvent>({
		id: 'app',
		initial: 'chooser',
		states: {
			chooser: { to: ['boot'], on: { choose: () => 'boot' } },
			boot: {
				to: ['scan', 'chooser'],
				// a new visit, from the very top
				enter: (from) => {
					alias = undefined;
					// jumped here, the 3D world stays up behind the break-in
					if (from) {
						world.send({ type: 'down' });
						breakin = 'cold';
						pending = undefined;
					}
					fresh();
				},
				on: { booted: () => 'scan', reset: () => 'chooser' }
			},
			scan: {
				to: ['world', 'chooser'],
				on: {
					granted: (event) => {
						alias = event.alias;
						story.call(event.alias);
						return 'world';
					},
					reset: () => 'chooser'
				}
			},
			world: {
				to: ['chooser'],
				child: scenes,
				on: {
					// a burned alias has been replaced
					granted: (event) => {
						alias = event.alias;
						story.call(event.alias);
					},
					reset: () => 'chooser'
				}
			}
		}
	});

	const read = (): ExperienceSnapshot => ({
		app: app.state,
		scene: scenes.running ? scenes.state : undefined,
		alias,
		visit,
		breakin
	});
	let current = read();
	const subscribers = new Set<(snapshot: ExperienceSnapshot) => void>();
	const changed = () => {
		const next = read();
		if (
			next.app === current.app &&
			next.scene === current.scene &&
			next.alias === current.alias &&
			next.visit === current.visit
		)
			return;
		current = next;
		subscribers.forEach((run) => run(next));
	};

	scenes.onChange(({ from, to }) => {
		changed();
		events.emit('scene.changed', { from, to });
	});

	/** Counts ticks, for meters that read a clock directly. */
	let frames = 0;
	const watching = new Set<(frame: number) => void>();

	const send = (event: ExperienceEvent) => {
		const handled = app.send(event);
		changed();
		return handled;
	};

	publish(events, { watcher, story });
	// what the features say to each other goes over the buses
	serveWatcher(commands, watcher);
	serveOpening(commands, story);
	serveFight(commands, blackout);
	serveRewards(commands, events, collection, () => story.active);
	serveMap(commands, mapView);
	serveCity(commands, events, live, avatar, hub);
	serveHub(commands, events, hub);
	directStory(story, messages);

	// a scene's machine coming to its end sends the director back to free play
	story.on((event) => {
		if (event === 'finished') send({ type: 'storyOver' });
	});
	blackout.subscribe(({ phase }) => {
		if (phase === 'closed') scenes.send({ type: 'fightOver' });
	});

	/** What must already be so at `target`, and the scene it is played in. */
	const prime = (target: Exclude<Target, { at: 'breakin' | 'scan' }>): Scene => {
		if (target.at === 'beat') {
			story.jump(target.beat, target);
			return 'opening';
		}
		story.jump('over');
		if (target.at === 'city') {
			avatar.place(target.node);
			hub.jump(target.node);
		}
		if (target.at === 'cinematic') return 'cinematic';
		if (target.at !== 'blackout') return 'explore';
		// armed with everything there is to collect
		for (const { realm } of REWARDS) collection.skip(realm);
		carried = collection.held();
		return 'blackout';
	};

	const realmOfTarget = (target: Target) => {
		if (target.at === 'section') return target.section;
		const safehouse =
			target.at === 'beat' && BEATS.find((b) => b.id === target.beat)?.place === 'safehouse';
		return safehouse ? HIDEOUT.id : HUB_ID;
	};

	const jump = (target: Target) => {
		const name = alias ?? generateAlias();
		cancelScan();
		pending = undefined;
		app.stop();
		visit++;
		commands.dispatch('world.reset', { realm: realmOfTarget(target) });
		fresh();
		atmosphere.send({ type: 'hack' });
		if (target.at === 'breakin' || target.at === 'scan') {
			breakin = target.at === 'scan' ? 'biometric' : target.stage;
			app.startAt(target.at === 'scan' ? 'scan' : 'boot');
		} else {
			breakin = 'cold';
			alias = name;
			story.call(name);
			if (world.is('up')) {
				const scene = prime(target);
				if (target.at !== 'beat') atmosphere.send({ type: 'entered' });
				scenes.startAt(scene);
				app.startAt('world');
				if (target.at === 'blackout' && target.wave !== undefined) blackout.jump(target.wave);
				events.emit('scene.changed', { from: 'waiting', to: scene });
			} else {
				// the world is still on its way: wait for it, then jump
				pending = target;
				app.startAt('world');
			}
		}
		changed();
	};
	commands.handle('scene.jump', ({ to }) => jump(to));

	commands.handle('scene.blackout', ({ held }) => send({ type: 'blackout', held }));
	commands.handle('scene.leave', () => send({ type: 'leave' }));
	commands.handle('scene.depart', () => send({ type: 'depart' }));
	commands.handle('scene.cinematic', () => send({ type: 'cinematic' }));
	commands.handle('scene.endCinematic', () => send({ type: 'cinematicEnd' }));

	// the mood of the visit: started by a new visit, moved on by the dive and the opening's beats
	const atmosphere = createAtmosphere();
	const where = () => (atmosphere.is('calm') ? atmosphere.where.state : undefined);
	atmosphere.onChange(({ from, to }) =>
		events.emit('atmosphere.changed', { from, to, where: where(), track: atmosphere.track() })
	);
	// in or out of the arcade while it is calm, or another track on its jukebox: the same mood
	const sameMood = () => {
		if (atmosphere.is('calm'))
			events.emit('atmosphere.changed', {
				from: 'calm',
				to: 'calm',
				where: where(),
				track: atmosphere.track()
			});
	};
	atmosphere.where.onChange(sameMood);
	atmosphere.jukebox.onChange(sameMood);
	// the jukebox asked for a track: the mood holds it, and the music follows the mood
	events.on('opening.acted', ({ deed }) => {
		if (deed?.thing === 'jukebox' && deed.detail)
			atmosphere.send({ type: 'track', n: deed.detail });
	});
	app.onChange(({ to }) => {
		if (to === 'boot') atmosphere.send({ type: 'hack' });
		if (to === 'world') atmosphere.send({ type: 'entered' });
	});
	commands.handle('scene.dive', () => atmosphere.send({ type: 'dive' }));
	events.on('story.beat', ({ beat }) => {
		atmosphere.send({ type: 'beat', beat });
		atmosphere.send({ type: 'where', where: whereOf(beat) });
	});
	atmosphere.start();
	events.on('world.ready', () => {
		world.send({ type: 'up' });
		if (pending) jump(pending);
		else send({ type: 'ready' });
	});

	app.start();
	world.start();

	return {
		messages,
		ambush: ambushes.ambush,
		app,
		scenes,
		world,
		atmosphere,
		snapshot: () => current,
		/** Svelte store contract. */
		subscribe: (run: (snapshot: ExperienceSnapshot) => void) => {
			subscribers.add(run);
			run(current);
			return () => {
				subscribers.delete(run);
			};
		},
		/** A store that changes every tick. */
		frames: {
			subscribe: (run: (frame: number) => void) => {
				watching.add(run);
				run(frames);
				return () => {
					watching.delete(run);
				};
			}
		},
		/** Choose the terminal version. True if that starts a visit from the top. */
		choose: () => send({ type: 'choose' }),
		booted: () => void send({ type: 'booted' }),
		grant: (name: string) => void send({ type: 'granted', alias: name }),
		reset: () => void send({ type: 'reset' }),
		tick: (dt: number) => {
			if (scanning()) return;
			send({ type: 'tick', dt: Math.max(0, dt) });
			frames++;
			watching.forEach((run) => run(frames));
		}
	};
};

export type Experience = ReturnType<typeof createExperience>;
