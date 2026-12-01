/**
 * The machine of machines that runs the experience.
 *
 *   app: chooser → boot → scan → world
 *                                  └ scenes: waiting · opening · explore · search ·
 *                                            blackout · cinematic
 *                                      opening ─ the story's machine
 *                                      search ── the search's machine
 *                                      blackout ─ the fight's machine
 *
 * Only this starts and stops scenes, so two can never run at once. Others ask with
 * commands and hear what happened as events. Time reaches everything through `tick`, and
 * each scene's `SCENES` entry says whom it reaches.
 */
import { Machine, type Part, type StateDef } from '$lib/machine/machine';
import type { Blackout } from '../components/blackout/game';
import type { RewardId } from '../components/blackout/rewards';
import { EventBus } from '../components/events/bus';
import { CommandBus } from '../components/events/command-bus';
import type { Commands, Events, Messaging } from '../components/events/messages';
import type { createCollection } from '../components/hunt/collection';
import { directHunt } from '../components/hunt/direct';
import { districtFor } from '../components/hunt/districts';
import type { Hunt } from '../components/hunt/hunt';
import { directStory } from '../components/story/direct';
import type { Story } from '../components/story/story';
import type { Watcher } from '../components/watcher/watcher';
import { publish } from './publish';
import { SCENES, type Clock, type Scene } from './scenes';

export type AppStatus = 'chooser' | 'boot' | 'scan' | 'world';

export type ExperienceEvent =
	| { type: 'tick'; dt: number }
	| { type: 'choose' }
	| { type: 'booted' }
	| { type: 'granted'; alias: string }
	| { type: 'reset' }
	| { type: 'ready' }
	| { type: 'search'; realm: string }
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
	collection: Pick<ReturnType<typeof createCollection>, 'reset'>;
	/** An identity scan has the screen: all clocks stop. */
	scanning?: () => boolean;
};

/** Longest step most clocks take, so a stalled tab cannot fail anyone at once. */
export const MAX_STEP = 0.1;

export const createExperience = (parts: ExperienceParts) => {
	const { story, hunt, blackout, watcher, collection, scanning = () => false } = parts;
	const messages: Messaging = {
		events: new EventBus<Events>(),
		commands: new CommandBus<Commands>()
	};
	const { events, commands } = messages;

	let alias: string | undefined;
	let worldUp = false;
	/** What the next search or fight starts with. */
	let wantedRealm = '';
	let carried: readonly RewardId[] = [];

	const CLOCKS: Record<Clock, (dt: number) => void> = {
		story: (dt) => story.tick(Math.min(MAX_STEP, dt)),
		watcher: (dt) => watcher.tick(Math.min(MAX_STEP, dt)),
		search: (dt) => hunt.tick(Math.min(MAX_STEP, dt)),
		// the fight caps its own step
		fight: (dt) => blackout.tick(dt)
	};
	const tickScene = (scene: Scene) => (event: { dt: number }) => {
		for (const clock of SCENES[scene].clocks) CLOCKS[clock](event.dt);
	};

	const search = ({ realm }: { realm: string }): Scene => {
		wantedRealm = realm;
		return 'search';
	};
	const fight = ({ held }: { held: readonly RewardId[] }): Scene => {
		carried = held;
		return 'blackout';
	};
	const cinematic = (): Scene => 'cinematic';

	// each part says where it is, so the whole stack of machines can be read at once
	const opening: Part<ExperienceEvent> = { start: () => story.begin(), path: story.steps.path };
	const searching: Part<ExperienceEvent> = {
		start: () => void hunt.start(wantedRealm),
		stop: () => hunt.abandon(),
		path: hunt.stages.path
	};
	const fighting: Part<ExperienceEvent> = {
		start: () => blackout.enter(carried),
		stop: () => blackout.close(),
		path: blackout.phases.path
	};

	/** Where free play can be left for. */
	const PLAY: readonly Scene[] = ['search', 'blackout', 'cinematic'];

	const states: Record<Scene, StateDef<Scene, ExperienceEvent>> = {
		waiting: {
			to: ['opening', 'explore', ...PLAY],
			// the world may have come up while the identity scan still had the screen
			enter: () => {
				if (worldUp) scenes.send({ type: 'ready' });
			},
			on: {
				tick: tickScene('waiting'),
				ready: () => (story.started && !story.active ? 'explore' : 'opening'),
				search,
				blackout: fight,
				cinematic
			}
		},
		opening: {
			to: ['explore'],
			child: opening,
			// nothing else is allowed to start: `skip` is the way out
			on: {
				tick: tickScene('opening'),
				storyOver: () => (story.active ? undefined : 'explore')
			}
		},
		explore: {
			to: ['opening', ...PLAY],
			on: {
				tick: tickScene('explore'),
				ready: () => (story.started ? undefined : 'opening'),
				search,
				blackout: fight,
				cinematic,
				depart: () => {}
			}
		},
		search: {
			to: ['explore', ...PLAY],
			child: searching,
			on: {
				tick: tickScene('search'),
				search,
				// walking away to the fight takes you back to the hub first
				blackout: (event) => {
					hunt.leave();
					return fight(event);
				},
				cinematic,
				leave: () => {
					hunt.leave();
					return 'explore';
				},
				depart: () => 'explore',
				// asked of the search itself: a new one may have begun since this was sent
				searchOver: () => (hunt.active ? undefined : 'explore')
			}
		},
		blackout: {
			to: ['explore', 'search', 'cinematic'],
			child: fighting,
			on: {
				tick: tickScene('blackout'),
				// asking again walks back up to the door
				blackout: ({ held }) => blackout.enter(held),
				search,
				cinematic,
				leave: () => 'explore',
				depart: () => 'explore',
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
					worldUp = false;
					story.reset();
					hunt.abandon();
					blackout.close();
					collection.reset();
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
	directStory(story, watcher, messages);
	directHunt(hunt, watcher, messages);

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
		({ realm }) => !!districtFor(realm) && send({ type: 'search', realm })
	);
	commands.handle('scene.blackout', ({ held }) => send({ type: 'blackout', held }));
	commands.handle('scene.leave', () => send({ type: 'leave' }));
	commands.handle('scene.depart', () => send({ type: 'depart' }));
	commands.handle('scene.cinematic', () => send({ type: 'cinematic' }));
	commands.handle('scene.endCinematic', () => send({ type: 'cinematicEnd' }));
	events.on('world.ready', () => {
		worldUp = true;
		send({ type: 'ready' });
	});

	app.start();

	return {
		messages,
		app,
		scenes,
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
