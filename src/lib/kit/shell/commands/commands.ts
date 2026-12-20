import { getLocation, HUB_ID, locationDetails, locationPath } from '#lib/content/locations';
import { isHidden, jobSlugs, lookup, sectionPath } from '#lib/content/fs';
import { RESUME } from '#lib/content/resume';
import type { Command, Terminal } from '#lib/kit/shell/session';
import { createFsCommands, type SystemHost } from './shell-fs';
import { DEFAULT_THEME, findTheme, THEMES, type TerminalTheme } from '#lib/kit/shell/themes/themes';
import { ok } from '#lib/kit/shell/result';

export type NavigationState = {
    /** Location id the user is at (or flying to). */
    cwd: string;
    /** The directory the shell is in, inside that location. */
    dir: string;
};

/** What the shell needs from the UI around it. */
export type ShellHost = SystemHost & {
    alias: string;
    /** Runs the identity scan; resolves once it has finished. */
    verify: () => Promise<unknown>;
    readonly theme: TerminalTheme;
    setTheme: (theme: TerminalTheme) => void;
    /** Signal integrity and whether ghost mode is on. */
    readonly vitals: { integrity: number; maxIntegrity: number; ghost: boolean };
    setGhost: (ghost: boolean) => void;
    /** Play the arrival cinematic again. */
    intro: () => void;
    readonly sound: { muted: boolean; volume: number };
    setSound: (changes: { muted?: boolean; volume?: number }) => void;
    /** What `settings reset` puts the volume back to. */
    defaultVolume: number;
    /** Leave for the plain résumé page. */
    resume: () => void;
    /** Ask the visitor to confirm something before it is done (see `Confirm`). */
    confirm: (question: string, yes: () => void) => void;
};

/** Which command owns each thing `settings` can change. */
const SETTING_COMMANDS: Record<string, 'theme' | 'volume' | 'audio'> = Object.assign(Object.create(null), { theme: 'theme', volume: 'volume', sound: 'audio' });

/**
 * The shell's built-in commands. `cd` updates `state.cwd` and asks the world to
 * `navigate` (the viewport flies the camera there).
 */
export const createCommands = (terminal: Terminal, navigate: (move: { from: string; to: string }) => void, state: NavigationState, host: ShellHost): Record<string, Command> => {
    /** The way out to the plain résumé: `resume`, and `cd ~/resume`. It asks first. */
    const leaveForResume = () =>
        host.confirm('leave this terminal for the plain résumé page?', () => {
            terminal.print('opening the plain resume ...');
            host.resume();
        });
    const commands: Record<string, Command> = {
        help: {
            desc: 'list commands',
            parse: ok,
            run: () => Object.entries(commands).forEach(([name, { desc }]) => terminal.print(`${name.padEnd(8)} - ${desc}`))
        },
        clear: {
            desc: 'clear the screen',
            parse: ok,
            run: () => terminal.clear()
        },
        echo: {
            desc: 'echo text',
            parse: ok,
            run: (args) => terminal.print(args.join(' '))
        },
        whoami: {
            desc: 'print your alias',
            parse: ok,
            run: () => terminal.print(host.alias)
        },
        verify: {
            desc: 're-run the identity scan',
            parse: ok,
            run: () => {
                terminal.print('verification requested ...');
                host.verify().then(() => terminal.print(`identity confirmed: ${host.alias}`));
            }
        },
        theme: {
            desc: 'change colours: theme [name]',
            parse: (args) => {
                if (args.length > 1) return { ok: false, error: 'theme: too many arguments' };
                if (args[0] && !findTheme(args[0])) {
                    return { ok: false, error: `theme: unknown theme: ${args[0]} (try 'theme')` };
                }
                return ok(args);
            },
            run: ([arg]) => {
                const next = findTheme(arg);
                if (next) {
                    host.setTheme(next);
                    terminal.print(`theme set to ${next.name}`);
                    return;
                }
                for (const { id, name } of THEMES) {
                    const active = id === host.theme.id ? ' <' : '';
                    terminal.print(`${id.padEnd(21)} ${name}${active}`);
                }
                terminal.print('usage: theme <name>');
            }
        },
        status: {
            desc: 'signal integrity',
            parse: ok,
            run: () => {
                const { integrity, maxIntegrity, ghost } = host.vitals;
                terminal.print(`signal integrity ... ${Math.round(integrity)}/${maxIntegrity}`);
                terminal.print(`ghost mode ......... ${ghost ? 'on' : 'off'}`);
            }
        },
        ghost: {
            desc: 'hide for good: toggles challenges and damage',
            parse: ok,
            run: () => {
                const ghost = !host.vitals.ghost;
                host.setGhost(ghost);
                terminal.print(ghost ? 'ghost mode on: it cannot catch you. no challenges, no damage.' : 'ghost mode off: it can see you again.');
            }
        },
        intro: {
            desc: 'replay the arrival',
            parse: ok,
            run: () => {
                if (state.cwd !== HUB_ID) {
                    terminal.error("intro: only from the hub (try 'cd ..')");
                    return;
                }
                host.intro();
            }
        },
        audio: {
            desc: 'sound: audio [on|off|0-100]',
            parse: (args) => {
                const [arg] = args;
                const level = /^\d{1,3}$/.test(arg ?? '') && Number(arg) <= 100;
                if (args.length > 1 || (arg && arg !== 'on' && arg !== 'off' && !level)) return { ok: false, error: 'usage: audio [on|off|0-100]' };
                return ok(args);
            },
            run: ([arg]) => {
                if (arg === 'on' || arg === 'off') host.setSound({ muted: arg === 'off' });
                else if (arg) host.setSound({ muted: false, volume: Number(arg) / 100 });
                const { muted, volume } = host.sound;
                terminal.print(`audio ${muted ? 'off' : 'on'} .... volume ${Math.round(volume * 100)}`);
            }
        },
        volume: {
            desc: 'how loud: volume [0-100|up|down]',
            parse: (args) => {
                const [arg] = args;
                const level = /^\d{1,3}$/.test(arg ?? '') && Number(arg) <= 100;
                if (args.length > 1 || (arg && arg !== 'up' && arg !== 'down' && !level)) return { ok: false, error: 'usage: volume [0-100|up|down]' };
                return ok(args);
            },
            run: ([arg]) => {
                const now = Math.round(host.sound.volume * 100);
                if (arg) {
                    const next = arg === 'up' ? now + 10 : arg === 'down' ? now - 10 : Number(arg);
                    host.setSound({ muted: false, volume: Math.min(100, Math.max(0, next)) / 100 });
                }
                const level = Math.round(host.sound.volume * 100);
                const bars = Math.round(level / 5);
                terminal.print(`volume [${'#'.repeat(bars)}${'-'.repeat(20 - bars)}] ${level}${host.sound.muted ? ' (sound off)' : ''}`);
            }
        },
        settings: {
            desc: 'view or change: settings [theme|volume|sound|reset] [value]',
            parse: (args) => {
                const [key, ...rest] = args;
                if (!key) return ok(args);
                if (key === 'reset' || key === 'themes') {
                    return rest.length ? { ok: false, error: `usage: settings ${key}` } : ok(args);
                }
                const target = SETTING_COMMANDS[key];
                if (!target) {
                    return {
                        ok: false,
                        error: `settings: unknown setting: ${key} (try 'settings')`
                    };
                }
                // the command that owns the setting checks its value
                const parsed = commands[target].parse(rest);
                return parsed.ok ? ok(args) : parsed;
            },
            run: ([key, ...rest]) => {
                if (key === 'reset') {
                    host.setTheme(DEFAULT_THEME);
                    host.setSound({ muted: false, volume: host.defaultVolume });
                    terminal.print('settings restored: nexus theme, sound on');
                } else if (key === 'themes') {
                    commands.theme.run([]);
                } else if (key) {
                    commands[SETTING_COMMANDS[key]].run(rest);
                } else {
                    const { muted, volume } = host.sound;
                    [
                        `theme ... ${host.theme.id}  (${host.theme.name})`,
                        `sound ... ${muted ? 'off' : 'on'}`,
                        `volume .. ${Math.round(volume * 100)}`,
                        `ghost ... ${host.vitals.ghost ? 'on' : 'off'}`,
                        '',
                        'settings theme <name>     colours of the terminal',
                        'settings themes           list every theme',
                        'settings volume <0-100>   or: up, down',
                        'settings sound on|off',
                        'settings reset            back to the defaults',
                        "'ghost' stops the Watcher in the Rain challenging you"
                    ].forEach((line) => terminal.print(line));
                }
            }
        },
        resume: {
            desc: 'leave for the plain resume page (asks first): also cd ~/resume',
            parse: ok,
            run: leaveForResume
        },
        ...createFsCommands(terminal, navigate, state, {
            ...host,
            leave: { resume: leaveForResume }
        })
    };
    return commands;
};

/** What a place says for itself on arrival: what is in it, and how to read it. */
const explorable = (id: string): string[] | undefined => {
    const folder = lookup(sectionPath(id));
    if (id === HUB_ID || folder?.kind !== 'dir') return undefined;
    const shown = folder.children.filter((c) => !isHidden(c.name));
    const width = Math.max(...shown.map((c) => c.name.length)) + 3;
    const listing =
        id === 'experience'
            ? RESUME.experience.map((job, i) => {
                  const name = `${jobSlugs(RESUME.experience)[i]}/`;
                  return `${name.padEnd(width)} ${job.role}  (${job.period})`;
              })
            : shown.map((c) => `${c.name}${c.kind === 'dir' ? '/' : ''}`);
    return [...facts(id), ...listing, HOW_TO[id], "also: ls -a, tree, grep, sudo ps aux ('man' explains). cd .. leaves."];
};

/** What no visitor should have to go looking for. */
const facts = (id: string): string[] => {
    if (id === 'about') {
        const { name, headline, focus } = RESUME.profile;
        return [name, `${headline} // ${focus}`, ''];
    }
    if (id === 'contact') return [...RESUME.contact.map((c) => `${c.label}: ${c.value}`), ''];
    return [];
};

/** The quickest way to read everything in each place. */
const HOW_TO: Record<string, string> = {
    about: 'cat a record to read it, or all of them: cat *',
    experience: 'cd into a vault, or read every job at once: cat */highlights.log',
    projects: 'cd into a bay, or read every project at once: cat */README.md',
    skills: 'cat a pod to read it, or all of them: cat *',
    contact: 'cat the beacon to read it, open it to follow the link: open linkedin.url'
};

/** Lines the terminal prints when the camera lands somewhere. */
export const arrivalLines = (id: string): string[] => {
    const location = getLocation(id);
    if (!location) return [];
    return [`[ ${locationPath(id)} ] ${location.title} // ${location.tagline}`, ...(explorable(id) ?? locationDetails(id)).map((line) => `  ${line}`)];
};
