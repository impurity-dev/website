import { describe, expect, it, vi } from 'vitest';
// @ts-expect-error a plain script with no types
import { afterEdit, onStop, target } from './agent-check.mjs';

const edit = (file_path: string) => ({ tool_input: { file_path } });
const root = '/repo';

describe('agent-check: after an edit', () => {
    it('ignores a file the lint does not cover, and an input with no path', () => {
        const run = vi.fn();
        for (const path of ['/repo/README.md', '/repo/docs/a.ts', '/repo/src/a.json', '/elsewhere/src/a.ts'])
            expect(afterEdit(edit(path), run, root)).toEqual({ code: 0, message: '' });
        expect(afterEdit({}, run, root).code).toBe(0);
        expect(run).not.toHaveBeenCalled();
    });

    it('lets a clean file go, checking only that file', () => {
        const run = vi.fn(() => ({ status: 0, output: '' }));
        expect(afterEdit(edit('/repo/src/lib/a.ts'), run, root).code).toBe(0);
        expect(run).toHaveBeenCalledWith('pnpm', ['exec', 'eslint', '--no-warn-ignored', 'src/lib/a.ts']);
    });

    it('sends a finding back to the agent with exit 2', () => {
        const run = () => ({ status: 1, output: '3:1 error no-undef' });
        const { code, message } = afterEdit(edit('/repo/e2e/a.svelte'), run, root);
        expect(code).toBe(2);
        expect(message).toContain('e2e/a.svelte');
        expect(message).toContain('no-undef');
    });

    it('finds the path whether it is absolute or relative', () => {
        expect(target(edit('src/a.ts'), root)).toBe('src/a.ts');
        expect(target(edit('/repo/src/a.ts'), root)).toBe('src/a.ts');
    });
});

describe('agent-check: on stop', () => {
    it('blocks while the types or the changed tests fail, naming which', () => {
        expect(onStop({}, (_c: string, args: string[]) => ({ status: args[0] === 'check' ? 1 : 0, output: 'type error' }))).toMatchObject({
            code: 2,
            message: expect.stringContaining('pnpm check')
        });
        expect(onStop({}, (_c: string, args: string[]) => ({ status: args[0] === 'test:changed' ? 1 : 0, output: 'red' }))).toMatchObject({
            code: 2,
            message: expect.stringContaining('test:changed')
        });
    });

    it('lets go when both pass, and never blocks twice in a row', () => {
        expect(onStop({}, () => ({ status: 0, output: '' })).code).toBe(0);
        const run = vi.fn(() => ({ status: 1, output: 'x' }));
        expect(onStop({ stop_hook_active: true }, run).code).toBe(0);
        expect(run).not.toHaveBeenCalled();
    });
});
