/** A shell context with a stub host, for the tests of the command files (not shipped: only tests import it). */
import { vi } from 'vitest';
import { HUB_ID } from '#lib/content/locations';
import { ShellContext, type SystemHost } from '#lib/kit/shell/shell-context';
import type { Terminal } from '#lib/kit/shell/session';

export const fixture = (host: Partial<SystemHost> = {}, cwd: string = HUB_ID) => {
    const terminal: Terminal = { print: vi.fn(), error: vi.fn(), input: vi.fn(), clear: vi.fn() };
    const drones = [0, 0];
    const services = [0, 0, 0];
    const full: SystemHost = {
        show: vi.fn(),
        ping: vi.fn(),
        drones: { status: () => drones, kill: vi.fn((i: number) => (drones[i] ? false : ((drones[i] = 25), true))) },
        services: { status: () => services, kill: vi.fn((i: number) => (services[i] ? false : ((services[i] = 20), true))) },
        serviceNames: ['auth', 'queue', 'store'],
        restartSeconds: { drone: 25, service: 20 },
        watching: 'dormant',
        provoke: vi.fn(),
        open: vi.fn(),
        history: ['ls', 'cd experience'],
        ...host
    };
    const ctx = new ShellContext({ terminal, navigate: vi.fn(), state: { cwd, dir: '/home/tyler' }, host: full });
    const printed = () => vi.mocked(terminal.print).mock.calls.map(([line]) => line);
    const errors = () => vi.mocked(terminal.error).mock.calls.map(([line]) => line);
    return { ctx, terminal, host: full, printed, errors };
};
