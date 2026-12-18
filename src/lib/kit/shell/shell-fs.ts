/**
 * The commands that explore the system. Each one reads the file system and, where it makes
 * sense, makes the world answer: what you list lights up, what you read opens, and a
 * process you kill is a drone falling out of the sky.
 *
 * The commands are in three files by what they touch: `shell-nav.ts` (the file system),
 * `shell-proc.ts` (processes), `shell-misc.ts` (sudo, man, open, history); `shell-context.ts`
 * holds what they share.
 */
import type { FsDir } from '#lib/content/fs';
import type { Command, Terminal } from './session';
import type { NavigationState } from './commands';
import { ShellContext, type SystemHost } from './shell-context';
import { createNavCommands } from './shell-nav';
import { createProcCommands } from './shell-proc';
import { createMiscCommands, createSudoCommand } from './shell-misc';

export { type SystemHost, type Takedowns } from './shell-context';

export const createFsCommands = (
    terminal: Terminal,
    navigate: (move: { from: string; to: string }) => void,
    state: NavigationState,
    host: SystemHost,
    root?: FsDir
): Record<string, Command> => {
    // eslint-disable-next-line no-restricted-syntax -- a create/serve function or static create makes the instance it returns
    const ctx = new ShellContext({ terminal, navigate, state, host, root });
    const misc = createMiscCommands(ctx);
    const commands: Record<string, Command> = {
        sudo: createSudoCommand(ctx, () => commands),
        ...createNavCommands(ctx),
        ...createProcCommands(ctx),
        man: misc.man,
        ...(misc.close && { close: misc.close }),
        open: misc.open,
        history: misc.history
    };
    return commands;
};
