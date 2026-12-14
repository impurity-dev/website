import { describe, expect, it, vi } from 'vitest';
import { seededRandom } from '#lib/test/random';
import { Blackout } from '#lib/visit/blackout/game';
import type { Commands } from './messages';
import { Collection } from '#lib/kit/rewards/collection';
import { Story } from '#lib/visit/story/story';
import { Watcher } from '#lib/kit/watcher/watcher';
import { Experience, MAX_STEP } from './director';
import { avatar } from '#lib/visit/city/realm/avatar';
import type { Scene } from './scenes';

vi.mock('#lib/core/logging');

const NOTHING = {} as Record<string, never>;

const build = (scanning: () => boolean = () => false) => {
	const parts = {
		story: new Story(),
		blackout: new Blackout(),
		watcher: new Watcher({ random: () => 0.5 }),
		collection: new Collection(),
		scanning
	};
	const experience = new Experience(parts);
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
const busy = ({ story, blackout }: ReturnType<typeof build>) =>
	[story.active, blackout.open].filter(Boolean).length;

describe('the app', () => {
	it('tells the opening the alias the scan granted, and the new one when it is replaced', () => {
		const { story, experience, enter } = build();
		const call = vi.spyOn(story, 'call');
		enter();
		expect(call).toHaveBeenLastCalledWith('neo');
		experience.grant('smith');
		expect(call).toHaveBeenLastCalledWith('smith');
	});

	it('goes from the chooser through boot and the scan into the world', () => {
		const { experience } = build();
		const seen: string[] = [];
		experience.subscribe(({ app }) => seen.push(app));

		expect(experience.choose()).toBe(true);
		experience.booted();
		experience.grant('trinity');

		expect(seen).toEqual(['chooser', 'boot', 'scan', 'world']);
		expect(experience.snapshot()).toEqual({
			app: 'world',
			scene: 'waiting',
			visit: 0,
			breakin: 'cold',
			alias: 'trinity'
		});
	});

	it('carries on, without booting again, when chosen again within a visit', () => {
		const { experience, play } = build();
		play();

		expect(experience.choose()).toBe(false);

		expect(experience.snapshot()).toMatchObject({
			app: 'world',
			scene: 'explore',
			alias: 'neo'
		});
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
		t.collection.skip('experience');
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
		const { ask, experience, blackout } = build();
		experience.choose();

		expect(ask('scene.blackout', { held: [] })).toBe(false);
		expect(ask('scene.cinematic', NOTHING)).toBe(false);
		expect(blackout.open).toBe(false);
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
		// the opening begins on the train coming in
		expect(late.story.snapshot().beat).toBe('ride');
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

		expect(t.ask('scene.blackout', { held: [] })).toBe(false);
		expect(t.ask('scene.cinematic', NOTHING)).toBe(false);
		t.ask('scene.depart', NOTHING);
		expect(t.scene()).toBe('opening');

		t.story.command('skip tutorial');

		expect(t.scene()).toBe('explore');
	});

	it('move between the fight, the arrival and free play, never running two at once', () => {
		const t = build();
		t.play();
		const step = (expected: Scene, running: number) => {
			expect(t.scene()).toBe(expected);
			expect(busy(t)).toBe(running);
		};

		t.ask('scene.blackout', { held: ['lens'] });
		step('blackout', 1);
		expect(t.blackout.snapshot()).toMatchObject({ phase: 'door', held: ['lens'] });
		t.ask('scene.cinematic', NOTHING);
		step('cinematic', 0);
		t.ask('scene.endCinematic', NOTHING);
		step('explore', 0);
	});

	it('leave you where you stand in the city when the fight is given up or the shell leaves', () => {
		const t = build();
		t.play();

		t.ask('scene.blackout', { held: [] });
		t.ask('scene.depart', NOTHING);
		expect(t.scene()).toBe('explore');

		t.ask('scene.blackout', { held: [] });
		t.ask('scene.leave', NOTHING);
		expect(t.scene()).toBe('explore');
		expect(t.travel).not.toHaveBeenCalled();
	});

	it('ignores news that the fight is over while one is on', () => {
		const t = build();
		t.play();

		t.ask('scene.blackout', { held: [] });
		t.experience.app.send({ type: 'fightOver' });
		expect(t.scene()).toBe('blackout');
	});

	it('shows the fight closed to everything watching it when the scene moves on', () => {
		const t = build();
		t.play();
		t.ask('scene.blackout', { held: [] });
		expect(t.blackout.snapshot().phase).toBe('door');

		t.ask('scene.cinematic', NOTHING);

		expect(t.blackout.snapshot().phase).toBe('closed');
	});

	it('return to free play when the fight ends by itself', () => {
		const t = build();
		t.play();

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

		t.ask('scene.blackout', { held: [] });

		expect(t.experience.app.path()).toEqual(['app:world', 'scenes:blackout', 'fight:door']);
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
			() => t.ask('scene.blackout', { held: [] }),
			() => t.ask('scene.leave', NOTHING),
			() => t.ask('scene.depart', NOTHING),
			() => t.ask('scene.cinematic', NOTHING),
			() => t.ask('scene.endCinematic', NOTHING),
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
			expect([t.story.active, t.blackout.open], `after ${i} moves, in ${scene}`).toEqual([
				scene === 'opening',
				scene === 'blackout'
			]);
		}
		expect([...visited].sort()).toEqual(
			['blackout', 'cinematic', 'explore', 'opening', 'waiting'].sort()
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
			fight: given(t.blackout.phases)
		};
		const isTick = (list: { mock: { calls: unknown[][] } }[]) =>
			list.some((spy) =>
				spy.mock.calls.some(
					([event]) => (event as { type?: string } | undefined)?.type === 'tick'
				)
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

	it('says each time it has ticked', () => {
		const t = build();
		t.play();
		const frames: number[] = [];
		t.experience.frames.subscribe((n) => frames.push(n));

		t.experience.tick(0.1);

		expect(frames).toEqual([0, 1]);
	});
});

describe('on the way', () => {
	/** Set off for the market from Edge and give the walk its time. */
	const walk = (t: ReturnType<typeof build>, calm = true) => {
		const struck: string[] = [];
		const said: string[] = [];
		t.events.on('ambush.struck', ({ by }) => struck.push(by));
		t.events.on('ambush.said', ({ lines }) => said.push(...lines));
		t.play();
		// past the quiet spell the opening leaves behind it
		if (calm) for (let i = 0; i < 700; i++) t.experience.tick(0.1);
		avatar.place('plaza:edge');
		t.experience.messages.commands.dispatch('hub.skip', {});
		avatar.go('service-row');
		const run = (until: () => boolean) => {
			for (let i = 0; i < 2000 && !until() && !avatar.node; i++) {
				avatar.step(0.05);
				t.experience.tick(0.05);
			}
		};
		return { struck, said, run };
	};

	it('the eye strikes whoever walks into it, freezes them, and throws them back', () => {
		const t = build();
		const { struck, said, run } = walk(t);
		run(() => !!t.watcher.snapshot().encounter);
		expect(struck).toEqual(['eye']);
		expect(avatar.held).toBe(true);
		const before = t.watcher.snapshot().integrity;
		run(() => !t.watcher.snapshot().encounter);
		expect(t.watcher.snapshot().integrity).toBeLessThan(before);
		expect(avatar.held).toBe(false);
		expect(avatar.node).toBe('plaza:edge');
		expect(said.at(-1)).toContain('throws you back');
	});

	it('typing what it throws at you walks you on', () => {
		const t = build();
		const { run } = walk(t);
		run(() => !!t.watcher.snapshot().encounter);
		t.ask('watcher.answer', { text: t.watcher.snapshot().encounter!.phrase });
		expect(avatar.held).toBe(false);
		run(() => false);
		expect(avatar.node).toBe('plaza:service-row');
	});

	it('says nothing and does nothing in the quiet spell after the opening', () => {
		const t = build();
		const { struck, said, run } = walk(t, false);
		run(() => false);
		expect([struck, said]).toEqual([[], []]);
		expect(avatar.node).toBe('plaza:service-row');
	});

	it('typing ghost into it lets go of you', () => {
		const t = build();
		const { run } = walk(t);
		run(() => !!t.watcher.snapshot().encounter);
		t.ask('watcher.answer', { text: 'ghost' });
		t.experience.tick(0.05);
		expect(avatar.held).toBe(false);
		run(() => false);
		expect(avatar.node).toBe('plaza:service-row');
	});
});

describe('a section and its reward', () => {
	it('is talked through by the crew from arrival to taking, once the opening is over', () => {
		const t = build();
		const said: string[] = [];
		t.events.on('rewards.said', ({ lines }) => said.push(...lines));
		t.play();
		t.collection.reset();
		t.events.emit('world.arrived', { to: 'contact' });
		expect(said.at(-1)).toMatch(/^\[ORIN\] The Line/);
		t.events.emit('shell.read', { paths: [t.collection.errand('contact')!.files[0]] });
		expect(said.at(-1)).toMatch(/'take' it/);
		t.experience.messages.commands.ask('rewards.take', { realm: 'contact' });
		expect(said.join(' ')).toMatch(/THE LINE.*calls for a hint/);
	});
});
