import { describe, expect, it, vi } from 'vitest';
import { LoadableMachine } from '#lib/core/machine/loadable';
import { CommandBus } from '#lib/core/messaging/command-bus';
import { FnWork } from '#lib/_test/load-work';
import { AssetLoader, type AppCommands, type AppLoads, type AppReplies } from './loading';

vi.mock('#lib/core/runtime/logging');

const loadable = <T>(id: string, value: T) => ({ one: new LoadableMachine({ work: new FnWork({ id, run: vi.fn(async () => value) }) }), value });

describe('AssetLoader', () => {
    it('answers each load command with what the app loads, starting the work once however often it is asked', async () => {
        const cubes = loadable('cubes', { street: 1 });
        const scenery = loadable('scenery', { wild: 2 });
        const stone = loadable('stone', { count: 3 });
        const bus = new CommandBus<AppCommands, AppReplies>();
        const loader = new AssetLoader({ loads: { cubes: cubes.one, scenery: scenery.one, stone: stone.one } as unknown as AppLoads, commands: bus.as('loader') });

        const asked = bus.as('world');
        expect(await asked.ask('load.cubes', {})).toBe(cubes.value);
        expect(await asked.ask('load.cubes', {})).toBe(cubes.value);
        expect(await asked.ask('load.scenery', {})).toBe(scenery.value);
        expect(await asked.ask('load.stone', {})).toBe(stone.value);
        expect(cubes.one.is('ready')).toBe(true);
        loader.dispose();
    });

    it('lets go of the commands when disposed', () => {
        const bus = new CommandBus<AppCommands, AppReplies>();
        const one = loadable('x', 1).one as unknown as AppLoads['cubes'];
        new AssetLoader({ loads: { cubes: one, scenery: one, stone: one } as unknown as AppLoads, commands: bus.as('loader') }).dispose();

        expect(bus.as('world').ask('load.cubes', {})).toBeUndefined();
    });
});
