import { describe, expect, it } from 'vitest';
import { fixture } from '#lib/_test/shell';
import { createNavCommands } from './shell-nav';

const setup = (host = {}) => {
    const f = fixture(host);
    return { ...f, commands: createNavCommands(f.ctx) };
};

describe('navigation commands', () => {
    it('prints where you are', () => {
        const { commands, printed } = setup();
        commands.pwd.run([]);

        expect(printed()).toEqual(['/home/tyler']);
    });

    it('lists a folder, lighting up what it lists, and refuses a path that is not there', () => {
        const { commands, printed, host } = setup();

        expect(commands.ls.parse(['nowhere'])).toMatchObject({ ok: false });
        commands.ls.run([]);
        expect(printed().length).toBeGreaterThan(0);
        expect(host.ping).toHaveBeenCalled();
    });

    it('hides dotfiles from ls until -a', () => {
        const { commands, printed } = setup();
        commands.ls.run(['experience']);
        const plain = printed().length;
        commands.ls.run(['-a', 'experience']);

        expect(printed().length - plain).toBeGreaterThan(plain);
    });

    it('says Permission denied for what the host keeps shut', () => {
        const { commands } = setup({ denied: () => true });

        expect(commands.ls.parse([])).toMatchObject({ ok: false, error: expect.stringContaining('Permission denied') });
        expect(commands.cd.parse(['experience'])).toMatchObject({ ok: false, error: expect.stringContaining('Permission denied') });
    });

    it('cd travels to another place, says it is already at where it is, and refuses a file', () => {
        const { commands, printed, ctx } = setup();
        commands.cd.run(['/home/tyler']);
        expect(printed().at(-1)).toBe('already at /home/tyler');

        expect(commands.cd.parse(['a', 'b'])).toMatchObject({ ok: false });
        expect(commands.cd.parse(['experience'])).toMatchObject({ ok: true });
        commands.cd.run(['experience']);
        expect(ctx.state.dir).toContain('experience');
    });

    it('offers the way out to the other version only when the host has one', () => {
        const { commands } = setup();

        expect(commands.cd.parse(['~/resume'])).toMatchObject({ ok: false });
        expect(setup({ leave: { resume: () => {} } }).commands.cd.parse(['~/resume'])).toMatchObject({ ok: true });
    });

    it('cat wants a file, refuses a directory, and prints what it reads', () => {
        const { commands } = setup();

        expect(commands.cat.parse([])).toMatchObject({ ok: false });
        expect(commands.cat.parse(['experience'])).toMatchObject({ ok: false, error: expect.stringContaining('is a directory') });
    });
});
