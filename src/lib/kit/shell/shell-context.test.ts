import { describe, expect, it, vi } from 'vitest';
import { fixture } from '#lib/_test/shell';
import { exitOf } from './shell-context';

describe('exitOf', () => {
    it('names the two ways out of home, and nothing else', () => {
        expect(exitOf('~/resume')).toBe('resume');
        expect(exitOf('~/hack/')).toBe('hack');
        expect(exitOf('~/resumes')).toBeUndefined();
        expect(exitOf(undefined)).toBeUndefined();
    });
});

describe('ShellContext', () => {
    it('resolves a path from where you stand, and home when none is given', () => {
        const { ctx } = fixture();

        expect(ctx.destination(undefined)).toBe(ctx.at('~'));
        expect(ctx.at('.')).toBe(ctx.state.dir);
    });

    it('shuts what the host says is denied, and nothing when it says nothing', () => {
        expect(fixture().ctx.shut('/home/tyler')).toBe(false);
        expect(fixture({ denied: (path) => path === '/x' }).ctx.shut('/x')).toBe(true);
    });

    it('is a sudoer unless the host says not', () => {
        expect(fixture().ctx.sudoer()).toBe(true);
        expect(fixture({ sudoer: false }).ctx.sudoer()).toBe(false);
    });

    it('does not run the machine for a host that has none', () => {
        const { ctx, errors } = fixture();
        ctx.machine('ls', '/etc');

        expect(errors()).toEqual(['ls: not now']);
    });

    it('prints what the machine of the city answers, its errors, and what it said', () => {
        const exec = vi.fn(() => ({ lines: ['a'], error: 'boom', said: ['b'] }));
        const { ctx, printed, errors } = fixture({ hub: { owns: () => true, exec } });
        ctx.machine('cat', '/etc/fstab');

        expect(printed()).toEqual(['a', 'b']);
        expect(errors()).toEqual(['boom']);
    });
});
