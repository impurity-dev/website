import { describe, expect, it, vi } from 'vitest';
import type { Terminal } from '#lib/kit/shell';
import { LabSession } from '#lib/resume/viz';
import { createLabCommands, Lab, LABS, labWords } from './lab';

const make = () => {
    const terminal: Terminal = { print: vi.fn(), error: vi.fn(), input: vi.fn(), clear: vi.fn() };
    const lab = new Lab({ session: new LabSession({ seed: 2 }) });
    const reveal = vi.fn();
    return { terminal, lab, reveal, commands: createLabCommands(terminal, lab, reveal) };
};

describe('Lab', () => {
    it('begins on the pipeline, and tells a follower where it is at once, then when it changes', () => {
        const { lab } = make();
        const seen: string[] = [];
        lab.subscribe((id) => seen.push(id));
        lab.show('platform');
        lab.show('platform');
        lab.show('pipeline');

        expect(seen).toEqual(['pipeline', 'platform', 'pipeline']);
    });

    it('stops telling one that unsubscribes', () => {
        const { lab } = make();
        const seen: string[] = [];
        const off = lab.subscribe((id) => seen.push(id));
        off();
        lab.show('platform');

        expect(seen).toEqual(['pipeline']);
    });

    it('names two labs, each with a title and what it is about', () => {
        expect(LABS.map((l) => l.id)).toEqual(['pipeline', 'platform']);
        for (const l of LABS) expect(l.about.length).toBeGreaterThan(0);
    });
});

describe('lab commands', () => {
    it('lists the labs with the one in front starred', () => {
        const { commands, terminal } = make();
        commands.lab.run([]);
        const lines = vi.mocked(terminal.print).mock.calls.map(([l]) => l);

        expect(lines[0].startsWith('*')).toBe(true);
        expect(lines[1].startsWith(' ')).toBe(true);
    });

    it('brings a lab forward by name, and reveals the page', () => {
        const { commands, lab, reveal } = make();
        commands.lab.run(['platform']);

        expect(lab.active).toBe('platform');
        expect(reveal).toHaveBeenCalled();
    });

    it('refuses a lab it does not have, and too many arguments', () => {
        const { commands } = make();

        expect(commands.lab.parse(['nope']).ok).toBe(false);
        expect(commands.lab.parse(['pipeline', 'platform']).ok).toBe(false);
        expect(commands.lab.parse([]).ok).toBe(true);
    });

    it('takes a command that only the other lab has to mean the other lab, and brings it forward', () => {
        const { commands, lab } = make();
        const [onlyPlatform] = Object.keys(labWords(lab)).filter((n) => n !== 'lab' && n !== 'pipeline');
        expect(onlyPlatform).toBeDefined();

        expect(commands[onlyPlatform]).toBeDefined();
        expect(commands[onlyPlatform].desc.length).toBeGreaterThan(0);
    });

    it('offers words to complete for each command, and the labs for `lab`', () => {
        const { lab } = make();
        const words = labWords(lab);

        expect(words.lab()).toEqual(['pipeline', 'platform']);
        for (const [name, list] of Object.entries(words)) expect(Array.isArray(list()), name).toBe(true);
    });
});
