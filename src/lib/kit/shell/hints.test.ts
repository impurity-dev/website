import { describe, expect, it } from 'vitest';
import { complete } from '#lib/content/fs';
import { ALWAYS, availableCommands, hintFor, type HintSource } from './hints';

const commands = {
    cd: { desc: 'travel: cd <path>' },
    cat: { desc: 'read: cat <file>' },
    clear: { desc: 'clear the screen' },
    theme: { desc: 'change colours: theme [name]' }
};
const source: HintSource = {
    commands,
    complete: (line) => complete(line, '/home/tyler', Object.keys(commands)),
    words: { theme: () => ['matrix', 'nord'] },
    idle: "try 'help'"
};
const hint = (line: string) => hintFor(line, source);

describe('hintFor', () => {
    it('invites a first command while nothing is typed', () => {
        expect(hint('')).toEqual({ ghost: "try 'help'", about: undefined, options: [] });
    });

    it('finishes a command name and says what it does, listing the others it could be', () => {
        expect(hint('ca')).toEqual({ ghost: 't', about: 'read: cat <file>', options: [] });
        const c = hint('c');
        expect(c.ghost).toBe('d');
        expect(c.options).toEqual(['cd', 'cat', 'clear']);
    });

    it('keeps a finished command as it is', () => {
        expect(hint('cd').ghost).toBe('');
        expect(hint('cd').about).toContain('travel');
    });

    it('completes paths for arguments', () => {
        expect(hint('cd exp').ghost).toBe('erience/');
        expect(hint('cd experience/lib').options.length).toBeGreaterThan(1);
    });

    it('offers a command’s own words where it has them', () => {
        expect(hint('theme ').options).toEqual(['matrix', 'nord']);
        expect(hint('theme no').ghost).toBe('rd');
    });

    it('says when there is no such command', () => {
        expect(hint('dance').about).toContain('no such command');
        expect(hint('constructor x').about).toContain('no such command');
    });
});

describe('availableCommands', () => {
    it('offers everything while no place is explored', () => {
        expect(Object.keys(availableCommands(commands, undefined))).toEqual(Object.keys(commands));
    });

    it('offers only the words of the place explored, and the ones that never lock', () => {
        const all = { ...commands, ...Object.fromEntries(ALWAYS.map((w) => [w, { desc: w }])) };
        const offered = Object.keys(availableCommands(all, ['cd']));
        expect(offered).toEqual(expect.arrayContaining(['cd', ...ALWAYS]));
        expect(offered).not.toContain('cat');
        expect(offered).not.toContain('theme');
    });
});
