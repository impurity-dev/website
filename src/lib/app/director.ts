/**
 * The machine of machines that runs the experience.
 *
 *   app: chooser → boot → scan → world
 *                                  └ scenes: waiting · opening · explore · search ·
 *                                            blackout · cinematic
 *                                      opening ─ the story's machine (a state per beat)
 *                                                  └ cover ─ the eye's round
 *                                      search ── the search's machine (a state per fork)
 *                                                  └ the eye's round
 *                                      blackout ─ the fight's machine
 *
 * Each scene's own machine is its child: entering the scene starts it, leaving stops it,
 * and the events the scene receives (`tick`, `search`, `leave`...) reach it first. Only
 * this starts and stops scenes, so two can never run at once; when a child comes to its
 * end by itself it says so and the director follows. Others ask with commands and hear
 * what happened as events.
 */
import { Machine, type StateDef } from '$lib/core/machine';
import { MAX_STEP } from '$lib/core/time';
import { EventBus } from '$lib/core/messaging/bus';
import { CommandBus } from '$lib/core/messaging/command-bus';
import { serveFight, type Blackout } from '$lib/features/blackout';
import { mapView, serveMap, type WardId } from '$lib/features/topology';
import { avatar, serveCity, walker } from '$lib/features/city';
import { live } from '$lib/features/system';
import { createHub, serveHub } from '$lib/features/hub';
import { serveRewards, type createCollection, type RewardId } from '$lib/features/rewards';
import { directHunt, districtFor, serveSearch, type Hunt } from '$lib/features/search';
import { directStory, serveOpening, type Story } from '$lib/features/opening';
import { serveWatcher, type Watcher } from '$lib/features/watcher';
import type { Commands, Events, Messaging, Replies } from './messages';
import { publish } from './publish';
import type { Scene } from './scenes';

export type AppStatus = 'chooser' | 'boot' | 'scan' | 'world';

export type ExperienceEvent =
	| { type: 'tick'; dt: number }
	| { type: 'choose' }
	| { type: 'booted' }
	| { type: 'granted'; alias: string }
	| { type: 'reset' }
	| { type: 'ready' }
	| { type: 'search'; realm: string; from: WardId }
	| { type: 'blackout'; held: readonly RewardId[] }
	| { type: 'leave' }
	| { type: 'depart' }
	| { type: 'cinematic' }
	| { type: 'cinematicEnd' }
	// a scene's own machine saying it has come to its end
	| { type: 'storyOver' }
	| { type: 'searchOver' }
	| { type: 'fightOver' };

export type ExperienceSnapshot = {
	app: AppStatus;
	/** The scene being played, once in the world. */
	scene: Scene | undefined;
	alias: string | undefined;
};

export type ExperienceParts = {
	story: Story;
	hunt: Hunt;
	blackout: Blackout;
	watcher: Watcher;
	collection: ReturnType<typeof createCollection>;
	/** An identity scan has the screen: all clocks stop. */
	scanning?: () => boolean;
};

export { MAX_STEP };

export const createExperience = (parts: ExperienceParts) => {
	const { story, hunt, blackout, watcher, collection, scanning = () => false } = parts;
	const messages: Messaging = {
		events: new EventBus<Events>(),
		commands: new CommandBus<Commands, Replies>()
	};
	const { events, commands } = messages;
	/** The city's journey: one machine for where the visitor is and what is in the way. */
	const hub = createHub({ ghost: () => watcher.snapshot().ghost });
	hub.start();

	let alias: string | undefined;
	/** What the next search or fight starts with. */
	let wantedRealm = '';
	let wantedFrom: WardId = 'harbour';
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

	const search = ({ realm, from }: { realm: string; from: WardId }): Scene => {
		wantedRealm = realm;
		wantedFrom = from;
		return 'search';
	};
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
	};

	/** Where free play can be left for. */
	const PLAY: readonly Scene[] = ['search', 'blackout', 'cinematic'];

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
				search,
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
				search,
				blackout: fight,
				cinematic,
				depart: () => {}
			}
		},
		search: {
			to: ['explore', 'blackout', 'cinematic'],
			child: hunt.stages,
			// the search's own machine takes the first search, and any later one, from here
			enter: () => {
				scenes.send({ type: 'search', realm: wantedRealm, from: wantedFrom });
				// standing in the building's ward already: there is nothing to search for
				if (!hunt.active) scenes.send({ type: 'searchOver' });
			},
			on: {
				// walking away to the fight takes you back to the hub first
				blackout: (event) => {
					hunt.leave();
					return fight(event);
				},
				cinematic,
				// asked of the search itself: a new one may have begun since this was sent
				searchOver: () => (hunt.active ? undefined : 'explore')
			}
		},
		blackout: {
			to: ['explore', 'search', 'cinematic'],
			child: blackout.phases,
			enter: () => void scenes.send({ type: 'blackout', held: carried }),
			on: {
				search,
				cinematic,
				fightOver: () => (blackout.open ? undefined : 'explore')
			}
		},
		cinematic: {
			to: ['explore', 'search', 'blackout'],
			enter: () => watcher.dismiss(),
			on: {
				cinematicEnd: () => 'explore',
				search,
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

	const app = new Machine<AppStatus, ExperienceEvent>({
		id: 'app',
		initial: 'chooser',
		states: {
			chooser: { to: ['boot'], on: { choose: () => 'boot' } },
			boot: {
				to: ['scan', 'chooser'],
				// a new visit, from the very top
				enter: () => {
					alias = undefined;
					world.send({ type: 'down' });
					story.reset();
					hunt.abandon();
					blackout.close();
					collection.reset();
					mapView.close();
					walker.reset();
					avatar.reset();
					hub.reset();
					watcher.restore();
				},
				on: { booted: () => 'scan', reset: () => 'chooser' }
			},
			scan: {
				to: ['world', 'chooser'],
				on: {
					granted: (event) => {
						alias = event.alias;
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
					},
					reset: () => 'chooser'
				}
			}
		}
	});

	const read = (): ExperienceSnapshot => ({
		app: app.state,
		scene: scenes.running ? scenes.state : undefined,
		alias
	});
	let current = read();
	const subscribers = new Set<(snapshot: ExperienceSnapshot) => void>();
	const changed = () => {
		const next = read();
		if (next.app === current.app && next.scene === current.scene && next.alias === current.alias)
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

	publish(events, { watcher, story, hunt });
	// what the features say to each other goes over the buses
	serveWatcher(commands, watcher);
	serveOpening(commands, story);
	serveSearch(commands, hunt);
	serveFight(commands, blackout);
	serveRewards(commands, collection);
	serveMap(commands, mapView);
	serveCity(commands, events, walker, live, avatar, hub);
	serveHub(commands, events, hub);
	directStory(story, messages);
	directHunt(hunt, messages);

	// a scene's machine coming to its end sends the director back to free play
	story.on((event) => {
		if (event === 'finished') send({ type: 'storyOver' });
	});
	hunt.subscribe(({ realm }) => {
		if (!realm) scenes.send({ type: 'searchOver' });
	});
	blackout.subscribe(({ phase }) => {
		if (phase === 'closed') scenes.send({ type: 'fightOver' });
	});

	commands.handle(
		'scene.search',
		({ realm }) => !!districtFor(realm) && send({ type: 'search', realm, from: walker.at })
	);
	commands.handle('scene.blackout', ({ held }) => send({ type: 'blackout', held }));
	commands.handle('scene.leave', () => send({ type: 'leave' }));
	commands.handle('scene.depart', () => send({ type: 'depart' }));
	commands.handle('scene.cinematic', () => send({ type: 'cinematic' }));
	commands.handle('scene.endCinematic', () => send({ type: 'cinematicEnd' }));
	events.on('world.ready', () => {
		world.send({ type: 'up' });
		send({ type: 'ready' });
	});

	app.start();
	world.start();

	return {
		messages,
		app,
		scenes,
		world,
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
