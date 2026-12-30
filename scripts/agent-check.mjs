/**
 * Claude Code hooks (`.claude/settings.json`): the checks run as an agent writes, not at commit.
 *   `node scripts/agent-check.mjs edit`  PostToolUse on Edit|Write|MultiEdit: eslint on the one file.
 *   `node scripts/agent-check.mjs stop`  Stop: `pnpm check` and `pnpm test:changed`.
 * The hook's JSON arrives on stdin. Exit 2 with the findings on stderr tells the agent to fix them;
 * exit 0 lets it go on. It never edits a file and never reads or sends anything off the machine.
 */
import { spawnSync } from 'node:child_process';
import { relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const CHECKED = /^(src|e2e)\/.+\.(ts|svelte)$/;

/** What the harness runs when a command is asked for: its status and what it printed. */
const shell = (command, args) => {
    const done = spawnSync(command, args, { encoding: 'utf8' });
    return { status: done.status ?? 1, output: `${done.stdout ?? ''}${done.stderr ?? ''}`.trim() };
};

/** The path to check, relative to `root`, or undefined for anything the lint does not cover. */
export const target = (input, root = process.cwd()) => {
    const path = input?.tool_input?.file_path;
    if (typeof path !== 'string') return undefined;
    const relativePath = relative(root, resolve(root, path));
    return CHECKED.test(relativePath) ? relativePath : undefined;
};

/** After an edit: eslint on the file. `run` is the shell, handed in so a test can stub it. */
export const afterEdit = (input, run = shell, root = process.cwd()) => {
    const file = target(input, root);
    if (!file) return { code: 0, message: '' };
    const { status, output } = run('pnpm', ['exec', 'eslint', '--no-warn-ignored', file]);
    return status === 0 ? { code: 0, message: '' } : { code: 2, message: `eslint found problems in ${file}; fix them now:\n${output}` };
};

/** When the agent tries to stop: the types and the tests of what changed must pass. Once only, so a failure it cannot fix never loops. */
export const onStop = (input, run = shell) => {
    if (input?.stop_hook_active) return { code: 0, message: '' };
    for (const args of [['check'], ['test:changed']]) {
        const { status, output } = run('pnpm', args);
        if (status !== 0) return { code: 2, message: `pnpm ${args[0]} fails; fix it, or say plainly that the work is not done:\n${output}` };
    }
    return { code: 0, message: '' };
};

const main = () => {
    const mode = process.argv[2];
    let text = '';
    process.stdin.on('data', (chunk) => (text += chunk));
    process.stdin.on('end', () => {
        let input;
        try {
            input = JSON.parse(text || '{}');
        } catch {
            console.error('agent-check: the hook input is not JSON; nothing checked');
            return;
        }
        const run = { edit: afterEdit, stop: onStop }[mode];
        if (!run) {
            console.error(`agent-check: unknown mode "${mode}"; nothing checked`);
            return;
        }
        const { code, message } = run(input);
        if (message) console.error(message);
        process.exit(code);
    });
};

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
