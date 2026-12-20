/** Operating how writes travel (the ledger, the log, the stores built from it) from the shell. */
import type { Command, Terminal } from '#lib/kit/shell';
import { INVARIANTS, PARTITIONS, Pump, SCENARIOS, disagreements, type Invariant } from '#lib/sims/system';
import { LINKS, MACHINES, SERVICES } from '#lib/sims/topology';
import { blastRadius, describeMachine, flowOf, healthOf, isMachine, latestJourney, stagesOf, type LabSession } from '#lib/resume/viz';
import { fail, ok } from '#lib/kit/shell';

const KINDS = ['nodes', 'partitions', 'groups'];
const SAFEGUARDS = ['idempotency', 'ordering'] as const;
/** The machines of the data's path: the others belong to the apps' view. */
const PATH = new Set(['ledger', 'log', 'consumers', 'graph', 'search', 'batch', 'relay', 'mirror']);
const NODES = MACHINES.filter((m) => PATH.has(m.service));
const STORES = ['graph', 'search', 'mirror', 'batch'];

/** Words each command takes, for completion hints. */
export const pipelineWords = (): Record<string, () => readonly string[]> => {
    const nodes = () => NODES.map((n) => n.id);
    return {
        get: () => KINDS,
        kill: nodes,
        restart: nodes,
        slow: nodes,
        describe: nodes,
        graph: () => SERVICES.map((s) => s.id),
        safeguard: () => SAFEGUARDS,
        scenario: () => SCENARIOS.filter((s) => s.lab === 'pipeline').map((s) => s.id)
    };
};

export const createPipelineCommands = (
    terminal: Terminal,
    session: LabSession,
    /** Bring the picture of the pipeline into view. */
    reveal: () => void
): Record<string, Command> => {
    const print = (line: string) => terminal.print(line);
    const row = (...cells: [string | number, number][]) => print(cells.map(([text, width]) => String(text).padEnd(width)).join(''));
    const done = () => {
        session.changed();
        reveal();
    };
    const city = () => session.city;
    const simple = (desc: string, run: () => void): Command => ({
        desc,
        parse: (args) => (args.length ? fail('this command takes no arguments') : ok(args)),
        run
    });
    const known = (name: string) => isMachine(name.toLowerCase());

    const onNodes = (name: string, desc: string, act: (id: string) => boolean, said: (id: string) => string): Command => ({
        desc,
        parse: (args) => {
            if (!args.length) return fail(`usage: ${name} <node> ...   (see get nodes)`);
            const unknown = args.find((a) => !known(a));
            return unknown ? fail(`${name}: no such node: ${unknown} (see get nodes)`) : ok(args);
        },
        run: (args) => {
            for (const arg of args) {
                const id = arg.toLowerCase();
                if (act(id)) print(said(id));
                else terminal.error(`${name}: nothing to do for ${id}`);
            }
            done();
        }
    });

    /** A command that sets one of the network or workload dials. */
    const dial = (name: string, desc: string, max: number, set: (value: number) => string): Command => ({
        desc: `${desc}: ${name} <0-${max}>`,
        parse: ([arg, ...rest]) => (/^\d+$/.test(arg ?? '') && Number(arg) <= max && !rest.length ? ok([arg]) : fail(`usage: ${name} <0-${max}>`)),
        run: ([arg]) => {
            print(set(Number(arg)));
            done();
        }
    });

    const stateOf = (id: string) => {
        const status = city().world.network.status.get(id)!;
        return status.up ? (status.slow ? 'slow' : 'up') : 'down';
    };

    const get = (kind: string) => {
        const c = city();
        if (kind === 'partitions') {
            row(['PARTITION', 11], ['IN THE LOG', 12], ['SLOWEST STORE', 15], ['BEHIND', 8], ['HELD BY', 14]);
            for (let p = 0; p < PARTITIONS; p++) {
                const end = c.logEnd(p);
                const stores = [...c.of('graph'), ...c.of('search')].filter(c.world.isUp);
                const at = Math.min(end, ...stores.map((id) => c.derived(id)?.next.get(p) ?? 0));
                const holder = c.of('consumers').find((id) => c.world.actor<Pump>(id)?.holds(c.now).includes(p));
                row([p, 11], [end, 12], [at, 15], [end - at, 8], [holder ? `${holder} e${c.world.actor<Pump>(holder)!.epochOf(p)}` : 'nobody', 14]);
            }
        } else if (kind === 'groups') {
            for (const id of [...c.of('consumers'), ...c.of('relay')]) {
                const pump = c.world.actor<Pump>(id);
                const held = pump?.holds(c.now) ?? [];
                const shown = held.map((p) => `P${p}@${pump!.epochOf(p)}`).join(' ');
                print(`${id.padEnd(13)} ${c.world.isUp(id) ? shown || '(nothing)' : 'down'}`);
            }
            for (const id of [...c.of('graph'), ...c.of('mirror')]) print(`${id.padEnd(13)} behind the log by ${c.lag(id)}`);
            print(`dead letters ${c.deadLetters}`);
        } else {
            row(['NODE', 14], ['SERVICE', 11], ['ZONE', 6], ['STATE', 8]);
            for (const m of NODES) row([m.id, 14], [m.service, 11], [m.zone, 6], [stateOf(m.id), 8]);
        }
    };

    return {
        get: {
            desc: 'list the pipeline: get nodes|partitions|groups',
            parse: ([kind = 'nodes', ...rest]) => (KINDS.includes(kind) && !rest.length ? ok([kind]) : fail('usage: get nodes|partitions|groups')),
            run: ([kind = 'nodes']) => get(kind)
        },
        topics: simple('partitions of the log, and who is reading them', () => get('partitions')),
        describe: {
            desc: 'one node in detail: describe <node>',
            parse: ([name, ...rest]) => (name && !rest.length && known(name) ? ok([name]) : fail('usage: describe <node>   (see get nodes)')),
            run: ([name]) => {
                const id = name.toLowerCase();
                print(id);
                for (const [key, value] of describeMachine(city(), id)) print(`  ${key.padEnd(22)} ${value}`);
            }
        },
        status: simple('how the pipeline is doing', () => {
            const c = city();
            const flow = flowOf(c);
            const symptoms = session.symptoms;
            print(symptoms.length ? `DEGRADED: ${symptoms.join(', ')}` : 'healthy');
            print(`in ${flow.produced.toFixed(0)}/s, applied ${flow.applied.toFixed(0)}/s in the graph`);
            print(`visible in the graph: p50 ${flow.local.p50}ms  p95 ${flow.local.p95}ms  p99 ${flow.local.p99}ms; in the other region p99 ${flow.remote.p99}ms`);
            print(`SLO ${(flow.sli * 100).toFixed(1)}% within 1.5s (target 99%), burning budget at ${flow.burn.toFixed(1)}x`);
            const differ = disagreements(
                c,
                STORES.flatMap((s) => c.of(s as never))
            );
            print(`regions ${c.world.network.bridgeCut ? 'SPLIT' : 'connected'}, stores differ from the ledger on ${differ.length} facts`);
            const m = c.env.metrics;
            print(`repeats dropped ${m.duplicatesAtLog} at the log, ${m.dedupedWrites} at the ledger; dead letters ${c.deadLetters}`);
        }),
        kill: onNodes(
            'kill',
            'crash a node: kill <node>',
            (id) => {
                const up = city().world.isUp(id);
                city().world.kill(id);
                return up;
            },
            (id) => `${id} crashed`
        ),
        restart: onNodes(
            'restart',
            'start a node, or bounce a running consumer',
            (id) => {
                const w = city().world;
                if (!w.isUp(id)) return (w.restart(id), true);
                if (!id.startsWith('consumers')) return false;
                w.kill(id);
                w.restart(id);
                return true;
            },
            (id) => `${id} restarted`
        ),
        slow: onNodes(
            'slow',
            'make a node late (again to undo)',
            (id) => {
                const slow = city().world.network.status.get(id)!.slow;
                city().world.slow(id, !slow);
                return true;
            },
            (id) => `${id} is ${city().world.network.status.get(id)!.slow ? 'now slow' : 'fast again'}`
        ),
        partition: {
            desc: 'cut the bridge between the regions',
            parse: (args) => (!args.length || (args.length === 1 && args[0] === 'regions') ? ok(args) : fail('usage: partition   (cuts the bridge between east and west)')),
            run: () => {
                print(city().splitRegions(true) ? 'regions split: the east keeps accepting writes' : 'already split');
                done();
            }
        },
        heal: simple('mend the bridge between the regions', () => {
            print(city().splitRegions(false) ? 'bridge mended' : 'the bridge is not cut');
            done();
        }),
        loss: dial('loss', 'drop messages, percent', 40, (v) => {
            city().world.network.loss = v / 100;
            return `dropping ${v}% of messages`;
        }),
        duplicate: dial('duplicate', 'deliver messages twice, percent', 50, (v) => {
            city().world.network.duplication = v / 100;
            return `delivering ${v}% of messages twice`;
        }),
        latency: dial('latency', 'extra milliseconds on every hop', 800, (v) => {
            city().world.network.delay = v;
            return `every hop now takes ${v}ms longer`;
        }),
        rate: dial('rate', 'requests a second from clients', 100, (v) => {
            city().workload.rate = v;
            return `clients now send ${v} requests a second`;
        }),
        poison: dial('poison', 'percent of writes consumers cannot parse', 20, (v) => {
            if (v) city().env.fixed = false;
            city().workload.poison = v / 100;
            return `${v}% of new writes are malformed`;
        }),
        replay: simple('deploy fixed consumers and read the set-aside records again', () => {
            print(`replayed ${city().replay()} dead-lettered writes`);
            done();
        }),
        rebuild: simple('rebuild every store from the log', () => {
            if (city().rebuild()) print('every store is being rebuilt from the committed log');
            else terminal.error('rebuild: the log has no leader, so it cannot be read in full');
            done();
        }),
        safeguard: {
            desc: 'switch a protection: safeguard <idempotency|ordering> <on|off>',
            parse: (args) =>
                args.length === 2 && (SAFEGUARDS as readonly string[]).includes(args[0]) && ['on', 'off'].includes(args[1])
                    ? ok(args)
                    : fail('usage: safeguard <idempotency|ordering> <on|off>'),
            run: ([name, state]) => {
                city().env.safeguards[name as (typeof SAFEGUARDS)[number]] = state === 'on';
                print(`${name} is ${state}`);
                done();
            }
        },
        trace: simple('follow one recent write through every hop', () => {
            const j = latestJourney(city());
            if (!j) return terminal.error('trace: no write has finished the trip yet');
            print(`${j.id} on ${j.key}`);
            for (const s of stagesOf(j)) {
                print(`  ${s.label.padEnd(28)} +${String(Math.round(s.from)).padStart(5)}ms  ${Math.round(s.to - s.from)}ms`);
            }
        }),
        graph: {
            desc: 'what a failure would reach: graph <service>',
            parse: ([service, ...rest]) => (SERVICES.some((s) => s.id === service) && !rest.length ? ok([service]) : fail(`usage: graph <${SERVICES.map((s) => s.id).join('|')}>`)),
            run: ([service]) => {
                print(`${service}: ${healthOf(city(), service)}`);
                const radius = blastRadius(service, LINKS);
                print(`blast radius: ${radius.join(', ') || 'nothing depends on it'}`);
            }
        },
        diff: simple('where the stores disagree with the ledger', () => {
            const c = city();
            const differ = disagreements(
                c,
                STORES.flatMap((s) => c.of(s as never))
            );
            if (!differ.length) return print('every store holds what the ledger holds');
            print(`${differ.length} facts differ:`);
            for (const fact of differ.slice(0, 12)) print(`  ${fact}`);
        }),
        scenario: {
            desc: 'play a failure: scenario [name]',
            parse: ([arg, ...rest]) => {
                if (rest.length) return fail('usage: scenario [name]');
                return !arg || SCENARIOS.some((s) => s.id === arg && s.lab === 'pipeline') ? ok(arg ? [arg] : []) : fail(`scenario: no such scenario: ${arg} (try 'scenario')`);
            },
            run: ([arg]) => {
                if (!arg) {
                    for (const s of SCENARIOS.filter((s) => s.lab === 'pipeline')) row([s.id, 22], [s.summary, 44]);
                    return;
                }
                session.play(arg);
                print(session.scenario!.note);
                reveal();
            }
        },
        repair: simple('undo every fault', () => {
            session.repair();
            print('everything restarted, bridge mended, safeguards on');
        }),
        events: simple('what the city has been doing', () => {
            for (const e of city().world.events.slice(-14)) print(`${(e.at / 1000).toFixed(1).padStart(7)}s  ${e.text}`);
        }),
        invariants: simple('the promises, checked live', () => {
            const { safety } = city().env;
            for (const [key, text] of Object.entries(INVARIANTS)) {
                const broken = safety.broken.get(key as Invariant);
                if (broken) terminal.error(`BROKEN  ${text}: ${broken}`);
                else print(`holds   ${text}`);
            }
            print(`${safety.checked} checks so far`);
        })
    };
};
