import { beforeEach, describe, expect, it, vi } from 'vitest';
import { disposeEngine, disposeScene, onBeforeRender, registerScene, resizeEngine, startEngine, stopEngine, type EngineContext } from '@babylonjs/lite';
import { createFakeScene } from '#lib/_test/lite-mock';
import { EventBus } from '#lib/core/messaging/bus';
import { CommandBus } from '#lib/core/messaging/command-bus';
import type { Commands, Events, Messaging, Replies } from '../messages';
import type { WorldHost } from './host';
import { WorldRunner } from './runner';
import { arcadeThingAt } from './arcade-ground';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));
vi.mock('#lib/core/logging');

const createController = (log: string[] = []) =>
    ({
        onEnter: vi.fn(async () => {
            log.push('onEnter');
        }),
        onRegistered: vi.fn(() => {
            log.push('onRegistered');
        }),
        onUpdate: vi.fn(),
        onExit: vi.fn(async () => {
            log.push('onExit');
        }),
        goTo: vi.fn(),
        setMood: vi.fn()
    }) as unknown as WorldHost & Record<string, ReturnType<typeof vi.fn>>;

describe('WorldRunner', () => {
    let log: string[];
    let scene: ReturnType<typeof createFakeScene>;
    let engine: EngineContext;
    let messages: Messaging;
    let controller: ReturnType<typeof createController>;
    let runner: WorldRunner;

    beforeEach(() => {
        log = [];
        scene = createFakeScene();
        engine = scene.surface.engine;
        messages = {
            events: new EventBus<Events>(),
            commands: new CommandBus<Commands, Replies>()
        };
        controller = createController(log);
        runner = new WorldRunner({ scene, engine, messages, host: controller });
        vi.mocked(registerScene).mockImplementation(async () => {
            log.push('registerScene');
        });
        vi.mocked(startEngine).mockImplementation(async () => {
            log.push('startEngine');
        });
    });

    it('builds the scene, registers it, then starts the engine', async () => {
        await runner.run();

        expect(log).toEqual(['onEnter', 'registerScene', 'onRegistered', 'startEngine']);
        expect(registerScene).toHaveBeenCalledWith(scene);
        expect(startEngine).toHaveBeenCalledWith(engine);
    });

    it('drives controller updates in seconds from the render loop', async () => {
        await runner.run();
        const [registeredScene, tick] = vi.mocked(onBeforeRender).mock.calls[0];

        tick(16);

        expect(registeredScene).toBe(scene);
        expect(controller.onUpdate).toHaveBeenCalledWith(0.016);
    });

    it('carries out travel commands until disposed', async () => {
        const travel = (from: string, to: string) => messages.commands.dispatch('world.travel', { from, to });
        travel('home', 'projects');
        await runner.dispose();
        expect(travel('projects', 'home')).toBe(false);

        expect(controller.goTo).toHaveBeenCalledOnce();
        expect(controller.goTo).toHaveBeenCalledWith({ from: 'home', to: 'projects' });
    });

    it('resizes the engine', () => {
        runner.resize();
        expect(resizeEngine).toHaveBeenCalledWith(engine);
    });

    it('stops the loop, exits the controller and releases GPU resources on dispose', async () => {
        vi.mocked(stopEngine).mockImplementation(() => void log.push('stopEngine'));
        vi.mocked(disposeScene).mockImplementation(() => void log.push('disposeScene'));
        vi.mocked(disposeEngine).mockImplementation(() => void log.push('disposeEngine'));

        await runner.dispose();

        expect(log).toEqual(['stopEngine', 'onExit', 'disposeScene', 'disposeEngine']);
    });

    it('only disposes once', async () => {
        await runner.dispose();
        await runner.dispose();

        expect(disposeEngine).toHaveBeenCalledOnce();
    });

    it('does not start the engine when disposed while registering', async () => {
        vi.mocked(registerScene).mockImplementation(async () => {
            await runner.dispose();
        });

        await runner.run();

        expect(startEngine).not.toHaveBeenCalled();
        expect(controller.onRegistered).not.toHaveBeenCalled();
    });

    it('ignores render-loop ticks after dispose', async () => {
        await runner.run();
        const [, tick] = vi.mocked(onBeforeRender).mock.calls[0];
        await runner.dispose();

        tick(16);

        expect(controller.onUpdate).not.toHaveBeenCalled();
    });
});

describe('the head and what happens', () => {
    it('moves for what was typed and for what befalls the visitor', () => {
        const messages: Messaging = {
            events: new EventBus<Events>(),
            commands: new CommandBus<Commands, Replies>()
        };
        const controller = {
            ...createController(),
            gesture: vi.fn(),
            husks: vi.fn(),
            glance: vi.fn(),
            armAct: vi.fn(),
            ping: vi.fn()
        };
        const scene = createFakeScene();
        new WorldRunner({
            engine: scene.surface.engine,
            scene,
            messages,
            host: controller as never
        });
        const { events, commands } = messages;
        const made = () => controller.gesture.mock.calls.at(-1)?.[0];

        commands.dispatch('world.gesture', { name: 'crouch' });
        expect(made()).toBe('crouch');
        events.emit('shell.pinged', { paths: [] });
        expect(made()).toBe('sweep');
        events.emit('rewards.taken', { id: 'lens' });
        expect(made()).toBe('take');
        events.emit('hub.worked', {});
        expect(made()).toBe('work');
        // the arms do it too: a reach for what is taken, the deck worked for a machine
        expect(controller.armAct.mock.calls.map((c) => c[0])).toEqual(['reach', 'work']);
        events.emit('hub.solved', { toward: 'edge' });
        expect(made()).toBe('solved');
        expect(controller.glance).toHaveBeenCalledWith('edge');
        for (const [what, name] of [
            ['evaded', 'dodge'],
            ['escaped', 'dodge'],
            ['seen', 'jolt'],
            ['scare', 'jolt']
        ] as const) {
            events.emit('watcher.acted', { what });
            expect(made(), what).toBe(name);
        }
        const count = controller.gesture.mock.calls.length;
        events.emit('watcher.acted', { what: 'searching' });
        expect(controller.gesture.mock.calls).toHaveLength(count);
    });
});

describe('the world and the mood of the visit', () => {
    it('is built in the mood of the visit, and follows it on the bus', () => {
        const controller = createController();
        const { events, commands } = {
            events: new EventBus<Events>(),
            commands: new CommandBus<Commands, Replies>()
        };
        new WorldRunner({
            scene: createFakeScene(),
            engine: {} as never,
            messages: { events, commands },
            host: controller,
            atmosphere: 'diving'
        });
        expect(controller.setMood).toHaveBeenLastCalledWith('calm');
        events.emit('atmosphere.changed', { from: 'uneasy', to: 'turning' });
        expect(controller.setMood).toHaveBeenLastCalledWith('turning');
        events.emit('atmosphere.changed', { from: 'turning', to: 'angry' });
        expect(controller.setMood).toHaveBeenLastCalledWith('angry');
    });
});

describe('the world and the opening', () => {
    const setup = (where?: Replies['opening.where']) => {
        const messages: Messaging = {
            events: new EventBus<Events>(),
            commands: new CommandBus<Commands, Replies>()
        };
        if (where) messages.commands.handle('opening.where', () => where);
        const controller = {
            ...createController(),
            gesture: vi.fn(),
            husks: vi.fn(),
            setStation: vi.fn(),
            direct: vi.fn(),
            glanceWithin: vi.fn(),
            beat: vi.fn()
        };
        const scene = createFakeScene();
        new WorldRunner({
            engine: scene.surface.engine,
            scene,
            messages,
            host: controller as never
        });
        return { ...messages, controller };
    };

    it('stands and looks where the opening says, in the street, the arcade or the safehouse', () => {
        const { events, controller } = setup();
        events.emit('opening.stood', { place: 'hub', station: 'stall' });
        expect(controller.setStation).toHaveBeenLastCalledWith('stall');
        events.emit('opening.regarded', { place: 'hub', thing: 'signs' });
        expect(controller.direct).toHaveBeenLastCalledWith('signs');
        events.emit('opening.stood', { place: 'arcade', station: 'claw' });
        expect(controller.setStation).toHaveBeenLastCalledWith('arcade:claw');
        events.emit('opening.regarded', { place: 'arcade', thing: 'claw' });
        // in the arcade, the head turns to where the thing is
        expect(controller.direct).toHaveBeenLastCalledWith(arcadeThingAt('claw'));
        // in the safehouse, the safehouse turns the head (to the jar)
        events.emit('opening.regarded', { place: 'safehouse', thing: 'jar' });
        expect(controller.glanceWithin).toHaveBeenLastCalledWith('jar', 'safehouse');
        events.emit('opening.acted', { gesture: 'sweep' });
        expect(controller.gesture).toHaveBeenLastCalledWith('sweep');
        // what the opening has done to the places by now
        events.emit('story.beat', { beat: 'leave' });
        expect(controller.beat).toHaveBeenLastCalledWith('leave');
    });

    it('built after the opening began, stands where it has got to', () => {
        const { controller } = setup({
            place: 'arcade',
            station: 'booth',
            regard: 'jukebox',
            beat: 'arcade',
            husks: []
        });
        expect(controller.beat).toHaveBeenCalledWith('arcade');
        expect(controller.setStation).toHaveBeenCalledWith('arcade:booth');
        expect(controller.direct).toHaveBeenCalledWith(arcadeThingAt('jukebox'));
        const street = setup({
            place: 'hub',
            station: 'door',
            regard: undefined,
            beat: 'leave',
            husks: []
        });
        expect(street.controller.beat).toHaveBeenCalledWith('leave');
        expect(street.controller.setStation).toHaveBeenCalledWith('door');
        expect(street.controller.direct).toHaveBeenCalledWith(undefined);
    });
});

describe('the world following what is said over the buses', () => {
    const hostOf = () => {
        const calls = new Proxy({} as Record<string, ReturnType<typeof vi.fn>>, {
            get: (target, key: string) => (target[key] ??= vi.fn())
        });
        return { host: new Proxy(calls, {}) as unknown as WorldHost & Record<string, ReturnType<typeof vi.fn>>, calls };
    };
    const messages = (): Messaging => ({ events: new EventBus<Events>(), commands: new CommandBus<Commands, Replies>() });

    it('does what each command and event asks of the host, with what it carried', () => {
        const { host, calls } = hostOf();
        const bus = messages();
        const scene = createFakeScene();
        new WorldRunner({ scene, engine: scene.surface.engine, messages: bus, host });
        const { events, commands } = bus;
        commands.dispatch('world.reset', { realm: 'about' });
        commands.dispatch('world.warpIn', {});
        commands.dispatch('world.step', { way: 'left' });
        commands.dispatch('world.turn', { way: 'right' } as never);
        events.emit('shell.facing', { what: 'edge', strength: 1 });
        events.emit('opening.offered', { ways: ['awnings'], tones: {} });
        events.emit('opening.paced', { rate: 0.2 });
        events.emit('opening.threatened', { attack: 'wave', seconds: 1 });
        events.emit('opening.husks', { list: [] });
        events.emit('opening.acted', { gesture: 'jolt', deed: { verb: 'dodge', thing: 'x' } } as never);
        events.emit('opening.acted', {} as never);
        events.emit('wrist.changed', { raised: true });
        events.emit('arcade.glimpsed', { tell: 'something' } as never);
        events.emit('story.beat', { beat: 'ride' } as never);
        events.emit('shell.aimed', { to: 'about', strength: 1 } as never);
        events.emit('shell.viewed', { dir: '/x', file: undefined } as never);
        events.emit('shell.pinged', { paths: ['/a'] });
        events.emit('city.signalled', { way: { from: 'harbour', to: 'edge' } } as never);
        events.emit('city.signalled', { way: undefined });
        events.emit('city.viewed', { ward: 'tower', looking: true });
        events.emit('city.viewed', { ward: 'tower', looking: false });

        expect(calls.reset).toHaveBeenCalledWith('about');
        expect(calls.warpIn).toHaveBeenCalled();
        expect(calls.step).toHaveBeenCalledWith('left');
        expect(calls.face).toHaveBeenCalledWith({ what: 'edge', strength: 1 });
        expect(calls.offer).toHaveBeenCalledWith(['awnings'], {});
        expect(calls.paced).toHaveBeenCalledWith(0.2);
        expect(calls.threatened).toHaveBeenCalledWith('wave');
        expect(calls.gesture).toHaveBeenCalledWith('jolt');
        expect(calls.acted).toHaveBeenCalledTimes(1);
        expect(calls.wrist).toHaveBeenCalledWith(true);
        expect(calls.glimpsed).toHaveBeenCalledWith('something');
        expect(calls.beat).toHaveBeenCalledWith('ride');
        expect(calls.setSignal).toHaveBeenNthCalledWith(1, 'harbour', 'edge');
        expect(calls.setSignal).toHaveBeenNthCalledWith(2, undefined, undefined);
        expect(calls.cityView).toHaveBeenNthCalledWith(1, 'tower');
        expect(calls.cityView).toHaveBeenNthCalledWith(2, undefined);
    });
});
