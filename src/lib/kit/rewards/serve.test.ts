import { describe, expect, it } from 'vitest';
import { CommandBus } from '#lib/core/messaging/command-bus';
import { EventBus } from '#lib/core/messaging/bus';
import { MemoryStore } from '#lib/core/data/storage';
import type { ShellEvents } from '#lib/kit/shell';
import type { WorldEvents } from '#lib/engine/messages';
import { errandFor } from './errands';
import { Inventory } from './inventory';
import { InventoryRepository } from './inventory-repository';
import type { RewardCommands, RewardEvents, RewardReplies } from './messages';
import { serveRewards } from './serve';

const setup = (busy = () => false) => {
    const commands = new CommandBus<RewardCommands, RewardReplies>();
    const events = new EventBus<WorldEvents & ShellEvents & RewardEvents>();
    const inventory = new Inventory({ repository: new InventoryRepository({ storage: new MemoryStore() }) });
    const said: string[][] = [];
    const taken: string[] = [];
    events.on('rewards.said', ({ lines }) => said.push(lines));
    events.on('rewards.taken', ({ id }) => taken.push(id));
    const stop = serveRewards(commands, events.as('test'), inventory, busy);
    return { commands, events, inventory, said, taken, stop };
};

describe('serveRewards', () => {
    it('has the crew ask for the errand on arriving, unless they are busy', () => {
        const calm = setup();
        calm.events.emit('world.arrived', { to: 'experience' });
        const busy = setup(() => true);
        busy.events.emit('world.arrived', { to: 'experience' });

        expect(calm.said).toHaveLength(1);
        expect(busy.said).toHaveLength(0);
    });

    it('says nothing on arriving where there is no errand', () => {
        const { events, said } = setup();
        events.emit('world.arrived', { to: 'nowhere' });

        expect(said).toEqual([]);
    });

    it('counts files read toward the errand, and says when it is ready', () => {
        const { events, said } = setup();
        events.emit('world.arrived', { to: 'experience' });
        said.length = 0;
        events.emit('shell.read', { paths: errandFor('experience')!.files });

        expect(said).toHaveLength(1);
        expect(said[0].join(' ')).toContain('take');
    });

    it('hands the reward over on take once the errand is done, and says so', () => {
        const { commands, events, taken, said } = setup();
        events.emit('world.arrived', { to: 'experience' });
        events.emit('shell.read', { paths: errandFor('experience')!.files });
        said.length = 0;

        expect(commands.ask('rewards.take', { realm: 'experience' })?.reward?.id).toBe('lens');
        expect(taken).toEqual(['lens']);
        expect(said[0][0]).toContain('THE LENS');
    });

    it('asks what is still to do when take comes too soon', () => {
        const { commands, taken } = setup();

        expect(commands.ask('rewards.take', { realm: 'experience' })?.todo).toBeDefined();
        expect(taken).toEqual([]);
    });

    it('hands it over on skip, and stops answering once let go', () => {
        const { commands, taken, stop } = setup();
        commands.ask('rewards.skip', { realm: 'projects' });
        stop();

        expect(taken).toEqual(['map']);
        expect(commands.dispatch('rewards.skip', { realm: 'skills' })).toBe(false);
    });
});
