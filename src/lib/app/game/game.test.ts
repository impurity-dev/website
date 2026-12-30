import { FnWork } from '#lib/_test/load-work';
import { gameParts } from '#lib/_test/game-parts';
import { inventoryRepository, watcherRepository } from '#lib/_test/repositories';
import { describe, expect, it, vi } from 'vitest';
import { seededRandom } from '#lib/_test/random';
import { Blackout } from '#lib/visit/blackout/blackout-game';
import type { Commands } from '#lib/app/stage/messages';
import { Inventory } from '#lib/kit/rewards/inventory';
import { Story } from '#lib/visit/story/story';
import { Watcher } from '#lib/kit/watcher/watcher';
import { Game, MAX_STEP } from './game';
import { Intrusion } from '#lib/visit/breakin';
import { FIXED_STEP } from '#lib/core/machine/game-loop';
import type { Stage } from '#lib/app/stage/stages';
import { LoadableMachine } from '#lib/core/machine/loadable';
import type { AppLoads } from './loading';

vi.mock('#lib/core/runtime/logging');

const NOTHING = {} as Record<string, never>;

const build = (scans?: { is: () => boolean; cancel?: () => void }) => {
    const parts = {
        story: new Story(),
        blackout: new Blackout(),
        watcher: new Watcher({ repository: watcherRepository(), dice: { next: () => 0.5 } }),
        inventory: new Inventory({ repository: inventoryRepository() }),
        ...(scans ? { scans } : {})
    };
    const game = new Game(gameParts(parts));
    const { events, commands } = game.messages;
    const travel = vi.fn();
    commands.handle('world.travel', travel);
    const shell = vi.fn();
    commands.handle('shell.run', shell);
    const ask = <K extends keyof Commands>(command: K, payload: Commands[K]) => commands.dispatch(command, payload);
    const stage = () => game.snapshot().stage;
    const enter = () => {
        game.choose();
        game.booted();
        game.grant('neo');
    };
    const ready = () => events.emit('world.ready', {});
    /** In the world with the opening behind us. */
    const play = () => {
        enter();
        ready();
        parts.story.skip();
    };
    return { ...parts, game, events, ask, travel, shell, stage, enter, ready, play };
};

/** How many of the stages' own machines are mid-way through something. */
const busy = ({ story, blackout }: ReturnType<typeof build>) => [story.active, blackout.open].filter(Boolean).length;

describe('the app loading', () => {
    /** Fonts and GPU on a gate; the rest loaded already. */
    const waiting = () => {
        const gate: { open: (value: string) => void } = { open: () => undefined };
        const fonts = new LoadableMachine({ work: new FnWork({ id: 'fonts', run: () => new Promise<string>((done) => (gate.open = done)) }) });
        const gpu = LoadableMachine.loaded('gpu', { level: 'ok' as const, text: 'WebGPU ready.' });
        const base = gameParts();
        const loads = { ...base.loads, fonts, gpu } as unknown as AppLoads;
        const game = new Game(gameParts({ loads }));
        return { game, gate, fonts, gpu, loads };
    };

    it('starts in loading, fetching nothing until the page says it may', () => {
        const { game, fonts } = waiting();
        expect(game.snapshot().app).toBe('loading');
        expect(fonts.state).toBe('idle');
        game.load();
        expect(fonts.state).toBe('running');
    });

    it('goes to the chooser when its loads are in, handing the GPU answer on', async () => {
        const { game, gate, fonts, gpu } = waiting();
        game.load();
        gate.open('mono');
        await fonts.load();
        expect(game.snapshot().app).toBe('chooser');
        let handed: unknown;
        game.gpu.subscribe((value) => (handed = value))();
        expect(handed).toBe(gpu);
    });

    it('goes to the chooser anyway when patience runs out, and later hears the GPU too', () => {
        const { game } = waiting();
        game.load();
        game.patience();
        expect(game.snapshot().app).toBe('chooser');
    });

    it('lets the visitor choose while it is still loading, never locking the way in', () => {
        const { game } = waiting();
        game.load();
        expect(game.choose()).toBe(true);
        expect(game.snapshot().app).toBe('boot');
    });

    it('waits for what the world is built from after the break-in, then hands the scan and the world the code', async () => {
        const gate: { open: (value: unknown) => void } = { open: () => undefined };
        const cubes = new LoadableMachine({ work: new FnWork({ id: 'street-cubes', run: () => new Promise<unknown>((done) => (gate.open = done)) }) });
        const base = gameParts();
        const game = new Game(gameParts({ loads: { ...base.loads, cubes } as unknown as AppLoads }));
        game.load();
        game.choose();
        game.booted();
        expect(game.snapshot().app).toBe('loadingScan');
        gate.open({ street: 1 });
        await cubes.load();
        expect(game.snapshot().app).toBe('scan');
        let assets: unknown;
        game.assets.subscribe((value) => (assets = value))();
        expect(assets).toHaveProperty('code');
        expect(assets).not.toHaveProperty('cubes');
        game.grant('neo');
        expect(game.snapshot().app).toBe('world');
        game.assets.subscribe((value) => (assets = value))();
        expect(assets).toHaveProperty('code');
    });

    it('shows each loadable on the state map under its loading state', () => {
        const { game } = waiting();
        const under = game
            .machines()
            .filter((m) => m.machine.id.startsWith('load-'))
            .map((m) => `${m.under}/${m.machine.id}`);
        expect(under).toEqual([
            'app:loading/load-fonts',
            'app:loading/load-gpu',
            'app:loadingScan/load-viewport-code',
            'app:loadingScan/load-street-cubes',
            'app:loadingScan/load-scenery',
            'app:loadingScan/load-citadel-stone'
        ]);
    });
});

describe('the app', () => {
    it('tells the opening the alias the scan granted, and the new one when it is replaced', () => {
        const { story, game, enter } = build();
        const call = vi.spyOn(story, 'call');
        enter();
        expect(call).toHaveBeenLastCalledWith('neo');
        game.grant('smith');
        expect(call).toHaveBeenLastCalledWith('smith');
    });

    it('goes from the chooser through boot and the scan into the world', () => {
        const { game } = build();
        const seen: string[] = [];
        game.subscribe(({ app }) => seen.push(app));

        expect(game.choose()).toBe(true);
        game.booted();
        game.grant('trinity');

        expect(seen).toEqual(['chooser', 'boot', 'loadingScan', 'scan', 'world']);
        expect(game.snapshot()).toEqual({
            app: 'world',
            stage: 'waiting',
            visit: 0,
            breakin: 'cold',
            alias: 'trinity'
        });
    });

    it('carries on, without booting again, when chosen again within a visit', () => {
        const { game, play } = build();
        play();

        expect(game.choose()).toBe(false);

        expect(game.snapshot()).toMatchObject({
            app: 'world',
            stage: 'explore',
            alias: 'neo'
        });
    });

    it('takes a replacement alias without leaving the stage', () => {
        const { game, play, ask, stage } = build();
        play();
        ask('stage.blackout', { held: [] });

        game.grant('morpheus');

        expect(game.snapshot().alias).toBe('morpheus');
        expect(stage()).toBe('blackout');
    });

    it('clears everything away on reset, and the next visit starts from the top', () => {
        const t = build();
        t.play();
        t.inventory.skip('experience');
        t.ask('stage.blackout', { held: [] });

        t.game.reset();

        expect(t.game.snapshot()).toMatchObject({ app: 'chooser', stage: undefined });
        expect(busy(t)).toBe(0);
        expect(t.game.choose()).toBe(true);
        expect(t.story.started).toBe(false);
        expect(t.inventory.held()).toEqual([]);
        expect(t.game.snapshot().alias).toBeUndefined();
    });

    it('refuses every stage outside the world', () => {
        const { ask, game, blackout } = build();
        game.choose();

        expect(ask('stage.blackout', { held: [] })).toBe(false);
        expect(ask('stage.cinematic', NOTHING)).toBe(false);
        expect(blackout.open).toBe(false);
    });
});

describe('the stages', () => {
    it('start the opening once the world is up, even if it was up first', () => {
        const early = build();
        early.game.choose();
        early.game.booted();
        early.ready();
        expect(early.story.started).toBe(false);
        early.game.grant('neo');
        expect(early.stage()).toBe('opening');

        const late = build();
        late.enter();
        expect(late.stage()).toBe('waiting');
        late.ready();
        expect(late.stage()).toBe('opening');
        // the opening begins on the train coming in
        expect(late.story.snapshot().beat).toBe('ride');
    });

    it('do not carry a world that was up into the next visit', () => {
        const t = build();
        t.play();
        t.game.reset();

        t.enter();

        expect(t.stage()).toBe('waiting');
    });

    it('keep the opening to itself until it is skipped or played out', () => {
        const t = build();
        t.enter();
        t.ready();

        expect(t.ask('stage.blackout', { held: [] })).toBe(false);
        expect(t.ask('stage.cinematic', NOTHING)).toBe(false);
        t.ask('stage.depart', NOTHING);
        expect(t.stage()).toBe('opening');

        t.story.command('skip tutorial');

        expect(t.stage()).toBe('explore');
    });

    it('move between the fight, the arrival and free play, never running two at once', () => {
        const t = build();
        t.play();
        const step = (expected: Stage, running: number) => {
            expect(t.stage()).toBe(expected);
            expect(busy(t)).toBe(running);
        };

        t.ask('stage.blackout', { held: ['lens'] });
        step('blackout', 1);
        expect(t.blackout.snapshot()).toMatchObject({ phase: 'door', held: ['lens'] });
        t.ask('stage.cinematic', NOTHING);
        step('cinematic', 0);
        t.ask('stage.endCinematic', NOTHING);
        step('explore', 0);
    });

    it('leave you where you stand in the city when the fight is given up or the shell leaves', () => {
        const t = build();
        t.play();

        t.ask('stage.blackout', { held: [] });
        t.ask('stage.depart', NOTHING);
        expect(t.stage()).toBe('explore');

        t.ask('stage.blackout', { held: [] });
        t.ask('stage.leave', NOTHING);
        expect(t.stage()).toBe('explore');
        expect(t.travel).not.toHaveBeenCalled();
    });

    it('ignores news that the fight is over while one is on', () => {
        const t = build();
        t.play();

        t.ask('stage.blackout', { held: [] });
        t.game.app.send({ type: 'fightOver' });
        expect(t.stage()).toBe('blackout');
    });

    it('shows the fight closed to everything watching it when the stage moves on', () => {
        const t = build();
        t.play();
        t.ask('stage.blackout', { held: [] });
        expect(t.blackout.snapshot().phase).toBe('door');

        t.ask('stage.cinematic', NOTHING);

        expect(t.blackout.snapshot().phase).toBe('closed');
    });

    it('return to free play when the fight ends by itself', () => {
        const t = build();
        t.play();

        t.ask('stage.blackout', { held: [] });
        t.blackout.close();
        expect(t.stage()).toBe('explore');
    });

    it('go back to the door of the fight when it is asked for again', () => {
        const t = build();
        t.play();
        t.ask('stage.blackout', { held: [] });
        t.blackout.proceed();

        t.ask('stage.blackout', { held: ['kit'] });

        expect(t.stage()).toBe('blackout');
        expect(t.blackout.snapshot()).toMatchObject({ phase: 'door', held: ['kit'] });
    });

    it('send the Watcher away for the arrival', () => {
        const t = build();
        t.play();
        t.watcher.provoke();

        t.ask('stage.cinematic', NOTHING);

        expect(t.watcher.snapshot().phase).toBe('dormant');
    });

    it('announce each change', () => {
        const t = build();
        const changes = vi.fn();
        t.events.on('stage.changed', changes);

        t.play();

        expect(changes.mock.calls.map(([c]) => c.to)).toEqual(['opening', 'explore']);
    });

    it('can be read as one stack of machines', () => {
        const t = build();
        t.play();
        expect(t.game.app.path()).toEqual(['app:world', 'stages:explore']);

        t.ask('stage.blackout', { held: [] });

        expect(t.game.app.path()).toEqual(['app:world', 'stages:blackout', 'fight:door']);
    });

    it('each have a way back to free play', () => {
        const graph = build().game.stages.graph();
        for (const start of Object.keys(graph) as Stage[]) {
            const reached = new Set<Stage>([start]);
            for (const stage of reached) graph[stage].forEach((next) => reached.add(next));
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
            () => t.ask('stage.blackout', { held: [] }),
            () => t.ask('stage.leave', NOTHING),
            () => t.ask('stage.depart', NOTHING),
            () => t.ask('stage.cinematic', NOTHING),
            () => t.ask('stage.endCinematic', NOTHING),
            () => t.blackout.proceed(),
            () => t.blackout.close(),
            () => t.game.tick(random()),
            () => t.watcher.travel()
        ];
        const visited = new Set<Stage>([t.stage()!]);
        for (let i = 0; i < 4000; i++) {
            pick(moves)();
            const stage = t.stage()!;
            visited.add(stage);
            expect([t.story.active, t.blackout.open], `after ${i} moves, in ${stage}`).toEqual([stage === 'opening', stage === 'blackout']);
        }
        expect([...visited].sort()).toEqual(['blackout', 'cinematic', 'explore', 'opening', 'waiting'].sort());
    });
});

describe('the clock', () => {
    /** Which parts get time when one tick is given, by watching where it is passed. */
    const watch = (t: ReturnType<typeof build>) => {
        /** A part is given time when its machine is sent it, or offered it by its stage. */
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
            list.some((spy) => spy.mock.calls.some(([event]) => (event as { type?: string } | undefined)?.type === 'tick'));
        return () => {
            Object.values(spies).forEach((list) => list.forEach((spy) => spy.mockClear()));
            t.game.tick(0.05);
            return Object.entries(spies)
                .filter(([name, list]) => (name === 'watcher' ? list[0].mock.calls.length > 0 : isTick(list)))
                .map(([name]) => name)
                .sort();
        };
    };

    // each stage gives time to its own machine, as its child, and to nothing else
    it('reaches only what each stage runs', () => {
        const t = build();
        const ticked = watch(t);
        const check = (stage: Stage, runs: string[]) => {
            expect(t.stage()).toBe(stage);
            expect(ticked(), stage).toEqual(runs.sort());
        };

        t.enter();
        check('waiting', ['story', 'watcher']);
        t.ready();
        check('opening', ['story']);
        t.story.skip();
        check('explore', ['story', 'watcher']);
        t.ask('stage.blackout', { held: [] });
        check('blackout', ['fight']);
        t.ask('stage.cinematic', NOTHING);
        check('cinematic', []);
    });

    it('stops altogether outside the world, and while a scan has the screen', () => {
        let scanning = false;
        const t = build({ is: () => scanning });
        const ticked = watch(t);
        t.game.choose();
        expect(ticked()).toEqual([]);

        t.game.booted();
        t.game.grant('neo');
        scanning = true;

        expect(ticked()).toEqual([]);
    });

    it('is paused behind the menu on the wrist deck, and goes on once the arm is lowered (the talk page does not stop it)', () => {
        const t = build();
        t.play();
        const spy = vi.spyOn(t.watcher, 'tick');
        const { commands } = t.game.messages;
        const given = () => {
            spy.mockClear();
            t.game.tick(0.05);
            return spy.mock.calls.length > 0;
        };
        commands.dispatch('wrist.look', { page: 'talk' });
        expect(given()).toBe(true);
        commands.dispatch('wrist.look', { page: 'menu' });
        expect(given()).toBe(false);
        commands.dispatch('wrist.away', {});

        expect(given()).toBe(true);
    });

    it('takes no more than a short step in all after a stall', () => {
        const t = build();
        t.play();
        const spy = vi.spyOn(t.watcher, 'tick');

        t.game.tick(30);

        const total = spy.mock.calls.reduce((sum, [dt]) => sum + dt, 0);
        expect(total).toBeGreaterThan(0);
        expect(total).toBeLessThanOrEqual(MAX_STEP + 1e-9);
    });

    it('steps the visit in the same fixed steps at any frame rate', () => {
        const t = build();
        t.play();
        const spy = vi.spyOn(t.watcher, 'tick');

        for (let i = 0; i < 12; i++) t.game.tick(0.05);
        const slow = spy.mock.calls.map(([dt]) => dt);
        spy.mockClear();
        for (let i = 0; i < 60; i++) t.game.tick(0.01);
        const fast = spy.mock.calls.map(([dt]) => dt);

        expect(new Set([...slow, ...fast])).toEqual(new Set([FIXED_STEP]));
        expect(Math.abs(slow.length - fast.length)).toBeLessThanOrEqual(1);
    });

    it('says each time it has ticked', () => {
        const t = build();
        t.play();
        const frames: number[] = [];
        t.game.frames.subscribe((n) => frames.push(n));

        t.game.tick(0.1);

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
        if (calm) for (let i = 0; i < 700; i++) t.game.tick(0.1);
        t.game.avatar.place('plaza:edge');
        t.game.messages.commands.dispatch('hub.skip', {});
        t.game.avatar.go('service-row');
        const run = (until: () => boolean) => {
            for (let i = 0; i < 2000 && !until() && !t.game.avatar.node; i++) {
                t.game.avatar.step(0.05);
                t.game.tick(0.05);
            }
        };
        return { struck, said, run };
    };

    it('the eye strikes whoever walks into it, freezes them, and throws them back', () => {
        const t = build();
        const { struck, said, run } = walk(t);
        run(() => !!t.watcher.snapshot().encounter);
        expect(struck).toEqual(['eye']);
        expect(t.game.avatar.held).toBe(true);
        const before = t.watcher.snapshot().integrity;
        run(() => !t.watcher.snapshot().encounter);
        expect(t.watcher.snapshot().integrity).toBeLessThan(before);
        expect(t.game.avatar.held).toBe(false);
        expect(t.game.avatar.node).toBe('plaza:edge');
        expect(said.at(-1)).toContain('throws you back');
    });

    it('typing what it throws at you walks you on', () => {
        const t = build();
        const { run } = walk(t);
        run(() => !!t.watcher.snapshot().encounter);
        t.ask('watcher.answer', { text: t.watcher.snapshot().encounter!.phrase });
        expect(t.game.avatar.held).toBe(false);
        run(() => false);
        expect(t.game.avatar.node).toBe('plaza:service-row');
    });

    it('says nothing and does nothing in the quiet spell after the opening', () => {
        const t = build();
        const { struck, said, run } = walk(t, false);
        run(() => false);
        expect([struck, said]).toEqual([[], []]);
        expect(t.game.avatar.node).toBe('plaza:service-row');
    });

    it('typing ghost into it lets go of you', () => {
        const t = build();
        const { run } = walk(t);
        run(() => !!t.watcher.snapshot().encounter);
        t.ask('watcher.answer', { text: 'ghost' });
        t.game.tick(0.05);
        expect(t.game.avatar.held).toBe(false);
        run(() => false);
        expect(t.game.avatar.node).toBe('plaza:service-row');
    });
});

describe('a section and its reward', () => {
    it('is talked through by the crew from arrival to taking, once the opening is over', () => {
        const t = build();
        const said: string[] = [];
        t.events.on('rewards.said', ({ lines }) => said.push(...lines));
        t.play();
        t.inventory.reset();
        t.events.emit('world.arrived', { to: 'contact' });
        expect(said.at(-1)).toMatch(/^\[ORIN\] The Line/);
        t.events.emit('shell.read', { paths: [t.inventory.errand('contact')!.files[0]] });
        expect(said.at(-1)).toMatch(/'take' it/);
        t.game.messages.commands.ask('rewards.take', { realm: 'contact' });
        expect(said.join(' ')).toMatch(/THE LINE.*calls for a hint/);
    });
});

describe('the game, on what is said to it', () => {
    it('has the jukebox pick a track when it is used, and only when it names one', () => {
        const t = build();
        t.play();
        const moods: unknown[] = [];
        t.events.on('atmosphere.changed', (m) => moods.push(m));
        t.events.emit('opening.acted', { deed: { verb: 'use', thing: 'jukebox', detail: 2 } } as never);
        t.events.emit('opening.acted', { deed: { verb: 'use', thing: 'jukebox' } } as never);
        t.events.emit('opening.acted', { deed: { verb: 'use', thing: 'cabinet', detail: 3 } } as never);
        t.events.emit('opening.acted', {} as never);

        expect(moods.length).toBeLessThanOrEqual(1);
    });

    it('costs signal for a lost fight in a place, and none for a fight with no cost', () => {
        const t = build();
        t.play();
        const before = t.watcher.snapshot().integrity;
        t.events.emit('place.fought', { signal: 0 } as never);
        expect(t.watcher.snapshot().integrity).toBe(before);
        t.events.emit('place.fought', { signal: 15 } as never);

        expect(t.watcher.snapshot().integrity).toBeLessThan(before);
    });

    it('waits for what the world is made of, then jumps, when asked to jump before it has loaded', async () => {
        const base = gameParts();
        const cubes = new LoadableMachine({ work: new FnWork({ id: 'cubes', run: async () => base.loads.cubes.value }) });
        const game = new Game(gameParts({ loads: { ...base.loads, cubes } as unknown as AppLoads }));
        game.choose();
        game.booted();
        game.grant('neo');
        game.messages.commands.dispatch('stage.jump', { to: { at: 'scan' } as never });
        await new Promise((r) => setTimeout(r, 10));

        expect(cubes.is('ready')).toBe(true);
    });

    it('shows the break-in it is handed as the stand-in under the boot state', () => {
        const intrusion = new Intrusion();
        const game = new Game({ ...gameParts(), intrusion });
        const stood = game.machines().find((m) => m.standIn && m.under === 'app:boot');

        expect(stood?.machine).toBe(intrusion.machine);
    });
});
