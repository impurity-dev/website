import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Terminal } from '#lib/kit/shell/session';
import type { CommandChannel } from '#lib/core/messaging/channels';
import type { CommandBus } from '#lib/core/messaging/command-bus';
import type { Inventory } from '#lib/kit/rewards';
import type { Blackout } from '#lib/visit/blackout';
import { REWARDS } from '#lib/kit/rewards';
import { createGameCommands } from './game-commands';
import type { Commands, Replies } from '#lib/app/stage/messages';

afterEach(() => vi.useRealTimers());

/** An answer that says yes to everything a command of the city might ask of it. */
const YES = { ok: true, said: 'said', moved: true, looked: true, lines: ['line'], id: 'req1', done: true, section: 'about', to: 'x', reward: REWARDS[1], started: true };

const make = (answer: (name: string) => object | undefined, extras: { location?: string; open?: boolean; missing?: number; dispatch?: boolean } = {}) => {
    const terminal: Terminal = { print: vi.fn(), error: vi.fn(), input: vi.fn(), clear: vi.fn() };
    const asked: string[] = [];
    const commands = {
        ask: vi.fn((name: string) => (asked.push(name), answer(name))),
        dispatch: vi.fn(() => extras.dispatch ?? true)
    } as unknown as CommandBus<Commands, Replies>;
    const inventory = { has: vi.fn((id: string) => id === 'lens'), held: vi.fn(() => ['lens']) } as unknown as Inventory;
    const blackout = { open: extras.open ?? true, missing: Array.from({ length: extras.missing ?? 0 }) } as unknown as Blackout;
    const table = createGameCommands(terminal, {
        inventory,
        blackout,
        commands: commands as unknown as CommandChannel<Commands, Replies>,
        location: extras.location ?? 'experience'
    });
    const printed = () => vi.mocked(terminal.print).mock.calls.map(([l]) => l);
    const errors = () => vi.mocked(terminal.error).mock.calls.map(([l]) => l);
    return { table, terminal, commands, asked, printed, errors };
};

describe('game commands, the arguments they refuse', () => {
    it('refuses what each cannot take, saying how it is used', () => {
        const { table } = make(() => YES);
        const bad: Record<string, string[]> = {
            walk: ['a', 'b'],
            climb: ['x'],
            listen: ['a', 'b'],
            take: ['x'],
            inventory: ['x'],
            use: ['a', 'b', 'c'],
            play: ['a', 'b'],
            inv: ['x'],
            go: [],
            look: [],
            fail: [],
            mount: ['a', 'b', 'c'],
            umount: ['a', 'b'],
            lsblk: ['x'],
            chmod: ['a', 'b', 'c'],
            ssh: [],
            replay: [],
            systemctl: ['status'],
            journalctl: ['x'],
            ss: ['a', 'b'],
            curl: ['a', 'b'],
            df: ['x'],
            hint: ['x'],
            skip: ['neither'],
            stop: ['x'],
            step: ['sideways'],
            lookat: ['x'],
            lookaway: ['x'],
            turn: ['up'],
            hide: ['x'],
            run: ['a', 'b'],
            enter: ['x'],
            cordon: [],
            uncordon: [],
            rebalance: ['1'],
            slots: ['x'],
            top: ['x'],
            logs: ['a', 'b'],
            trace: ['x'],
            jobs: ['x'],
            repair: ['x'],
            map: ['open'],
            blackout: ['enter']
        };
        for (const [name, args] of Object.entries(bad)) expect(table[name].parse(args).ok, `${name} ${args.join(' ')}`).toBe(false);
    });

    it('takes what each is built to take', () => {
        const { table } = make(() => YES);
        const good: Record<string, string[]> = {
            walk: ['hub'],
            listen: ['skills'],
            use: ['a'],
            go: ['edge'],
            ssh: ['tower'],
            replay: ['log', '--from', '1'],
            systemctl: ['status', 'lift'],
            journalctl: ['-u', 'lift'],
            ss: ['-tlnp'],
            curl: ['host:80'],
            skip: ['puzzle'],
            step: ['forward'],
            lookat: ['menu'],
            turn: ['around'],
            rebalance: ['3', '1'],
            logs: ['m'],
            map: ['exit'],
            blackout: ['exit']
        };
        for (const [name, args] of Object.entries(good)) expect(table[name].parse(args).ok, name).toBe(true);
        for (const name of ['rebalance', 'map', 'blackout', 'logs', 'lookat']) expect(table[name].parse([]).ok, name).toBe(true);
    });
});

describe('game commands, when the city answers', () => {
    it('says what it said, for every command that asks', () => {
        const { table, printed, errors } = make(() => YES);
        const runs: [string, string[]][] = [
            ['walk', []],
            ['run', ['edge']],
            ['climb', []],
            ['listen', ['skills']],
            ['go', ['edge']],
            ['look', ['edge']],
            ['fail', ['bridge']],
            ['stop', []],
            ['hide', []],
            ['cordon', ['gateway-a']],
            ['uncordon', ['gateway-a']],
            ['rebalance', []],
            ['rebalance', ['1', '2']],
            ['slots', []],
            ['top', []],
            ['logs', ['x']],
            ['jobs', []],
            ['hint', []],
            ['skip', ['puzzle']]
        ];
        for (const [name, args] of runs) table[name].run(args);

        expect(printed().length).toBeGreaterThan(10);
        expect(errors()).toEqual([]);
    });

    it('enters a place by typing the move to it, and says so', () => {
        const { table, printed, commands } = make(() => YES);
        table.enter.run([]);

        expect(printed()).toContain('said');
        expect(commands.dispatch).toHaveBeenCalledWith('shell.run', { command: expect.stringContaining('cd ') });
    });

    it('shows what is collected, a tick for what is held and the place of the rest', () => {
        const { table, printed } = make(() => YES);
        table.inventory.run([]);
        table.inv.run([]);

        expect(printed().some((l) => l.startsWith('✓'))).toBe(true);
        expect(printed().some((l) => l.includes(' in /'))).toBe(true);
    });

    it('recovers a reward with its lines, for take and for skip reward', () => {
        const { table, printed } = make(() => ({ reward: YES.reward }));
        table.take.run([]);
        table.skip.run(['reward']);

        expect(printed().filter((l) => l.startsWith('recovered THE LENS'))).toHaveLength(2);
    });

    it('says what is still to do before a reward may be taken, or that it is held already or none is here', () => {
        const todo = make(() => ({ todo: 'read two files' }));
        todo.table.take.run([]);
        expect(todo.errors()[0]).toContain('not yet');
        const have = make(() => ({}));
        have.table.take.run([]);
        expect(have.errors()[0]).toContain('already have');
        const nowhere = make(() => ({}), { location: 'hub' });
        nowhere.table.take.run([]);
        expect(nowhere.errors()[0]).toContain('nothing to take');
        have.table.skip.run(['reward']);

        expect(have.errors().at(-1)).toContain('nothing to skip');
    });

    it('says when it is refused in the world, or not now', () => {
        const refuse = make(() => ({ ok: false, said: 'no way', moved: false, looked: false }));
        for (const [name, args] of [
            ['walk', []],
            ['climb', []],
            ['go', ['x']],
            ['look', ['x']],
            ['fail', ['x']],
            ['cordon', ['m']],
            ['rebalance', []],
            ['enter', []],
            ['listen', []]
        ] as const)
            refuse.table[name].run([...args]);
        expect(refuse.errors().length).toBeGreaterThanOrEqual(8);
        const nobody = make(() => undefined);
        for (const [name, args] of [
            ['walk', []],
            ['climb', []],
            ['go', ['x']],
            ['look', ['x']],
            ['fail', ['x']],
            ['cordon', ['m']],
            ['rebalance', []],
            ['enter', []],
            ['mount', ['/a']],
            ['hint', []],
            ['stop', []]
        ] as const)
            nobody.table[name].run([...args]);

        expect(nobody.errors().filter((l) => l.includes('not now')).length).toBeGreaterThanOrEqual(8);
        expect(nobody.printed()).toContain('hint: not now');
    });

    it('prints a hub command’s lines, its error and what was said', () => {
        const { table, printed, errors } = make(() => ({ lines: ['a'], error: 'oops', said: ['b'] }));
        table.df.run([]);

        expect(printed()).toEqual(['a', 'b']);
        expect(errors()).toEqual(['oops']);
    });
});

describe('game commands, the world’s gestures and the fight', () => {
    it('steps only inside a place, and turns, looks at the wrist, and hides', () => {
        const hub = make(() => YES, { location: 'hub' });
        hub.table.step.run(['left']);
        expect(hub.errors()[0]).toContain('by name');
        const inside = make(() => YES);
        inside.table.step.run(['left']);
        inside.table.turn.run(['around']);
        inside.table.turn.run(['left']);
        inside.table.lookat.run(['menu']);
        inside.table.lookaway.run([]);
        inside.table.hide.run([]);

        expect(inside.printed()).toEqual(expect.arrayContaining(['you step left.', 'you turn around.', 'you turn left.', 'you look away.']));
        expect(inside.commands.dispatch).toHaveBeenCalledWith('world.gesture', { name: 'crouch' });
    });

    it('repairs, and opens or closes the map', () => {
        const open = make(() => YES);
        open.table.repair.run([]);
        open.table.map.run([]);
        open.table.map.run(['exit']);
        expect(open.printed()).toEqual(expect.arrayContaining(['everything is repaired.', "the map is open. 'map exit' closes it."]));
        const shut = make(() => YES, { dispatch: false });
        shut.table.map.run([]);

        expect(shut.printed()).toContain('the map is already open.');
    });

    it('enters the blackout, saying how well equipped, and leaves it', () => {
        const equipped = make(() => YES);
        equipped.table.blackout.run([]);
        expect(equipped.printed()[0]).toContain('fully equipped');
        expect(equipped.printed().at(-1)).toContain('your place is kept');
        const short = make(() => YES, { missing: 2, location: 'hub' });
        short.table.blackout.run([]);
        expect(short.printed()[0]).toContain('without 2 of');
        short.table.blackout.run(['exit']);
        expect(short.commands.dispatch).toHaveBeenCalledWith('stage.leave', {});
        const refused = make(() => YES, { dispatch: false });
        refused.table.blackout.run([]);

        expect(refused.errors()).toEqual(['blackout: not now']);
    });

    it('follows a request to the end, polling as it goes', () => {
        vi.useFakeTimers();
        let polls = 0;
        const { table, printed } = make((name) => {
            if (name !== 'city.trace') return undefined;
            return polls++ === 0 ? { id: 'r1', lines: [] } : { id: 'r1', lines: ['hop 1', 'hop 2'], done: polls > 2 };
        });
        table.trace.run([]);
        vi.advanceTimersByTime(250 * 3);

        expect(printed()[0]).toContain('following request r1');
        expect(printed()).toEqual(expect.arrayContaining(['hop 1', 'done: 2 hops.']));
    });

    it('says the edge is down when there is no request to follow, and gives up on one that never returns', () => {
        const down = make((name) => (name === 'city.trace' ? { lines: ['trace: the edge is down'], done: true } : undefined));
        down.table.trace.run([]);
        expect(down.errors()).toEqual(['trace: the edge is down']);
        vi.useFakeTimers();
        const slow = make((name) => (name === 'city.trace' ? { id: 'r', lines: [], done: false } : undefined));
        slow.table.trace.run([]);
        vi.advanceTimersByTime(250 * 45);

        expect(slow.printed().at(-1)).toContain('has not come back');
    });
});

describe('game commands, the cases left over', () => {
    it('parses one argument for the commands that take exactly one', () => {
        const { table } = make(() => YES);
        for (const name of ['look', 'fail', 'cordon', 'uncordon', 'go']) {
            expect(table[name].parse(['x']).ok, name).toBe(true);
            expect(table[name].parse(['x', 'y']).ok, name).toBe(false);
        }
    });

    it('says not now, or prints nothing, when the city does not answer a report, a skip or a hide', () => {
        const nobody = make(() => undefined);
        for (const name of ['slots', 'top', 'jobs']) nobody.table[name].run([]);
        nobody.table.logs.run(['m']);
        nobody.table.skip.run(['puzzle']);
        nobody.table.hide.run([]);
        nobody.table.stop.run([]);

        expect(nobody.printed()).toEqual(expect.arrayContaining(['skip: not now', 'hide: not now', 'stop: not now']));
        expect(nobody.errors()).toEqual([]);
    });

    it('lets the blackout be left only when it is open, saying it either way', () => {
        const shut = make(() => YES, { open: false });
        shut.table.blackout.run(['exit']);

        expect(shut.commands.dispatch).not.toHaveBeenCalledWith('stage.leave', {});
        expect(shut.printed()).toContain('you step back from the fight.');
    });

    it('ignores a poll that gets no answer', () => {
        vi.useFakeTimers();
        let asks = 0;
        const { table, printed } = make((name) => (name === 'city.trace' && asks++ === 0 ? { id: 'r', lines: [] } : undefined));
        table.trace.run([]);
        vi.advanceTimersByTime(1000);

        expect(printed()).toEqual(['following request r ...']);
    });

    it('runs every word of the hub, saying what the machine answered', () => {
        const { table, printed, commands } = make(() => ({ lines: ['out'], said: [] }));
        const hubWords = ['mount', 'umount', 'lsblk', 'chmod', 'ssh', 'replay', 'systemctl', 'journalctl', 'ss', 'curl', 'df'];
        const args: Record<string, string[]> = {
            mount: ['/dev/x', '/mnt/y'],
            umount: ['/mnt/y'],
            chmod: ['600', 'f'],
            ssh: ['tower'],
            replay: ['log'],
            systemctl: ['status', 'u'],
            journalctl: ['-u', 'u'],
            curl: ['h:1']
        };
        for (const name of hubWords) {
            expect(table[name].parse(args[name] ?? []).ok, name).toBe(true);
            table[name].run(args[name] ?? []);
        }

        expect(printed().filter((l) => l === 'out')).toHaveLength(hubWords.length);
        expect(vi.mocked(commands.ask)).toHaveBeenCalledWith('hub.exec', expect.objectContaining({ name: 'curl' }));
    });
});
