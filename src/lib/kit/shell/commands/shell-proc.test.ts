import { describe, expect, it } from 'vitest';
import { fixture } from '#lib/_test/shell';
import { createProcCommands } from './shell-proc';
import { DRONE_PID, SERVICE_PID, WATCHER_PID } from '#lib/kit/shell/shell-context';

const setup = () => {
    const f = fixture();
    return { ...f, commands: createProcCommands(f.ctx) };
};

describe('process commands', () => {
    it('shows only your own processes without sudo, and everyone with it', () => {
        const { commands, ctx, printed } = setup();
        commands.ps.run([]);
        expect(printed().some((line) => line.includes('drone.0'))).toBe(false);

        ctx.asRoot = true;
        commands.ps.run([]);
        expect(printed().some((line) => line.includes('drone.0'))).toBe(true);
        expect(printed().some((line) => line.includes('svc.auth'))).toBe(true);
    });

    it('refuses kill without sudo, and takes down a drone by name or pid with it', () => {
        const { commands, ctx, errors, printed, host } = setup();
        commands.kill.run(['drone.0']);
        expect(errors()).toHaveLength(1);

        ctx.asRoot = true;
        commands.kill.run([String(DRONE_PID + 1)]);

        expect(host.drones.kill).toHaveBeenCalledWith(1);
        expect(printed().at(-1)).toContain('drone.1 terminated');
        expect(host.provoke).toHaveBeenCalled();
    });

    it('takes down a service, and says so when it is already down', () => {
        const { commands, ctx, errors, host } = setup();
        ctx.asRoot = true;
        commands.kill.run(['auth']);
        commands.kill.run([String(SERVICE_PID)]);

        expect(host.services.kill).toHaveBeenCalledTimes(2);
        expect(errors().at(-1)).toContain('already down');
    });

    it('never takes down the Watcher, and it notices the try', () => {
        const { commands, ctx, errors, host } = setup();
        ctx.asRoot = true;
        commands.kill.run([String(WATCHER_PID)]);

        expect(errors()).toHaveLength(1);
        expect(host.provoke).toHaveBeenCalled();
    });

    it('stops every process of a name with pkill, and finds none for a stranger', () => {
        const { commands, ctx, printed, errors, host } = setup();
        ctx.asRoot = true;
        commands.pkill.run(['drone']);
        commands.pkill.run(['nothing']);

        expect(host.drones.kill).toHaveBeenCalledTimes(2);
        expect(printed().at(-1)).toContain('2 terminated');
        expect(errors().at(-1)).toContain('no process found');
    });

    it('asks for one argument to kill', () => {
        const { commands } = setup();

        expect(commands.kill.parse([])).toMatchObject({ ok: false });
        expect(commands.kill.parse(['x'])).toMatchObject({ ok: true });
    });

    it('keeps pstree and top for after the street has taught them', () => {
        const f = fixture({ knows: () => false });
        const commands = createProcCommands(f.ctx);
        commands.top.run([]);
        commands.pstree.run([]);

        expect(f.errors()).toEqual(['top: command not found', 'pstree: command not found']);
    });

    it('lists the Watcher first and busiest in top', () => {
        const { commands, printed } = setup();
        commands.top.run([]);

        expect(printed()[2]).toContain('watcher');
    });
});
