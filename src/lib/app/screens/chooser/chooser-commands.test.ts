import { describe, expect, it } from 'vitest';
import type { Terminal } from '#lib/kit/shell';
import { CARDS, type CardName, type Chosen } from './cards';
import { completeLine, createChooserCommands } from './chooser-commands';

const setup = (answer: Chosen = 'going') => {
    const said: string[] = [];
    const errors: string[] = [];
    const chosen: CardName[] = [];
    const terminal: Terminal = {
        print: (line) => said.push(line),
        error: (line) => errors.push(line),
        input: () => {},
        clear: () => said.splice(0)
    };
    const commands = createChooserCommands(terminal, {
        choose: (card) => {
            chosen.push(card);
            return answer;
        }
    });
    const run = (line: string) => {
        const [name, ...args] = line.split(' ');
        const command = commands[name];
        const parsed = command.parse(args);
        if (parsed.ok) command.run(args);
        else errors.push(parsed.error);
    };
    return { said, errors, chosen, commands, run };
};

describe('the landing page terminal', () => {
    it('chooses the card each word stands for, as a click does', () => {
        const { chosen, run } = setup();
        for (const word of ['resume', 'read', 'cat resume']) run(word);
        for (const word of ['hack', 'connect']) run(word);
        run('roll');
        expect(chosen).toEqual(['plain', 'plain', 'plain', 'hack', 'hack', 'soon']);
    });

    it('says what came of choosing: going, still loading, or not built yet', () => {
        const going = setup('going');
        going.run('hack');
        expect(going.said).toEqual(['connecting…']);
        const loading = setup('loading');
        loading.run('hack');
        expect(loading.said.join(' ')).toMatch(/still checking/);
        expect(loading.said.join(' ')).toMatch(/'resume'/);
        const soon = setup('soon');
        soon.run('roll');
        expect(soon.said.join(' ')).toMatch(/coming soon/);
    });

    it('lists every card by the word that chooses it', () => {
        const { said, run } = setup();
        run('ls');
        expect(said).toHaveLength(CARDS.length);
        CARDS.forEach(({ command }, i) => expect(said[i]).toContain(command));
    });

    it('refuses a wrong argument without choosing anything', () => {
        const { chosen, errors, run } = setup();
        run('cat nothing');
        run('hack now');
        expect(chosen).toEqual([]);
        expect(errors).toHaveLength(2);
    });

    it('helps with every command, clears, and never needs a card to be ready', () => {
        const { said, commands, run } = setup('loading');
        run('help');
        for (const name of Object.keys(commands)) expect(said.join('\n')).toContain(name);
        run('clear');
        expect(said).toEqual([]);
    });
});

describe('completing a line on the landing page', () => {
    const names = ['resume', 'read', 'hack', 'help', 'cat', 'ls', 'clear', 'connect', 'roll'];
    it('finishes a lone match and lists several', () => {
        expect(completeLine('hac', names)).toEqual({ line: 'hack ', options: [] });
        expect(completeLine('re', names).options).toEqual(['resume', 'read']);
        expect(completeLine('re', names).line).toBe('re');
        expect(completeLine('zzz', names)).toEqual({ line: 'zzz', options: [] });
    });
    it('offers the one word cat takes', () => {
        expect(completeLine('cat r', names)).toEqual({ line: 'cat resume', options: [] });
    });
});
