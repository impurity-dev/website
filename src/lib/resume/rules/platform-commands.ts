/** Operating the apps the city runs, and the control plane that runs them, from the shell. */
import type { Command, Terminal } from '#lib/kit/shell';
import { APP_NAMES, INVARIANTS, isAppName, NODE_CPU, SCENARIOS, WORKERS, type Invariant } from '#lib/sims/system';
import { MACHINES } from '#lib/sims/topology';
import type { LabSession } from '#lib/resume/viz';
import { fail, ok } from '#lib/kit/shell';

const KINDS = ['nodes', 'apps', 'instances'];
/** The machines of this view: the control plane, the edge and the workers that run the apps. */
const NODES = MACHINES.filter((m) => ['control', 'ingress', ...WORKERS].includes(m.service));
const WORKER_IDS = MACHINES.filter((m) => WORKERS.includes(m.service)).map((m) => m.id);
/** What can be refused when the control plane cannot commit anything. */
const NO_CONTROL = 'the control plane cannot commit right now (see status)';

/** Words each command takes, for completion hints. */
export const simWords = (session: LabSession): Record<string, () => readonly string[]> => {
    const nodes = () => [...NODES.map((n) => n.id), 'leader'];
    const targets = () => [...nodes(), ...(session.city.fleet?.instances.names() ?? [])];
    return {
        get: () => KINDS,
        kill: targets,
        describe: targets,
        restart: () => NODES.map((n) => n.id),
        slow: nodes,
        partition: nodes,
        cordon: () => WORKER_IDS,
        uncordon: () => WORKER_IDS,
        drain: () => WORKER_IDS,
        scale: () => APP_NAMES,
        deploy: () => APP_NAMES,
        rollback: () => APP_NAMES,
        scenario: () => SCENARIOS.filter((s) => s.lab === 'platform').map((s) => s.id)
    };
};

export const createSimCommands = (
    terminal: Terminal,
    session: LabSession,
    /** Bring the picture of the apps into view. */
    reveal: () => void
): Record<string, Command> => {
    const print = (line: string) => terminal.print(line);
    const row = (...cells: [string | number, number][]) => print(cells.map(([text, width]) => String(text).padEnd(width)).join(''));
    const city = () => session.city;
    const done = () => {
        session.changed();
        reveal();
    };

    const isNode = (name: string) => name.toLowerCase() === 'leader' || NODES.some((n) => n.id === name.toLowerCase());
    const instance = (name: string) => city().fleet?.instances.find(name);

    /** A command that acts on one or more machines. */
    const onNodes = (name: string, desc: string, act: (id: string) => boolean, said: (id: string) => string, already: string): Command => ({
        desc,
        parse: (args) => {
            if (!args.length) return fail(`usage: ${name} <node> ...   (see get nodes)`);
            const unknown = args.find((a) => !isNode(a));
            return unknown ? fail(`${name}: no such node: ${unknown} (see get nodes)`) : ok(args);
        },
        run: (args) => {
            for (const arg of args) {
                const id = session.resolve(arg);
                if (!id) terminal.error(`${name}: there is no control leader right now`);
                else if (act(id)) print(said(id));
                else terminal.error(`${name}: ${id} ${already}`);
            }
            done();
        }
    });

    const onApp = (name: string, args: string[], extra: number) => (isAppName(args[0]) && args.length <= extra + 1 ? ok(args) : fail(`usage: ${name} <${APP_NAMES.join('|')}>`));

    const nodeState = (id: string) => {
        const c = city();
        const status = c.world.network.status.get(id)!;
        const flags = [status.slow && 'slow', c.world.network.cutOff.includes(id) && 'cut off'].filter(Boolean);
        const node = c.controlView()?.orchestrator.nodes.get(id);
        let state = status.up ? 'up' : 'down';
        const group = c.groupOf(id);
        if (group && status.up) state = group.leading ? 'leader' : 'follower';
        if (c.fleet && WORKER_IDS.includes(id) && node) {
            state = node.ready ? 'Ready' : 'NotReady';
            if (node.cordoned) state += node.draining ? ',Draining' : ',Cordoned';
        }
        return [state, ...flags].join(', ');
    };

    const nodeDetail = (id: string) => {
        const c = city();
        const group = c.groupOf(id);
        if (group) return c.world.isUp(id) ? `term ${group.node.term}  commit ${group.node.commitIndex}  log ${group.node.lastIndex}` : '';
        if (WORKER_IDS.includes(id)) return `cpu ${c.fleet?.cpuUsed(id) ?? 0}/${NODE_CPU}  running ${c.containersOn(id)?.running.size ?? 0}`;
        return `${(c.serving.recent.success * 100).toFixed(0)}% of requests answered`;
    };

    const get = (kind: string) => {
        const c = city();
        const fleet = c.fleet;
        if (kind === 'apps') {
            row(['APP', 8], ['READY', 9], ['VERSION', 9], ['MIN', 5], ['SCALING', 12]);
            for (const app of fleet?.apps.values() ?? []) {
                row(
                    [app.name, 8],
                    [`${fleet!.readyOf(app.name)}/${app.replicas}`, 9],
                    [app.version, 9],
                    [app.minAvailable, 5],
                    [app.autoscale ? `auto ${app.autoscale.min}-${app.autoscale.max}` : 'fixed', 12]
                );
            }
        } else if (kind === 'instances') {
            row(['INSTANCE', 12], ['NODE', 13], ['PHASE', 11], ['READY', 7], ['RESTARTS', 9], ['VER', 4]);
            for (const i of [...(fleet?.instances.values() ?? [])].sort((a, b) => a.name.localeCompare(b.name))) {
                row([i.name, 12], [i.node ?? '-', 13], [i.phase, 11], [i.ready ? 'yes' : 'no', 7], [i.restarts, 9], [i.version, 4]);
            }
        } else {
            row(['NODE', 13], ['STATE', 24], ['DETAIL', 20]);
            for (const { id } of NODES) row([id, 13], [nodeState(id), 24], [nodeDetail(id), 20]);
        }
    };

    return {
        get: {
            desc: 'list the apps and where they run: get nodes|apps|instances',
            parse: ([kind = 'nodes', ...rest]) => (KINDS.includes(kind) && !rest.length ? ok([kind]) : fail('usage: get nodes|apps|instances')),
            run: ([kind]) => get(kind)
        },
        ps: { desc: 'every running instance', parse: ok, run: () => get('instances') },
        describe: {
            desc: 'one thing in detail: describe <name>',
            parse: ([name, ...rest]) => {
                if (!name || rest.length) return fail('usage: describe <node|instance>');
                return isNode(name) || instance(name) ? ok([name]) : fail(`describe: nothing called ${name}`);
            },
            run: ([name]) => {
                const id = session.resolve(name);
                if (id) {
                    print(`${id}: ${nodeState(id)}`);
                    print(nodeDetail(id));
                    for (const i of city().fleet?.instances.values() ?? []) {
                        if (i.node === id) print(`  ${i.name}  ${i.phase}${i.ready ? ', ready' : ''}`);
                    }
                    return;
                }
                const i = instance(name)!;
                print(`${i.name}: ${i.app} ${i.version} on ${i.node ?? 'no machine yet'}`);
                print(`${i.phase}, ${i.ready ? 'ready' : 'not ready'}, ${i.restarts} restarts`);
            }
        },
        status: {
            desc: 'how the apps are doing',
            parse: ok,
            run: () => {
                const c = city();
                const fleet = c.fleet;
                const leader = c.controlLeader();
                const live = c.of('control').filter(c.world.isUp).length;
                print(leader ? `control plane: ${leader.self} leads term ${leader.group.node.term}` : `control plane: NO LEADER (${live}/3 up, 2 needed); nothing can change`);
                const ready = fleet?.readyCount ?? 0;
                const wanted = [...(fleet?.apps.values() ?? [])].reduce((n, a) => n + a.replicas, 0);
                print(`instances ${ready}/${wanted} ready, ${fleet?.pending ?? 0} pending`);
                const { success, ok: answered } = c.serving.recent;
                print(`traffic ${(answered / 10).toFixed(0)} req/s answered, ${(success * 100).toFixed(1)}% success`);
                print(`restarts ${c.env.metrics.restarts}`);
                for (const app of fleet?.apps.values() ?? []) {
                    const crashing = fleet!.of(app.name).filter((i) => i.phase === 'CrashLoop');
                    if (crashing.length) terminal.error(`${app.name}: ${crashing.length} in a crash loop`);
                }
            }
        },
        kill: {
            desc: 'break it: kill <node|leader|instance>',
            parse: (args) => {
                if (!args.length) return fail('usage: kill <node|leader|instance> ...');
                const unknown = args.find((a) => !isNode(a) && !instance(a));
                return unknown ? fail(`kill: nothing called ${unknown}`) : ok(args);
            },
            run: (args) => {
                for (const arg of args) {
                    if (!isNode(arg)) {
                        if (city().hang(arg)) print(`${arg} hangs; its liveness check will find out`);
                        else terminal.error(`kill: ${arg} is not running`);
                        continue;
                    }
                    const id = session.resolve(arg);
                    if (!id) terminal.error('kill: there is no control leader right now');
                    else if (city().world.isUp(id)) {
                        city().world.kill(id);
                        print(`${id} lost power`);
                    } else terminal.error(`kill: ${id} is already down`);
                }
                done();
            }
        },
        restart: onNodes(
            'restart',
            'power a node back on',
            (id) => {
                if (city().world.isUp(id)) return false;
                city().world.restart(id);
                return true;
            },
            (id) => `${id} is starting`,
            'is already up'
        ),
        slow: onNodes(
            'slow',
            'make a node late (again to undo)',
            (id) => {
                city().world.slow(id, !city().world.network.status.get(id)!.slow);
                return true;
            },
            (id) => `${id} is ${city().world.network.status.get(id)!.slow ? 'now slow' : 'fast again'}`,
            'did not change'
        ),
        partition: {
            desc: 'cut nodes off: partition worker-1 control-a',
            parse: (args) => {
                if (!args.length) return fail('usage: partition <node> ...');
                const unknown = args.find((a) => !isNode(a));
                return unknown ? fail(`partition: no such node: ${unknown}`) : ok(args);
            },
            run: (args) => {
                const side = args.flatMap((a) => session.resolve(a) ?? []);
                if (!side.length) return;
                city().world.network.island(side);
                city().world.log('fault', `network partition: ${side.join(', ')} cut off from the rest`);
                print(`cut off from the rest: ${side.join(', ')}`);
                done();
            }
        },
        heal: {
            desc: 'heal the network partition',
            parse: ok,
            run: () => {
                const had = city().world.network.cutOff.length > 0;
                city().world.heal();
                print(had ? 'partition healed' : 'there is no partition');
                session.changed();
            }
        },
        loss: {
            desc: 'drop messages: loss <0-40>',
            parse: ([arg]) => (/^\d{1,2}$/.test(arg ?? '') && Number(arg) <= 40 ? ok([arg]) : fail('usage: loss <0-40>')),
            run: ([arg]) => {
                city().world.network.loss = Number(arg) / 100;
                print(`dropping ${arg}% of messages`);
                done();
            }
        },
        load: {
            desc: 'traffic to web: load <0-200>',
            parse: ([arg]) => (/^\d{1,3}$/.test(arg ?? '') && Number(arg) <= 200 ? ok([arg]) : fail('usage: load <0-200>')),
            run: ([arg]) => {
                city().env.load.set('web', Number(arg));
                print(`web now receives ${arg} requests a second`);
                done();
            }
        },
        scale: {
            desc: 'scale <app> <replicas>',
            parse: (args) => (isAppName(args[0]) && /^\d{1,2}$/.test(args[1] ?? '') && Number(args[1]) <= 16 ? ok(args) : fail('usage: scale <app> <0-16>')),
            run: ([app, n]) => {
                if (!isAppName(app)) return;
                if (!session.scale(app, Number(n))) return terminal.error(NO_CONTROL);
                print(`asked for ${n} of ${app}`);
                if (city().fleet?.apps.find(app)?.autoscale) print('(its autoscaler may change this)');
                reveal();
            }
        },
        deploy: {
            desc: 'roll out a release: deploy <app> [bad]',
            parse: (args) => (args[1] && args[1] !== 'bad' ? fail('usage: deploy <app> [bad]') : onApp('deploy', args, 1)),
            run: ([app, bad]) => {
                if (!isAppName(app)) return;
                const version = session.release(app, bad === 'bad');
                if (!version) return terminal.error(NO_CONTROL);
                print(`rolling out ${app} ${version}${bad ? ' (it will crash on start)' : ''}`);
                reveal();
            }
        },
        rollback: {
            desc: 'return to the last version: rollback <app>',
            parse: (args) => onApp('rollback', args, 0),
            run: ([app]) => {
                if (!isAppName(app)) return;
                const version = session.rollback(app);
                if (!version) return terminal.error(`rollback: nothing to return ${app} to`);
                print(`rolling ${app} back to ${version}`);
                reveal();
            }
        },
        ...Object.fromEntries(
            (
                [
                    ['cordon', 'place nothing new on a machine', true, false],
                    ['uncordon', 'let a machine take work again', false, false],
                    ['drain', 'empty a machine safely', true, true]
                ] as const
            ).map(([name, desc, on, empty]): [string, Command] => [
                name,
                {
                    desc: `${desc}: ${name} <node>`,
                    parse: ([node, ...rest]) => (WORKER_IDS.includes(node) && !rest.length ? ok([node]) : fail(`usage: ${name} <${WORKER_IDS[0]}..${WORKER_IDS.at(-1)}>`)),
                    run: ([node]) => {
                        const said = empty ? city().drain(node) : city().cordon(node, on);
                        if (!said.ok) return terminal.error(said.said);
                        print(`${name}: ${node}`);
                        reveal();
                    }
                }
            ])
        ),
        scenario: {
            desc: 'play a failure: scenario [name]',
            parse: ([arg, ...rest]) => {
                if (rest.length) return fail('usage: scenario [name]');
                return !arg || SCENARIOS.some((s) => s.id === arg && s.lab === 'platform') ? ok(arg ? [arg] : []) : fail(`scenario: no such scenario: ${arg} (try 'scenario')`);
            },
            run: ([arg]) => {
                if (!arg) {
                    for (const s of SCENARIOS.filter((s) => s.lab === 'platform')) row([s.id, 22], [s.summary, 40]);
                    return;
                }
                session.play(arg);
                print(session.scenario!.note);
                reveal();
            }
        },
        repair: {
            desc: 'undo every fault',
            parse: ok,
            run: () => {
                session.repair();
                print('everything powered on, network healed, machines uncordoned');
            }
        },
        events: {
            desc: 'what the city has been doing',
            parse: ok,
            run: () => {
                for (const e of city().world.events.slice(-14)) print(`${(e.at / 1000).toFixed(1).padStart(7)}s  ${e.text}`);
            }
        },
        invariants: {
            desc: 'the safety properties, checked live',
            parse: ok,
            run: () => {
                const { safety } = city().env;
                for (const [key, text] of Object.entries(INVARIANTS)) {
                    const broken = safety.broken.get(key as Invariant);
                    if (broken) terminal.error(`BROKEN  ${text}: ${broken}`);
                    else print(`holds   ${text}`);
                }
                print(`${safety.checked} checks so far, 3 control machines, ${WORKER_IDS.length} workers`);
            }
        }
    };
};
