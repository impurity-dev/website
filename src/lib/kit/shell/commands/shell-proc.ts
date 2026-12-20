/** The commands about processes: ps pstree top kill pkill killall. */
import { getLocation, HUB_ID } from '#lib/content/locations';
import type { Command } from '#lib/kit/shell/session';
import { denied, notInSudoers, type Learnable } from './sudo';
import { fail, flags, ok } from '#lib/kit/shell/result';
import { DRONE_PID, OWN_PID, SERVICE_PID, WATCHER_PID, type ShellContext } from '#lib/kit/shell/shell-context';

export const createProcCommands = (ctx: ShellContext): Record<string, Command> => {
    const { terminal, state, host, sudoer } = ctx;

    /** Every process the shell can see: yours, the world's, the Watcher's drones, the city's services. */
    const everything = () => [
        { pid: WATCHER_PID, name: 'watcher', state: host.watching, parent: '?' },
        ...(host.processes ?? []).map((p) => ({ ...p, parent: '?' })),
        ...host.drones.status().map((down, i) => ({
            pid: DRONE_PID + i,
            name: `drone.${i}`,
            state: down > 0 ? `down, restarts in ${Math.ceil(down)}s` : 'flying',
            parent: 'watcher'
        })),
        ...host.services.status().map((down, i) => ({
            pid: SERVICE_PID + i,
            name: `svc.${host.serviceNames[i]}`,
            state: down > 0 ? `down, restarts in ${Math.ceil(down)}s` : 'serving',
            parent: 'cluster'
        }))
    ];

    /** Your own processes: the shell, the glove once it holds the grant, and what is running now. */
    const yours = (running: string) => [
        { pid: OWN_PID, name: 'bash', state: 'you' },
        ...(sudoer() ? [{ pid: OWN_PID + 1, name: 'glove.sudo', state: 'armed' }] : []),
        { pid: OWN_PID + 2, name: running, state: 'running' }
    ];

    /** A command the street teaches, not learned yet: as a shell says of one it has never heard of. */
    const unknown = (name: Learnable) => {
        if (host.knows?.(name) ?? true) return false;
        terminal.error(`${name}: command not found`);
        terminal.print(name === 'top' ? '(the espresso bar is open: drink)' : '(the noodle stall is open: eat)');
        return true;
    };

    /** `pkill`/`killall`: every drone or service whose name holds the pattern; the Watcher never. */
    const killByName = (name: string, pattern: string) => {
        if (!ctx.asRoot) {
            const { error, hint } = denied(name, pattern);
            terminal.error(error);
            terminal.print(hint);
            return;
        }
        if ('watcher'.includes(pattern)) {
            terminal.error(notInSudoers('watcher'));
            host.provoke();
            return;
        }
        const drones = host.drones.status().flatMap((_, i) => (`drone.${i}`.includes(pattern) ? [i] : []));
        const services = host.serviceNames.flatMap((id, i) => (`svc.${id}`.includes(pattern) ? [i] : []));
        const killed = [
            ...drones.filter((i) => host.drones.kill(i)).map((i) => `drone.${i}`),
            ...services.filter((i) => host.services.kill(i)).map((i) => `svc.${host.serviceNames[i]}`)
        ];
        if (!killed.length) {
            terminal.error(`${name}: ${pattern}: no process found`);
            return;
        }
        terminal.print(`${name}: ${killed.length} terminated: ${killed.join(', ')}. they restart on their own.`);
        host.provoke();
    };

    return {
        ps: {
            desc: 'what is running: ps (yours), sudo ps aux (everything)',
            parse: ok,
            run: () => {
                const row = (pid: number, name: string, status: string) => terminal.print(`${String(pid).padEnd(6)}${name.padEnd(16)}${status}`);
                terminal.print('PID   PROCESS         STATE');
                if (!ctx.asRoot) {
                    for (const p of yours('ps')) row(p.pid, p.name, p.state);
                    terminal.print("(only your own. sudo ps aux shows everyone's)");
                    return;
                }
                for (const p of everything()) row(p.pid, p.name, p.state);
                const place = getLocation(state.cwd);
                if (state.cwd !== HUB_ID && place) terminal.print(`(you are inside ${place.title})`);
            }
        },
        pstree: {
            desc: 'what is running, as a tree of what started it',
            parse: ok,
            run: () => {
                if (unknown('pstree')) return;
                const all = everything();
                /** One parent and what it started, drawn as pstree draws them. */
                const branch = (parent: string, children: readonly { pid: number; name: string }[]) =>
                    children.forEach((p, i) => {
                        const last = i === children.length - 1;
                        const head = i === 0 ? `${parent}─${children.length > 1 ? '┬' : '─'}─` : `${' '.repeat(parent.length + 1)}${last ? '└' : '├'}─`;
                        terminal.print(`${head}${p.name}(${p.pid})`);
                    });
                for (const parent of new Set(all.map((p) => p.parent)))
                    branch(
                        parent,
                        all.filter((p) => p.parent === parent)
                    );
                const [shell, ...own] = yours('pstree');
                branch(`${shell.name}(${shell.pid})`, own);
            }
        },
        top: {
            desc: 'what is running, busiest first',
            parse: ok,
            run: () => {
                if (unknown('top')) return;
                const load = (state: string) => (state.startsWith('down') ? 0 : state === 'after you' ? 99.9 : state === 'flying' ? 12.4 : 3.1);
                const all = everything()
                    .map((p) => ({ ...p, cpu: p.pid === WATCHER_PID ? 100 : load(p.state) }))
                    .sort((a, b) => b.cpu - a.cpu || a.pid - b.pid);
                terminal.print(`top - ${all.length} tasks, ${all.filter((p) => p.cpu > 0).length} running`);
                terminal.print('PID   %CPU   PROCESS         STATE');
                for (const p of all) terminal.print(`${String(p.pid).padEnd(6)}${p.cpu.toFixed(1).padStart(5)}  ${p.name.padEnd(16)}${p.state}`);
            }
        },
        kill: {
            desc: 'stop a process: sudo kill <pid|name>',
            parse: (args) => {
                const { rest } = flags(args);
                return rest.length === 1 ? ok(args) : fail('usage: sudo kill <pid | name>   (see sudo ps aux)');
            },
            run: (args) => {
                const target = flags(args).rest[0].toLowerCase();
                if (!ctx.asRoot) {
                    const { error, hint } = denied('kill', target);
                    terminal.error(error);
                    terminal.print(hint);
                    return;
                }
                if (target === 'watcher' || target === String(WATCHER_PID)) {
                    terminal.error(notInSudoers('watcher'));
                    host.provoke();
                    return;
                }
                const service = host.serviceNames.findIndex((id, k) => target === `svc.${id}` || target === id || target === String(SERVICE_PID + k));
                if (service >= 0) {
                    const name = `svc.${host.serviceNames[service]}`;
                    if (!host.services.kill(service)) {
                        terminal.error(`kill: ${name}: already down`);
                        return;
                    }
                    terminal.print(`${name} terminated. the cluster routes round it; restarts in ${host.restartSeconds.service}s.`);
                    if (state.cwd === HUB_ID) terminal.print('(its gate still opens: nothing here is locked)');
                    host.provoke();
                    return;
                }
                const drones = host.drones.status();
                const i = drones.findIndex((_, k) => target === `drone.${k}` || target === String(DRONE_PID + k));
                if (i < 0) {
                    terminal.error(`kill: ${target}: no such process (see sudo ps aux)`);
                    return;
                }
                if (!host.drones.kill(i)) {
                    terminal.error(`kill: drone.${i}: already down`);
                    return;
                }
                terminal.print(`drone.${i} terminated. the system restarts it in ${host.restartSeconds.drone}s.`);
                host.provoke();
            }
        },
        pkill: {
            desc: 'stop every process of a name: sudo pkill <name>',
            parse: (args) => {
                const { rest } = flags(args);
                return rest.length === 1 ? ok(args) : fail('usage: sudo pkill <name>   (see sudo ps aux)');
            },
            run: (args) => killByName('pkill', flags(args).rest[0].toLowerCase())
        },
        killall: {
            desc: 'stop every process of a name: sudo killall <name>',
            parse: (args) => {
                const { rest } = flags(args);
                return rest.length === 1 ? ok(args) : fail('usage: sudo killall <name>   (see sudo ps aux)');
            },
            run: (args) => killByName('killall', flags(args).rest[0].toLowerCase())
        }
    };
};
