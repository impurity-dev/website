import { inventoryRepository } from '#lib/_test/repositories';
import { describe, expect, it } from 'vitest';
import { CommandBus } from '#lib/core/messaging/command-bus';
import { EventBus } from '#lib/core/messaging/bus';
import { lookup, realmOf } from '#lib/content/fs';
import type { WorldEvents } from '#lib/engine/messages';
import type { ShellEvents } from '#lib/kit/shell';
import { Inventory } from './inventory';
import { READY, taken } from './dialogue';
import { errandFor, progressOf } from './errands';
import type { RewardCommands, RewardEvents, RewardReplies } from './messages';
import { REWARDS } from './rewards';
import { serveRewards } from './serve';

const errands = () => REWARDS.map((reward) => errandFor(reward.realm)!);

describe('the errand of each section', () => {
    it('asks only for files that are there, inside that section, and no more than there are', () => {
        for (const [i, errand] of errands().entries()) {
            const realm = REWARDS[i].realm;
            expect(errand.reward).toBe(REWARDS[i].id);
            expect(errand.need, realm).toBeGreaterThan(0);
            expect(errand.need).toBeLessThanOrEqual(errand.files.length);
            for (const path of errand.files) {
                expect(lookup(path)?.kind, path).toBe('file');
                expect(realmOf(path)).toBe(realm);
            }
        }
    });

    it('is something to do: the lens and the map take two different records', () => {
        expect(errandFor('experience')!.need).toBe(2);
        expect(errandFor('projects')!.need).toBe(2);
        expect(errandFor('about')!.need).toBe(2);
        expect(errandFor('experience')!.files.every((p) => p.endsWith('/highlights.log'))).toBe(true);
    });

    it('wants the skills that are about distributed systems, not just any', () => {
        const kit = errandFor('skills')!;
        expect(kit.need).toBe(kit.files.length);
        expect(kit.files.some((p) => /distributed/.test(p))).toBe(true);
    });

    it('counts each file once, and only the ones it asked for', () => {
        const errand = errandFor('experience')!;
        const [first] = errand.files;
        expect(progressOf(errand, new Set([first, '/home/tyler/about/profile.txt']))).toMatchObject({
            done: 1,
            ready: false
        });
        expect(progressOf(errand, new Set(errand.files))).toMatchObject({ done: 2, ready: true });
    });

    it('is nowhere but in the sections', () => {
        expect(errandFor('hub')).toBeUndefined();
    });
});

describe('taking a reward', () => {
    it('waits for the errand, and says what is left', () => {
        const inventory = new Inventory({ repository: inventoryRepository() });
        inventory.reset();
        const [first, second] = errandFor('experience')!.files;
        expect(inventory.take('experience').todo).toMatch(/highlights of two jobs \(0 of 2\)/);
        inventory.note([first]);
        inventory.note([first]);
        expect(inventory.take('experience').todo).toMatch(/1 of 2/);
        expect(inventory.held()).toEqual([]);
        inventory.note([second]);
        expect(inventory.take('experience').reward?.id).toBe('lens');
        expect(inventory.take('experience')).toEqual({});
        expect(inventory.errand('experience')).toBeUndefined();
    });

    it('can always be skipped to, once', () => {
        const inventory = new Inventory({ repository: inventoryRepository() });
        inventory.reset();
        expect(inventory.skip('experience')?.id).toBe('lens');
        expect(inventory.skip('experience')).toBeUndefined();
        expect(inventory.skip('hub')).toBeUndefined();
    });

    it('forgets what was read with a new visit', () => {
        const inventory = new Inventory({ repository: inventoryRepository() });
        inventory.note(errandFor('experience')!.files);
        inventory.reset();
        expect(inventory.errand('experience')).toMatchObject({ done: 0 });
    });
});

describe('the crew and the rewards', () => {
    const setup = (busy = () => false) => {
        const commands = new CommandBus<RewardCommands, RewardReplies>();
        const events = new EventBus<WorldEvents & ShellEvents & RewardEvents>();
        const inventory = new Inventory({ repository: inventoryRepository() });
        inventory.reset();
        const said: string[] = [];
        events.on('rewards.said', ({ lines }) => said.push(...lines));
        serveRewards(commands, events.as('test'), inventory, busy);
        return { commands, events, inventory, said };
    };

    it('asks on arrival, counts the reading, and says when it is enough', () => {
        const { events, said } = setup();
        const [first, second] = errandFor('experience')!.files;
        events.emit('world.arrived', { to: 'experience' });
        expect(said).toEqual([`[ORIN] ${errandFor('experience')!.ask}`]);
        events.emit('shell.read', { paths: ['/home/tyler/experience/README.txt'] });
        expect(said).toHaveLength(1);
        events.emit('shell.read', { paths: [first] });
        expect(said.at(-1)).toBe('[ORIN] 1 of 2.');
        events.emit('shell.read', { paths: [second] });
        expect(said.at(-1)).toBe(READY);
    });

    it('says nothing of it while the opening has the floor, or once it is held', () => {
        let busy = true;
        const { events, inventory, said } = setup(() => busy);
        events.emit('world.arrived', { to: 'experience' });
        busy = false;
        inventory.skip('experience');
        events.emit('world.arrived', { to: 'experience' });
        expect(said).toEqual([]);
    });

    it('says what each is for as it is taken, and the fight at the first and the last', () => {
        const { commands, said } = setup();
        const all = REWARDS.map((r) => r.realm);
        commands.ask('rewards.skip', { realm: all[0] });
        expect(said.join(' ')).toMatch(/In the blackout it marks what must stay up/);
        expect(said.join(' ')).toMatch(/what you fight with/);
        said.length = 0;
        for (const realm of all.slice(1)) commands.ask('rewards.skip', { realm });
        expect(said.join(' ')).not.toMatch(/what you fight with/);
        expect(said.at(-1)).toMatch(/'blackout' when you are ready/);
        expect(taken(REWARDS[1], 2).at(-1)).toMatch(/2 of 5/);
    });

    it('tells of each reward taken, once', () => {
        const { commands, events } = setup();
        const got: string[] = [];
        events.on('rewards.taken', ({ id }) => got.push(id));
        commands.ask('rewards.skip', { realm: 'experience' });
        commands.ask('rewards.skip', { realm: 'experience' });
        commands.ask('rewards.take', { realm: 'projects' });
        expect(got).toEqual(['lens']);
    });

    it('does not announce a reward it did not give', () => {
        const { commands, said } = setup();
        expect(commands.ask('rewards.take', { realm: 'experience' })?.todo).toBeDefined();
        expect(said).toEqual([]);
    });
});
