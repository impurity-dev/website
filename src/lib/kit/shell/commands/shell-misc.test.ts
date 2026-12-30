import { describe, expect, it } from 'vitest';
import { fixture } from '#lib/_test/shell';
import { MAN } from './shell-man';
import { createMiscCommands, SudoCommand } from './shell-misc';

describe('misc commands', () => {
    it('shows a man page, and refuses a command with none', () => {
        const f = fixture();
        const { man } = createMiscCommands(f.ctx);

        expect(man.parse(['nothing'])).toMatchObject({ ok: false });
        expect(man.parse(['ls', 'cd'])).toMatchObject({ ok: false });
        man.run(['ls']);
        expect(f.printed()).toEqual(MAN.ls);
    });

    it('prints what was typed, numbered', () => {
        const f = fixture();
        createMiscCommands(f.ctx).history.run([]);

        expect(f.printed()).toEqual(['   1  ls', '   2  cd experience']);
    });

    it('opens a link, and only a file that is one', () => {
        const f = fixture();
        const { open } = createMiscCommands(f.ctx);

        expect(open.parse(['nowhere'])).toMatchObject({ ok: false });
        expect(open.parse(['a', 'b'])).toMatchObject({ ok: false });
    });

    it('opens the log with no argument only where there is one', () => {
        const without = createMiscCommands(fixture().ctx);
        const log = fixture({ log: () => {} });

        expect(without.open.parse([])).toMatchObject({ ok: false });
        expect(createMiscCommands(log.ctx).open.parse([])).toMatchObject({ ok: true });
    });
});

describe('sudo', () => {
    it('runs another command as root, and only for the length of it', () => {
        const f = fixture();
        let seen = false;
        const commands = { echo: { desc: '', parse: (a: string[]) => ({ ok: true as const, args: a }), run: () => void (seen = f.ctx.asRoot) } };
        const sudo = new SudoCommand({ ctx: f.ctx, commands });
        sudo.run(['echo']);

        expect(seen).toBe(true);
        expect(f.ctx.asRoot).toBe(false);
    });

    it('refuses what is not a command, and itself', () => {
        const f = fixture();
        const sudo = new SudoCommand({ ctx: f.ctx, commands: {} });

        expect(sudo.parse([])).toMatchObject({ ok: false });
        expect(sudo.parse(['ghost'])).toMatchObject({ ok: false });
        expect(sudo.parse(['sudo'])).toMatchObject({ ok: false });
    });

    it('is refused until the grant is held, with a hint', () => {
        const f = fixture({ sudoer: false });
        new SudoCommand({ ctx: f.ctx, commands: {} }).run(['x']);

        expect(f.errors()).toHaveLength(1);
        expect(f.printed()).toHaveLength(1);
    });
});
