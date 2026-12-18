/**
 * The landing page's shell: a few commands that choose a card, as a click does. The page decides
 * what choosing means (`host.choose`); these only say which card a word stands for and what to
 * tell the visitor. Nothing here can lock anything: the résumé card always works.
 */
import type { Command, Terminal } from '#lib/kit/shell';
import { CARDS, type CardName, type Chosen } from './cards';

export type ChooserHost = {
    choose: (card: CardName) => Chosen;
};

export const WELCOME = ["type 'resume' to read the résumé, or 'hack' to explore it as a terminal world. 'help' lists more."];

const none = (name: string) => (args: string[]) => (args.length ? { ok: false as const, error: `${name}: takes no arguments` } : { ok: true as const, args });

export const createChooserCommands = (terminal: Terminal, host: ChooserHost): Record<string, Command> => {
    /** Choose a card, and say what came of it. */
    const choose = (card: CardName) => {
        const chosen = host.choose(card);
        if (chosen === 'going') {
            terminal.print(card === 'plain' ? 'opening the résumé…' : 'connecting…');
        } else if (chosen === 'loading') {
            terminal.print("still checking this machine for the 3D version: try again in a moment, or 'resume' now.");
        } else {
            terminal.print('Recruiters & Résumés is coming soon.');
        }
    };
    const pick = (name: string, card: CardName, desc: string): [string, Command] => [name, { desc, parse: none(name), run: () => choose(card) }];
    const commands: Record<string, Command> = Object.fromEntries([
        pick('resume', 'plain', 'read the résumé (the plain page)'),
        pick('read', 'plain', 'same as resume'),
        pick('hack', 'hack', 'explore the résumé as a terminal world'),
        pick('connect', 'hack', 'same as hack'),
        pick('roll', 'soon', 'Recruiters & Résumés (coming soon)')
    ]);
    commands.cat = {
        desc: 'cat resume: read the résumé',
        parse: (args) => (args.length === 1 && args[0] === 'resume' ? { ok: true, args } : { ok: false, error: "cat: try 'cat resume'" }),
        run: () => choose('plain')
    };
    commands.ls = {
        desc: 'list what you can choose',
        parse: none('ls'),
        run: () => CARDS.forEach(({ command, listing }) => terminal.print(`${command.padEnd(8)} ${listing}`))
    };
    commands.clear = {
        desc: 'clear the screen',
        parse: none('clear'),
        run: () => terminal.clear()
    };
    commands.help = {
        desc: 'what you can type',
        parse: none('help'),
        run: () => {
            for (const [name, { desc }] of Object.entries(commands)) {
                terminal.print(`${name.padEnd(8)} ${desc}`);
            }
        }
    };
    return commands;
};

/** Tab on the landing page: finish a command name, or the one word `cat` takes. */
export const completeLine = (line: string, commands: readonly string[]): { line: string; options: string[] } => {
    const at = line.lastIndexOf(' ') + 1;
    const word = line.slice(at);
    const names = at === 0 ? commands : line.startsWith('cat ') ? ['resume'] : [];
    const matches = names.filter((name) => name.startsWith(word));
    if (!matches.length) return { line, options: [] };
    let shared = matches[0];
    for (const name of matches) while (!name.startsWith(shared)) shared = shared.slice(0, -1);
    const head = line.slice(0, at);
    return matches.length === 1 ? { line: `${head}${shared}${at === 0 ? ' ' : ''}`, options: [] } : { line: head + shared, options: matches };
};
