import { describe, expect, it, vi } from 'vitest';
import { seededRandom } from '$lib/test/random';
import { Blackout } from '$lib/features/blackout/game';
import type { Commands } from './messages';
import { createCollection } from '$lib/features/rewards/collection';
import { DISTRICTS } from '$lib/features/search/districts';
import { Hunt } from '$lib/features/search/hunt';
import { Story } from '$lib/features/opening/story';
import { SWEEP } from '$lib/features/stealth/sweep';
import { Watcher } from '$lib/features/watcher/watcher';
import { createExperience, MAX_STEP } from './director';
import type { Scene } from './scenes';

vi.mock('$lib/core/logging');

const NOTHING = {} as Record<string, never>;

const build = (scanning: () => boolean = () => false) => {
	const parts = {
		story: new Story(),
		hunt: new Hunt(),
		blackout: new Blackout(),
		watcher: new Watcher({ random: () => 0.5 }),
		collection: createCollection(),
		scanning
	};
	const experience = createExperience(parts);
	const { events, commands } = experience.messages;
	const travel = vi.fn();
	commands.handle('world.travel', travel);
	const shell = vi.fn();
	commands.handle('shell.run', shell);
	const ask = <K extends keyof Commands>(command: K, payload: Commands[K]) =>
		commands.dispatch(command, payload);
	const scene = () => experience.snapshot().scene;
	const enter = () => {
		experience.choose();
		experience.booted();
		experience.grant('neo');
	};
	const ready = () => events.emit('world.ready', {});
	/** In the world with the opening behind us. */
	const play = () => {
		enter();
		ready();
		parts.story.skip();
	};
	return { ...parts, experience, events, ask, travel, shell, scene, enter, ready, play };
};

/** How many of the scenes' own machines are mid-way through something. */
const busy = ({ story, hunt, blackout }: ReturnType<typeof build>) =>
	[story.active, hunt.active, blackout.open].filter(Boolean).length;

describe('the app', () => {
	it('goes from the chooser through boot and the scan into the world', () => {
		const { experience } = build();
		const seen: string[] = [];
		experience.subscribe(({ app }) => seen.push(app));

		expect(experience.choose()).toBe(true);
		experience.booted();
		experience.grant('trinity');

		expect(seen).toEqual(['chooser', 'boot', 'scan', 'world']);
		expect(experience.snapshot()).toEqual({ app: 'world', scene: 'waiting', alias: 'trinity' });
	});

	it('carries on, without booting again, when chosen again within a visit', () => {
		const { experience, play } = build();
		play();

		expect(experience.choose()).toBe(false);

		expect(experience.snapshot()).toMatchObject({ app: 'world', scene: 'explore', alias: 'neo' });
	});

	it('takes a replacement alias without leaving the scene', () => {
		const { experience, play, ask, scene } = build();
		play();
		ask('scene.blackout', { held: [] });

		experience.grant('morpheus');

		expect(experience.snapshot().alias).toBe('morpheus');
		expect(scene()).toBe('blackout');
	});

	it('clears everything away on reset, and the next visit starts from the top', () => {
		const t = build();
		t.play();
		t.collection.take('experience');
		t.ask('scene.blackout', { held: [] });

		t.experience.reset();

		expect(t.experience.snapshot()).toMatchObject({ app: 'chooser', scene: undefined });
		expect(busy(t)).toBe(0);
		expect(t.experience.choose()).toBe(true);
		expect(t.story.started).toBe(false);
		expect(t.collection.held()).toEqual([]);
		expect(t.experience.snapshot().alias).toBeUndefined();
	});

	it('refuses every scene outside the world', () => {
		const { ask, experience, hunt, blackout } = build();
		experience.choose();

		expect(ask('scene.search', { realm: 'about' })).toBe(false);
		expect(ask('scene.blackout', { held: [] })).toBe(false);
		expect(ask('scene.cinematic', NOTHING)).toBe(false);
		expect(hunt.active || blackout.open).toBe(false);
	});
});

describe('the scenes', () => {
	it('start the opening once the world is up, even if it was up first', () => {
		const early = build();
		early.experience.choose();
		early.experience.booted();
		early.ready();
		expect(early.story.started).toBe(false);
		early.experience.grant('neo');
		expect(early.scene()).toBe('opening');

		const late = build();
		late.enter();
		expect(late.scene()).toBe('waiting');
		late.ready();
		expect(late.scene()).toBe('opening');
		expect(late.story.snapshot().beat).toBe('seen');
	});

	it('do not carry a world that was up into the next visit', () => {
		const t = build();
		t.play();
		t.experience.reset();

		t.enter();

		expect(t.scene()).toBe('waiting');
	});

	it('keep the opening to itself until it is skipped or played out', () => {
		const t = build();
		t.enter();
		t.ready();

		expect(t.ask('scene.search', { realm: 'about' })).toBe(false);
		expect(t.ask('scene.blackout', { held: [] })).toBe(false);
		expect(t.ask('scene.cinematic', NOTHING)).toBe(false);
		t.ask('scene.depart', NOTHING);
		expect(t.scene()).toBe('opening');

		t.story.command('skip');

		expect(t.scene()).toBe('explore');
	});

	it('move between the search, the fight and free play, never running two at once', () => {
		const t = build();
		t.play();
		const step = (expected: Scene, running: number) => {
			expect(t.scene()).toBe(expected);
			expect(busy(t)).toBe(running);
		};

		t.ask('scene.search', { realm: 'experience' });
		step('search', 1);
		t.ask('scene.blackout', { held: ['lens'] });
		step('blackout', 1);
		expect(t.blackout.snapshot()).toMatchObject({ phase: 'door', held: ['lens'] });
		t.ask('scene.search', { realm: 'about' });
		step('search', 1);
		t.ask('scene.cinematic', NOTHING);
		step('cinematic', 0);
		t.ask('scene.endCinematic', NOTHING);
		step('explore', 0);
	});

	it('walk you back to the hub when a search is given up, but not when the shell leaves', () => {
		const t = build();
		t.play();
		const home = { from: 'hub', to: 'hub' };

		t.ask('scene.search', { realm: 'about' });
		t.ask('scene.depart', NOTHING);
		expect(t.scene()).toBe('explore');
		expect(t.travel).not.toHaveBeenCalledWith(home);

		t.ask('scene.search', { realm: 'about' });
		t.ask('scene.leave', NOTHING);
		expect(t.scene()).toBe('explore');
		expect(t.travel).toHaveBeenLastCalledWith(home);
	});

	it('walk back to the hub on the way from a search to the fight, and stay there', () => {
		const t = build();
		t.play();
		t.ask('scene.search', { realm: 'about' });

		t.ask('scene.blackout', { held: [] });

		expect(t.travel).toHaveBeenLastCalledWith({ from: 'hub', to: 'hub' });
		expect(t.scene()).toBe('blackout');
		expect(t.blackout.open).toBe(true);
	});

	it('can start another search from the middle of one', () => {
		const t = build();
		t.play();
		t.ask('scene.search', { realm: 'experience' });
		t.hunt.walk(t.hunt.fork!.right);

		t.ask('scene.search', { realm: 'about' });

		expect(t.scene()).toBe('search');
		expect(t.hunt.snapshot()).toMatchObject({ realm: 'about', step: 0 });
		expect(t.hunt.stages.state).toBe('fork1');
	});

	it('ignores news that a search or fight is over while one is on', () => {
		const t = build();
		t.play();

		t.ask('scene.search', { realm: 'about' });
		t.experience.app.send({ type: 'searchOver' });
		expect(t.scene()).toBe('search');

		t.ask('scene.blackout', { held: [] });
		t.experience.app.send({ type: 'fightOver' });
		expect(t.scene()).toBe('blackout');
	});

	it('stops a search that is still on when the scene moves on, and says so', () => {
		const t = build();
		t.play();
		const news = vi.fn();
		t.hunt.on(news);
		t.ask('scene.search', { realm: 'about' });

		t.ask('scene.cinematic', NOTHING);

		expect(t.hunt.active).toBe(false);
		expect(t.hunt.snapshot().realm).toBeUndefined();
		expect(news).toHaveBeenCalledWith({ type: 'abandoned' });
	});

	it('shows the fight closed to everything watching it when the scene moves on', () => {
		const t = build();
		t.play();
		t.ask('scene.blackout', { held: [] });
		expect(t.blackout.snapshot().phase).toBe('door');

		t.ask('scene.search', { realm: 'about' });

		expect(t.blackout.snapshot().phase).toBe('closed');
	});

	it('refuse a search of nowhere', () => {
		const t = build();
		t.play();

		expect(t.ask('scene.search', { realm: 'nowhere' })).toBe(false);
		expect(t.scene()).toBe('explore');
	});

	it('return to free play when a search finds its door, and go through it', async () => {
		const t = build();
		t.play();
		t.ask('scene.search', { realm: 'experience' });

		for (const { right } of [...t.hunt.district!.forks]) t.hunt.walk(right);
		await Promise.resolve();

		expect(t.scene()).toBe('explore');
		expect(t.shell).toHaveBeenCalledWith({ command: 'cd /experience' });
	});

	it('return to free play when a search or fight ends by itself', () => {
		const t = build();
		t.play();

		t.ask('scene.search', { realm: 'about' });
		t.hunt.leave();
		expect(t.scene()).toBe('explore');

		t.ask('scene.blackout', { held: [] });
		t.blackout.close();
		expect(t.scene()).toBe('explore');
	});

	it('go back to the door of the fight when it is asked for again', () => {
		const t = build();
		t.play();
		t.ask('scene.blackout', { held: [] });
		t.blackout.proceed();

		t.ask('scene.blackout', { held: ['kit'] });

		expect(t.scene()).toBe('blackout');
		expect(t.blackout.snapshot()).toMatchObject({ phase: 'door', held: ['kit'] });
	});

	it('send the Watcher away for the arrival', () => {
		const t = build();
		t.play();
		t.watcher.provoke();

		t.ask('scene.cinematic', NOTHING);

		expect(t.watcher.snapshot().phase).toBe('dormant');
	});

	it('announce each change', () => {
		const t = build();
		const changes = vi.fn();
		t.events.on('scene.changed', changes);

		t.play();

		expect(changes.mock.calls.map(([c]) => c.to)).toEqual(['opening', 'explore']);
	});

	it('can be read as one stack of machines', () => {
		const t = build();
		t.play();
		expect(t.experience.app.path()).toEqual(['app:world', 'scenes:explore']);

		t.ask('scene.search', { realm: 'about' });

		expect(t.experience.app.path()).toEqual([
			'app:world',
			'scenes:search',
			'search:fork1',
			'sweep:clear'
		]);
	});

	it('each have a way back to free play', () => {
		const graph = build().experience.scenes.graph();
		for (const start of Object.keys(graph) as Scene[]) {
			const reached = new Set<Scene>([start]);
			for (const scene of reached) graph[scene].forEach((next) => reached.add(next));
			expect([...reached], start).toContain('explore');
		}
	});

	it('hold their promises through anything asked in any order', () => {
		const t = build();
		t.enter();
		const random = seededRandom(7);
		const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)];
		const moves = [
			() => t.ready(),
			() => t.story.command('skip'),
			() => t.ask('scene.search', { realm: pick(DISTRICTS).realm }),
			() => t.ask('scene.blackout', { held: [] }),
			() => t.ask('scene.leave', NOTHING),
			() => t.ask('scene.depart', NOTHING),
			() => t.ask('scene.cinematic', NOTHING),
			() => t.ask('scene.endCinematic', NOTHING),
			() => t.hunt.walk(pick(['left', 'ahead', 'right']), true),
			() => t.hunt.leave(),
			() => t.blackout.proceed(),
			() => t.blackout.close(),
			() => t.experience.tick(random()),
			() => t.watcher.travel()
		];
		const visited = new Set<Scene>([t.scene()!]);
		for (let i = 0; i < 4000; i++) {
			pick(moves)();
			const scene = t.scene()!;
			visited.add(scene);
			expect(
				[t.story.active, t.hunt.active, t.blackout.open],
				`after ${i} moves, in ${scene}`
			).toEqual([scene === 'opening', scene === 'search', scene === 'blackout']);
		}
		expect([...visited].sort()).toEqual(
			['blackout', 'cinematic', 'explore', 'opening', 'search', 'waiting'].sort()
		);
	});
});

describe('the clock', () => {
	/** Which parts get time when one tick is given, by watching where it is passed. */
	const watch = (t: ReturnType<typeof build>) => {
		/** A part is given time when its machine is sent it, or offered it by its scene. */
		const given = (machine: { send: unknown; offer: unknown }) => [
			vi.spyOn(machine as { send: (e: never) => boolean }, 'send'),
			vi.spyOn(machine as { offer: (e: never) => boolean }, 'offer')
		];
		const spies = {
			story: given(t.story.steps),
			watcher: [vi.spyOn(t.watcher, 'tick')],
			search: given(t.hunt.stages),
			fight: given(t.blackout.phases)
		};
		const isTick = (list: { mock: { calls: unknown[][] } }[]) =>
			list.some((spy) =>
				spy.mock.calls.some(([event]) => (event as { type?: string } | undefined)?.type === 'tick')
			);
		return () => {
			Object.values(spies).forEach((list) => list.forEach((spy) => spy.mockClear()));
			t.experience.tick(0.05);
			return Object.entries(spies)
				.filter(([name, list]) =>
					name === 'watcher' ? list[0].mock.calls.length > 0 : isTick(list)
				)
				.map(([name]) => name)
				.sort();
		};
	};

	// each scene gives time to its own machine, as its child, and to nothing else
	it('reaches only what each scene runs', () => {
		const t = build();
		const ticked = watch(t);
		const check = (scene: Scene, runs: string[]) => {
			expect(t.scene()).toBe(scene);
			expect(ticked(), scene).toEqual(runs.sort());
		};

		t.enter();
		check('waiting', ['story', 'watcher']);
		t.ready();
		check('opening', ['story']);
		t.story.skip();
		check('explore', ['story', 'watcher']);
		t.ask('scene.search', { realm: 'about' });
		check('search', ['search']);
		t.ask('scene.blackout', { held: [] });
		check('blackout', ['fight']);
		t.ask('scene.cinematic', NOTHING);
		check('cinematic', []);
	});

	it('stops altogether outside the world, and while a scan has the screen', () => {
		let scanning = false;
		const t = build(() => scanning);
		const ticked = watch(t);
		t.experience.choose();
		expect(ticked()).toEqual([]);

		t.experience.booted();
		t.experience.grant('neo');
		scanning = true;

		expect(ticked()).toEqual([]);
	});

	it('takes only a short step after a stall', () => {
		const t = build();
		t.play();
		const spy = vi.spyOn(t.watcher, 'tick');

		t.experience.tick(30);

		expect(spy).toHaveBeenCalledWith(MAX_STEP);
	});

	it('moves the search on', () => {
		const t = build();
		t.play();
		t.ask('scene.search', { realm: 'about' });

		for (let s = 0; s < SWEEP.clear + 0.5; s += 0.1) t.experience.tick(0.1);

		expect(t.hunt.snapshot().sight).toBe('turning');
	});

	it('says each time it has ticked', () => {
		const t = build();
		t.play();
		const frames: number[] = [];
		t.experience.frames.subscribe((n) => frames.push(n));

		t.experience.tick(0.1);

		expect(frames).toEqual([0, 1]);
	});
});
