import { gameParts } from '#lib/_test/game-parts';
import { inventoryRepository, watcherRepository } from '#lib/_test/repositories';
import { describe, expect, it, vi } from 'vitest';
import { Game } from './game';
import { Blackout } from '#lib/visit/blackout/blackout-game';
import { Story } from '#lib/visit/story/story';
import { Watcher } from '#lib/kit/watcher/watcher';
import { TerminalSession, type Terminal } from '#lib/kit/shell/session';
import { Inventory } from '#lib/kit/rewards/inventory';
import { createGameCommands } from './game-commands';

const setup = (location = 'hub') => {
    const terminal: Terminal = { print: vi.fn(), error: vi.fn(), input: vi.fn(), clear: vi.fn() };
    const parts = {
        story: new Story(),
        watcher: new Watcher({ repository: watcherRepository() }),
        inventory: new Inventory({ repository: inventoryRepository() }),
        blackout: new Blackout()
    };
    // into the world, with the opening behind us: where the shell is used
    const game = new Game(gameParts(parts));
    game.choose();
    game.booted();
    game.grant('neo');
    game.messages.events.emit('world.ready', {});
    parts.story.skip();
    const host = {
        ...parts,
        commands: game.messages.commands.as('test'),
        get location() {
            return location;
        }
    };
    host.inventory.reset();
    const shell = new TerminalSession({ terminal, commands: createGameCommands(terminal, host) });
    const printed = () => vi.mocked(terminal.print).mock.calls.map(([line]) => line);
    return { terminal, host, shell, printed, game };
};

describe('the game from the shell', () => {
    it('finds a section by its signal, and climbs only at the tower', () => {
        const { shell, printed, terminal } = setup();
        shell.exec('listen skills');
        expect(printed().at(-1)).toMatch(/signal pulses from the east/);
        shell.exec('listen');
        expect(printed().at(-1)).toMatch(/all round you/);
        shell.exec('listen nothing');
        expect(terminal.error).toHaveBeenCalledWith("listen: no section called 'nothing'");
        shell.exec('climb');
        expect(vi.mocked(terminal.error).mock.calls.at(-1)![0]).toMatch(/nothing to climb/);
        shell.exec('walk');
        expect(printed().at(-1)).toBe('you walk.');
        shell.exec('walk one two');
        expect(terminal.error).toHaveBeenCalledWith('usage: walk [place]');
    });

    it('hands the reward over without the errand when asked to skip it', () => {
        const { shell, host, printed, terminal } = setup('projects');
        shell.exec('skip reward');
        expect(host.inventory.held()).toEqual(['map']);
        expect(printed().some((line) => line.startsWith('recovered THE MAP'))).toBe(true);
        shell.exec('skip reward');
        expect(terminal.error).toHaveBeenCalledWith('skip: there is nothing to skip here.');
        shell.exec('skip');
        expect(terminal.error).toHaveBeenCalledWith('usage: skip puzzle|reward');
    });

    it('steps inside a place, and turns anywhere', () => {
        const inside = setup('experience');
        const moves: unknown[] = [];
        inside.host.commands.handle('world.step', (m) => void moves.push(m));
        inside.host.commands.handle('world.turn', (m) => void moves.push(m));
        inside.shell.exec('step left');
        inside.shell.exec('turn around');
        expect(moves).toEqual([{ way: 'left' }, { way: 'around' }]);
        inside.shell.exec('step sideways');
        expect(inside.terminal.error).toHaveBeenCalledWith('usage: step forward|back|left|right');
        const out = setup();
        out.shell.exec('step left');
        expect(vi.mocked(out.terminal.error).mock.calls.at(-1)![0]).toMatch(/by name/);
    });

    it('hides by keeping still, and ducking', () => {
        const { shell, printed, host, game } = setup();
        const moves: unknown[] = [];
        host.commands.handle('world.gesture', (m) => void moves.push(m));
        game.avatar.place('plaza:harbour');
        shell.exec('skip puzzle');
        shell.exec('go edge');
        shell.exec('hide');
        expect(printed().at(-1)).toMatch(/you stop/);
        expect(game.avatar.state).toBe('idle');
        expect(moves).toEqual([{ name: 'crouch' }]);
        game.avatar.reset();
    });

    it('takes what a place holds, showing the résumé lines behind it', () => {
        const { shell, host, printed, terminal } = setup('experience');
        shell.exec('take');
        expect(vi.mocked(terminal.error).mock.calls.at(-1)![0]).toMatch(/not yet\. read the highlights.*skip reward/);
        expect(host.inventory.held()).toEqual([]);
        host.inventory.note(host.inventory.errand('experience')!.files);
        shell.exec('take');
        expect(host.inventory.held()).toEqual(['lens']);
        expect(printed().some((line) => line.startsWith('  - '))).toBe(true);
        shell.exec('take');
        expect(terminal.error).toHaveBeenCalledWith('take: you already have THE LENS');
    });

    it('runs the control plane: cordon, rebalance, slots and jobs', () => {
        const { shell, printed, terminal } = setup();
        shell.exec('slots');
        expect(printed().join('\n')).toMatch(/shard 0: slots/);
        shell.exec('rebalance 99 1');
        expect(terminal.error).toHaveBeenCalled();
        shell.exec('rebalance one two');
        expect(terminal.error).toHaveBeenCalledWith('usage: rebalance [<slot> <shard>]');
        shell.exec('jobs');
        shell.exec('cordon');
        expect(terminal.error).toHaveBeenCalledWith('usage: cordon <machine>');
    });

    it('shows the machines, the log, and follows a request as it goes', async () => {
        vi.useFakeTimers();
        const { shell, printed } = setup();
        shell.exec('top');
        expect(printed().join('\n')).toMatch(/machines/);
        shell.exec('logs');
        shell.exec('trace');
        expect(printed().at(-1)).toMatch(/following request/);
        vi.useRealTimers();
    });

    it('walks the visitor by typing: go, stop, run, and enter only at a door', () => {
        const { shell, printed, terminal } = setup();
        // the causeway is under the water until its puzzle is solved
        shell.exec('go edge');
        expect(vi.mocked(terminal.error).mock.calls.at(-1)![0]).toMatch(/under the water/);
        shell.exec('skip puzzle');
        expect(printed().join('\n')).toMatch(/skipped/);
        shell.exec('go edge');
        expect(printed().at(-1)).toMatch(/set off for edge/);
        shell.exec('stop');
        expect(printed().at(-1)).toMatch(/you stop/);
        shell.exec('run');
        expect(printed().at(-1)).toBe('you break into a run.');
        shell.exec('enter');
        expect(terminal.error).toHaveBeenCalledWith('enter: there is no door here.');
        shell.exec('run nowhere');
        expect(terminal.error).toHaveBeenCalledWith("run: no place called 'nowhere'");
        shell.exec('run one two');
        expect(terminal.error).toHaveBeenCalledWith('usage: run [place]');
    });

    it('solves the causeway by working the machine: log, disks, mount', () => {
        const { shell, printed, terminal } = setup();
        shell.exec('lsblk');
        expect(printed().join('\n')).toMatch(/causeway\s+2G/);
        shell.exec('hint');
        expect(printed().at(-1)).toMatch(/lsblk/);
        shell.exec('mount /dev/nowhere /mnt/causeway');
        expect(vi.mocked(terminal.error).mock.calls.at(-1)![0]).toMatch(/does not exist/);
        shell.exec('mount /mnt/causeway');
        expect(printed().join('\n')).toMatch(/tiles are coming up/);
        shell.exec('go edge');
        expect(printed().at(-1)).toMatch(/set off for edge/);
        shell.exec('skip');
        expect(vi.mocked(terminal.error).mock.calls.at(-1)![0]).toBe('usage: skip puzzle|reward');
    });

    it('opens the last fight at any time, with whatever is held, and leaves it', () => {
        const { shell, host } = setup();
        shell.exec('blackout');
        expect(host.blackout.snapshot().phase).toBe('door');
        expect(host.blackout.missing).toHaveLength(5);
        shell.exec('blackout exit');
        expect(host.blackout.open).toBe(false);
    });
});
