/** The shell's words for the city, what is collected in it, and the last fight. */
import type { Command, Terminal } from '#lib/kit/shell';
import type { Blackout } from '#lib/visit/blackout';
import type { CommandChannel } from '#lib/core/messaging/channels';
import type { Commands, Replies } from '#lib/app/stage/messages';
import { evidenceFor, REWARDS, rewardFor, type Reward } from '#lib/kit/rewards';
import { HUB_ID, locationPath } from '#lib/content/locations';
import { STEPS } from '#lib/engine/scene/realm';
import type { Inventory } from '#lib/kit/rewards';
import { BUILDINGS } from '#lib/sims/topology';

export type GameHost = {
    inventory: Inventory;
    blackout: Blackout;
    /** For asking the director to start and stop stages, and the features to act. */
    commands: CommandChannel<Commands, Replies>;
    /** The location the shell is in. */
    readonly location: string;
};

const ok = (args: string[]) => ({ ok: true as const, args });
const upTo = (name: string, max: number, usage: string) => (args: string[]) => (args.length > max ? { ok: false as const, error: `usage: ${usage}` } : ok(args));

export const createGameCommands = (terminal: Terminal, host: GameHost): Record<string, Command> => {
    const { inventory, blackout, commands } = host;

    /** Say what a command of the city's answered, or that nobody did. */
    const tell = (name: string, reply: { said: string } | undefined, ok: boolean) => {
        if (!reply) terminal.error(`${name}: not now`);
        else if (ok) terminal.print(reply.said);
        else terminal.error(reply.said);
    };
    /** Say what has been recovered, and the résumé lines behind it. */
    const recovered = (reward: Reward) => {
        terminal.print(`recovered ${reward.name}: ${reward.use}.`);
        evidenceFor(reward).forEach((line) => terminal.print(`  - ${line}`));
    };
    /** The reward of the place, handed over without its errand. */
    const skipReward = () => {
        const reward = commands.ask('rewards.skip', { realm: host.location })?.reward;
        if (reward) recovered(reward);
        else terminal.error('skip: there is nothing to skip here.');
    };
    /** Change pace, with somewhere to go or not. */
    const pace = (name: string, run: boolean, to: string | undefined) => {
        const reply = commands.ask('city.pace', { run, to });
        tell(name, reply, !!reply?.ok);
    };

    /** The machine the city runs on: its commands, a hint, and a way past what is in the way. */
    const hubWords = (): Record<string, Command> => {
        const exec = (name: string, args: string[]) => {
            const reply = commands.ask('hub.exec', { name, args });
            if (!reply) return terminal.error(`${name}: not now`);
            reply.lines.forEach((line) => terminal.print(line));
            if (reply.error) terminal.error(reply.error);
            reply.said.forEach((line) => terminal.print(line));
        };
        const word = (name: string, desc: string, usage: string, max: number): Command => ({
            desc,
            parse: upTo(name, max, usage),
            run: (args) => exec(name, args)
        });
        return {
            mount: word('mount', 'attach a disk: mount [<device>] <directory>', 'mount [<device>] <dir>', 2),
            umount: word('umount', 'detach a disk: umount <directory>', 'umount <directory>', 1),
            lsblk: word('lsblk', 'list the disks and where they are mounted', 'lsblk', 0),
            chmod: word('chmod', 'set who may read and write a file: chmod <mode> <file>', 'chmod <mode> <file>', 2),
            ssh: {
                desc: 'log in to a machine: ssh [-i <key>] <host>',
                parse: (args) => (args.length >= 1 && args.length <= 3 ? ok(args) : { ok: false as const, error: 'usage: ssh [-i <key>] <host>' }),
                run: (args) => exec('ssh', args)
            },
            replay: {
                desc: 'bring an index up to date from its log: replay <log> [--from <offset>]',
                parse: (args) => (args.length >= 1 && args.length <= 3 ? ok(args) : { ok: false as const, error: 'usage: replay <log> [--from <offset>]' }),
                run: (args) => exec('replay', args)
            },
            systemctl: {
                desc: 'start, stop and ask about services: systemctl status|start|stop|restart <unit>',
                parse: (args) =>
                    args.length === 2
                        ? ok(args)
                        : {
                              ok: false as const,
                              error: 'usage: systemctl status|start|stop|restart <unit>'
                          },
                run: (args) => exec('systemctl', args)
            },
            journalctl: {
                desc: 'read a service’s log: journalctl -u <unit>',
                parse: (args) => (args.length === 2 && args[0] === '-u' ? ok(args) : { ok: false as const, error: 'usage: journalctl -u <unit>' }),
                run: (args) => exec('journalctl', args)
            },
            ss: {
                desc: 'what is listening, and on which port: ss -tlnp',
                parse: (args) => (args.every((a) => a.startsWith('-')) && args.length <= 1 ? ok(args) : { ok: false as const, error: 'usage: ss -tlnp' }),
                run: () => exec('ss', [])
            },
            curl: word('curl', 'knock on a port: curl <host:port>', 'curl <host:port>', 1),
            df: word('df', 'show what is mounted and how big', 'df', 0),
            hint: {
                desc: 'a little more help with what is in the way',
                parse: upTo('hint', 0, 'hint'),
                run: () => (commands.ask('hub.hint', {})?.lines ?? ['hint: not now']).forEach((l) => terminal.print(l))
            },
            skip: {
                desc: 'go past what is in the way, or take what is here without its errand: skip puzzle|reward',
                parse: (args) => (args.length === 1 && (args[0] === 'puzzle' || args[0] === 'reward') ? ok(args) : { ok: false as const, error: 'usage: skip puzzle|reward' }),
                run: ([what]) => {
                    if (what === 'reward') return skipReward();
                    (commands.ask('hub.skip', {})?.lines ?? ['skip: not now']).forEach((l) => terminal.print(l));
                }
            }
        };
    };

    const serviced = (machine: string, on: boolean) => {
        const reply = commands.ask('city.cordon', { machine, on });
        if (!reply) terminal.error('cordon: not now');
        else if (reply.ok) terminal.print(`${reply.said}.`);
        else terminal.error(reply.said);
    };

    return {
        walk: {
            desc: 'walk instead of running, or walk to a place: walk [place]',
            parse: upTo('walk', 1, 'walk [place]'),
            run: ([to]) => pace('walk', false, to)
        },
        climb: {
            desc: 'climb the tower, from its foot',
            parse: upTo('climb', 0, 'climb'),
            run: () => {
                const reply = commands.ask('city.climb', {});
                tell('climb', reply, !!reply?.moved);
            }
        },
        listen: {
            desc: 'hear which way the signal comes from, to what is next or to a section: listen [section]',
            parse: upTo('listen', 1, `listen [${Object.keys(BUILDINGS).join('|')}]`),
            run: ([section]) => {
                const reply = commands.ask('city.listen', { section });
                tell('listen', reply, !!reply?.ok);
            }
        },
        take: {
            desc: 'take what this district holds for the last fight',
            parse: upTo('take', 0, 'take'),
            run: () => {
                const taking = commands.ask('rewards.take', { realm: host.location });
                if (taking?.todo) {
                    terminal.error(`take: not yet. ${taking.todo}. ('skip reward' takes it anyway)`);
                    return;
                }
                const reward = taking?.reward;
                if (!reward) {
                    const known = rewardFor(host.location);
                    terminal.error(known ? `take: you already have ${known.name}` : 'take: nothing to take here');
                    return;
                }
                recovered(reward);
            }
        },
        inventory: {
            desc: 'what you have collected',
            parse: upTo('inventory', 0, 'inventory'),
            run: () => {
                for (const reward of REWARDS) {
                    terminal.print(inventory.has(reward.id) ? `✓ ${reward.name.padEnd(20)} ${reward.use}` : `  ${'-'.repeat(20)} in /${reward.realm}`);
                }
            }
        },
        // the arcade's words: in FOUR NINES the opening answers them; anywhere else there is nothing to work
        use: {
            desc: 'work a thing (in the arcade): use <thing>',
            parse: upTo('use', 2, 'use <thing>'),
            run: () => terminal.error('use: there is nothing here to use')
        },
        play: {
            desc: 'play a cabinet (in the arcade): play <game>',
            parse: upTo('play', 1, 'play <game>'),
            run: () => terminal.error('play: there is nothing here to play')
        },
        inv: {
            desc: 'what you have collected (inventory, for short)',
            parse: upTo('inv', 0, 'inv'),
            run: () => {
                for (const reward of REWARDS) {
                    terminal.print(inventory.has(reward.id) ? `✓ ${reward.name.padEnd(20)} ${reward.use}` : `  ${'-'.repeat(20)} in /${reward.realm}`);
                }
            }
        },
        go: {
            desc: 'set off on foot for a ward, a door or the summit: go <place>',
            parse: (args) => (args.length === 1 ? ok(args) : { ok: false, error: 'usage: go <place>' }),
            run: ([place]) => {
                const reply = commands.ask('city.go', { ward: place });
                tell('go', reply, !!reply?.moved);
            }
        },
        look: {
            desc: 'look at a ward from where you stand, the west region too: look <ward>',
            parse: (args) => (args.length === 1 ? ok(args) : { ok: false, error: 'usage: look <ward>' }),
            run: ([ward]) => {
                const reply = commands.ask('city.look', { ward });
                if (!reply) terminal.error('look: not now');
                else if (reply.looked) terminal.print(reply.said);
                else terminal.error(reply.said);
            }
        },
        fail: {
            desc: 'break something to see the city cope: fail <machine|service|zone:a|bridge>',
            parse: (args) => (args.length === 1 ? ok(args) : { ok: false, error: 'usage: fail <machine|service|zone:a|bridge>' }),
            run: ([target]) => {
                const reply = commands.ask('city.fail', { target });
                if (!reply) terminal.error('fail: not now');
                else if (reply.ok) terminal.print(`${reply.said}. 'repair' puts it right.`);
                else terminal.error(reply.said);
            }
        },
        ...hubWords(),
        stop: {
            desc: 'stop where you are (a ride goes on to its end)',
            parse: upTo('stop', 0, 'stop'),
            run: () => terminal.print(commands.ask('city.stop', {})?.said ?? 'stop: not now')
        },
        step: {
            desc: 'take a short step where you stand, inside a place: step forward|back|left|right',
            parse: (args) => (args.length === 1 && (STEPS as readonly string[]).includes(args[0]) ? ok(args) : { ok: false, error: 'usage: step forward|back|left|right' }),
            run: ([way]) => {
                if (host.location === HUB_ID) return terminal.error('step: out here you go by name: go <place>');
                commands.dispatch('world.step', { way: way as (typeof STEPS)[number] });
                terminal.print(`you step ${way}.`);
            }
        },
        lookat: {
            desc: 'bring your wrist deck up: lookat [menu]',
            parse: (args) => (args.length === 0 || (args.length === 1 && ['menu', 'talk', 'wrist'].includes(args[0])) ? ok(args) : { ok: false, error: 'usage: lookat [menu]' }),
            run: ([page]) => {
                commands.dispatch('wrist.look', { page: page === 'menu' ? 'menu' : 'talk' });
                terminal.print("you look at your wrist. ('lookaway' lowers it)");
            }
        },
        lookaway: {
            desc: 'lower your wrist deck',
            parse: upTo('lookaway', 0, 'lookaway'),
            run: () => {
                commands.dispatch('wrist.away', {});
                terminal.print('you look away.');
            }
        },
        turn: {
            desc: 'turn your head, or yourself: turn left|right|around',
            parse: (args) => (args.length === 1 && ['left', 'right', 'around'].includes(args[0]) ? ok(args) : { ok: false, error: 'usage: turn left|right|around' }),
            run: ([way]) => {
                commands.dispatch('world.turn', { way: way as 'left' | 'right' | 'around' });
                terminal.print(way === 'around' ? 'you turn around.' : `you turn ${way}.`);
            }
        },
        hide: {
            desc: 'keep still where you are, out of sight',
            parse: upTo('hide', 0, 'hide'),
            run: () => {
                terminal.print(commands.ask('city.stop', {})?.said ?? 'hide: not now');
                commands.dispatch('world.gesture', { name: 'crouch' });
            }
        },
        run: {
            desc: 'break into a run, or run to a place: run [place]',
            parse: upTo('run', 1, 'run [place]'),
            run: ([to]) => pace('run', true, to)
        },
        enter: {
            desc: 'go in at the door you are standing at',
            parse: upTo('enter', 0, 'enter'),
            run: () => {
                const reply = commands.ask('city.enter', {});
                if (!reply) return terminal.error('enter: not now');
                if (!reply.ok || !reply.section) return terminal.error(reply.said);
                terminal.print(reply.said);
                // the same as typing it: history and the Watcher behave as if it were
                commands.dispatch('shell.run', { command: `cd ${locationPath(reply.section)}` });
            }
        },
        cordon: {
            desc: 'take a stateless machine out of service: cordon <machine>',
            parse: (args) => (args.length === 1 ? ok(args) : { ok: false, error: 'usage: cordon <machine>' }),
            run: ([machine]) => serviced(machine, true)
        },
        uncordon: {
            desc: 'put a cordoned machine back in service: uncordon <machine>',
            parse: (args) => (args.length === 1 ? ok(args) : { ok: false, error: 'usage: uncordon <machine>' }),
            run: ([machine]) => serviced(machine, false)
        },
        rebalance: {
            desc: 'move a slot of keys to another shard, or spread them evenly: rebalance [<slot> <shard>]',
            parse: (args) =>
                args.length === 0 || (args.length === 2 && args.every((a) => /^\d+$/.test(a))) ? ok(args) : { ok: false, error: 'usage: rebalance [<slot> <shard>]' },
            run: (args) => {
                const [slot, to] = args.map(Number);
                const reply = commands.ask('city.rebalance', args.length ? { slot, to } : {});
                if (!reply) terminal.error('rebalance: not now');
                else if (reply.ok) terminal.print(`${reply.said}. 'slots' shows how far it has got.`);
                else terminal.error(reply.said);
            }
        },
        slots: {
            desc: 'which shard holds each slot of keys, and any move in progress',
            parse: upTo('slots', 0, 'slots'),
            run: () => (commands.ask('city.report', { what: 'slots' })?.lines ?? []).forEach((l) => terminal.print(l))
        },
        top: {
            desc: 'what each machine is doing, busiest first',
            parse: upTo('top', 0, 'top'),
            run: () => (commands.ask('city.report', { what: 'top' })?.lines ?? []).forEach((l) => terminal.print(l))
        },
        logs: {
            desc: "the city's own log: logs [machine]",
            parse: (args) => (args.length <= 1 ? ok(args) : { ok: false, error: 'usage: logs [machine]' }),
            run: ([machine]) => (commands.ask('city.report', { what: 'logs', machine })?.lines ?? []).forEach((l) => terminal.print(l))
        },
        trace: {
            desc: 'follow one request from the edge through the city and back',
            parse: upTo('trace', 0, 'trace'),
            run: () => {
                const first = commands.ask('city.trace', {});
                if (!first?.id) return first?.lines.forEach((l) => terminal.error(l));
                terminal.print(`following request ${first.id} ...`);
                let shown = 0;
                let polls = 0;
                const poll = () => {
                    const now = commands.ask('city.trace', { id: first.id });
                    if (!now) return;
                    now.lines.slice(shown).forEach((l) => terminal.print(l));
                    shown = now.lines.length;
                    if (now.done) terminal.print(`done: ${shown} hops.`);
                    else if (++polls < 40) setTimeout(poll, 250);
                    else terminal.print('the request has not come back yet.');
                };
                setTimeout(poll, 250);
            }
        },
        jobs: {
            desc: 'the jobs the scheduler has placed, and where',
            parse: upTo('jobs', 0, 'jobs'),
            run: () => (commands.ask('city.report', { what: 'jobs' })?.lines ?? []).forEach((l) => terminal.print(l))
        },
        repair: {
            desc: 'put every broken thing in the city right',
            parse: upTo('repair', 0, 'repair'),
            run: () => {
                commands.dispatch('city.repair', {});
                terminal.print('everything is repaired.');
            }
        },
        map: {
            desc: 'the city as a system: streets, zones and where you are: map [exit]',
            parse: (args) => (args.length > 1 || (args[0] && args[0] !== 'exit') ? { ok: false, error: 'usage: map [exit]' } : ok(args)),
            run: ([arg]) => {
                if (arg) commands.dispatch('map.close', {});
                else if (!commands.dispatch('map.open', {})) terminal.print('the map is already open.');
                else terminal.print("the map is open. 'map exit' closes it.");
            }
        },
        blackout: {
            desc: 'the last fight: blackout [exit]',
            parse: (args) => (args.length > 1 || (args[0] && args[0] !== 'exit') ? { ok: false, error: 'usage: blackout [exit]' } : ok(args)),
            run: ([arg]) => {
                if (arg) {
                    if (blackout.open) commands.dispatch('stage.leave', {});
                    terminal.print('you step back from the fight.');
                    return;
                }
                if (!commands.dispatch('stage.blackout', { held: inventory.held() })) {
                    terminal.error('blackout: not now');
                    return;
                }
                const missing = blackout.missing.length;
                terminal.print(
                    missing
                        ? `entering the blackout without ${missing} of ${REWARDS.length} rewards. ('blackout exit' leaves)`
                        : "entering the blackout fully equipped. ('blackout exit' leaves)"
                );
                if (host.location !== HUB_ID) terminal.print('your place is kept while you fight.');
            }
        }
    };
};
