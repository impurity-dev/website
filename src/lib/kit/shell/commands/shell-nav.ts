/** The commands that move about and read the file system: pwd ls cd cat tree find grep. */
import { childPath, isHidden, parentPath, realmOf, type FsDir } from '#lib/content/fs';
import { locationPath } from '#lib/content/locations';
import type { Command } from '#lib/kit/shell/session';
import { fail, flags, ok } from '#lib/kit/shell/result';
import { exitOf, type ShellContext } from '#lib/kit/shell/shell-context';

/** Most lines `grep` prints. */
const GREP_LIMIT = 24;

export const createNavCommands = (ctx: ShellContext): Record<string, Command> => {
    const { terminal, state, host, navigate, at, find, expand, entry, destination, shut, walkable, machine } = ctx;
    return {
        pwd: {
            desc: 'print where you are',
            parse: ok,
            run: () => terminal.print(state.dir)
        },
        ls: {
            desc: 'list: ls [-a] [path]',
            parse: (args) => {
                const { rest } = flags(args);
                if (rest.length > 1) return fail('ls: one path at a time');
                if (rest[0] && host.hub?.owns(rest[0])) return ok(args);
                if (rest[0] && !find(at(rest[0]))) return fail(`ls: ${rest[0]}: no such file or directory`);
                const path = rest[0] ? at(rest[0]) : state.dir;
                if (shut(path)) return fail(`ls: cannot open directory '${rest[0] ?? path}': Permission denied`);
                return ok(args);
            },
            run: (args) => {
                const { flags: f, rest } = flags(args);
                if (rest[0] && host.hub?.owns(rest[0])) return machine('ls', rest[0], f.includes('l'));
                const path = rest[0] ? at(rest[0]) : state.dir;
                const node = find(path)!;
                if (node.kind === 'file') {
                    terminal.print(node.name);
                    return;
                }
                const shown = node.children.filter((c) => f.includes('a') || !isHidden(c.name));
                for (const child of shown) terminal.print(entry(child, childPath(path, child.name)));
                if (!shown.length) terminal.print('(empty)');
                host.ping(shown.map((c) => childPath(path, c.name)));
            }
        },
        cd: {
            desc: 'travel: cd <path> | cd ..',
            parse: (args) => {
                if (args.length > 1) return fail('cd: too many arguments');
                const way = exitOf(args[0]);
                if (way)
                    return host.leave?.[way]
                        ? ok(args)
                        : fail(way === 'hack' ? 'cd: ~/hack: you are already in the interactive version' : 'cd: ~/resume: you are already on the plain résumé');
                const node = find(destination(args[0]));
                if (!node) return fail(`cd: ${args[0]}: no such file or directory (try 'ls')`);
                if (node.kind === 'file') return fail(`cd: ${args[0]}: not a directory (try 'cat')`);
                if (shut(destination(args[0]))) return fail(`bash: cd: ${args[0]}: Permission denied`);
                return ok(args);
            },
            run: ([arg]) => {
                const way = exitOf(arg);
                if (way) return host.leave![way]!();
                const path = destination(arg);
                if (path === state.dir) {
                    terminal.print(`already at ${path}`);
                    return;
                }
                const from = state.cwd;
                const to = realmOf(path);
                state.dir = path;
                if (to !== from) {
                    state.cwd = to;
                    terminal.print(`routing ${locationPath(from)} -> ${locationPath(to)} ...`);
                    navigate({ from, to });
                }
                host.show(path);
                // inside a place, say what is here so there is always a next step
                const folder = find(path) as FsDir;
                if (path.split('/').length > 2) {
                    const names = folder.children.filter((c) => !isHidden(c.name)).map((c) => c.name);
                    terminal.print(`${path}: ${names.join('  ')}`);
                }
            }
        },
        cat: {
            desc: 'read: cat <file>',
            parse: (args) => {
                if (!args.length) return fail('usage: cat <file> ...');
                if (args.every((arg) => host.hub?.owns(arg))) return ok(args);
                for (const arg of args) {
                    const matches = expand(arg);
                    if (!matches.length || !find(matches[0])) return fail(`cat: ${arg}: no such file`);
                    if (matches.some((m) => find(m)!.kind === 'dir')) return fail(`cat: ${arg}: is a directory (try 'ls')`);
                    if (matches.some(shut)) return fail(`cat: ${arg}: Permission denied`);
                }
                return ok(args);
            },
            run: (args) => {
                if (args.every((arg) => host.hub?.owns(arg))) return args.forEach((a) => machine('cat', a));
                const paths = args.flatMap(expand);
                for (const path of paths) {
                    if (paths.length > 1) terminal.print(`==> ${path} <==`);
                    const node = find(path)!;
                    if (node.kind === 'file') node.lines.forEach((line) => terminal.print(line));
                }
                const here = paths.filter((p) => realmOf(p) === state.cwd);
                if (here.length) host.read?.(here);
                // one record opens; several just light up
                if (here.length === 1 && paths.length === 1) host.show(parentPath(here[0]), here[0]);
                else if (here.length) host.ping(here);
            }
        },
        tree: {
            desc: 'draw what is below: tree [path]',
            parse: (args) => {
                const { rest } = flags(args);
                if (rest.length > 1) return fail('tree: one path at a time');
                if (rest[0] && find(at(rest[0]))?.kind !== 'dir') return fail(`tree: ${rest[0]}: not a directory`);
                if (shut(rest[0] ? at(rest[0]) : state.dir)) return fail(`tree: ${rest[0] ?? state.dir}: Permission denied`);
                return ok(args);
            },
            run: (args) => {
                const { flags: f, rest } = flags(args);
                const path = rest[0] ? at(rest[0]) : state.dir;
                terminal.print(path);
                const draw = (folder: FsDir, here: string, indent: string) => {
                    const shown = folder.children.filter((c) => f.includes('a') || !isHidden(c.name));
                    shown.forEach((child, i) => {
                        const last = i === shown.length - 1;
                        const at = childPath(here, child.name);
                        const closed = child.kind === 'dir' && shut(at);
                        terminal.print(`${indent}${last ? '└─ ' : '├─ '}${child.name}${child.kind === 'dir' ? '/' : ''}${closed ? '  [error opening dir]' : ''}`);
                        if (child.kind === 'dir' && !closed) draw(child, at, `${indent}${last ? '   ' : '│  '}`);
                    });
                };
                draw(find(path) as FsDir, path, '');
            }
        },
        find: {
            desc: 'search names: find <name>',
            parse: (args) => (args.length === 1 ? ok(args) : fail('usage: find <name>')),
            run: ([wanted]) => {
                const needle = wanted.toLowerCase().replace(/\*/g, '');
                const matches = walkable('/', true, (closed) => terminal.print(`find: '${closed}': Permission denied`)).filter(({ node }) =>
                    node.name.toLowerCase().includes(needle)
                );
                matches.forEach(({ path, node }) => terminal.print(node.kind === 'dir' ? `${path}/` : path));
                if (!matches.length) terminal.print('nothing by that name');
                host.ping(matches.map((m) => m.path));
            }
        },
        grep: {
            desc: 'search inside: grep <text> [path]',
            parse: (args) => {
                const { rest } = flags(args);
                if (!rest.length) return fail('usage: grep <text> [path]');
                const where = rest.length > 1 ? rest.at(-1)! : undefined;
                if (where && !find(at(where))) return fail(`grep: ${where}: no such directory`);
                if (shut(where ? at(where) : state.dir)) return fail(`grep: ${where ?? state.dir}: Permission denied`);
                return ok(args);
            },
            run: (args) => {
                const { rest } = flags(args);
                const where = rest.length > 1 ? at(rest.at(-1)!) : state.dir;
                const needle = (rest.length > 1 ? rest.slice(0, -1) : rest)
                    .join(' ')
                    .replace(/^["']|["']$/g, '')
                    .toLowerCase();
                const node = find(where)!;
                const files = node.kind === 'file' ? [{ path: where, node }] : walkable(where, false, (closed) => terminal.print(`grep: ${closed}: Permission denied`));
                const hits = files.flatMap(({ path, node: f }) =>
                    f.kind === 'file' ? f.lines.filter((l) => l.toLowerCase().includes(needle)).map((line) => ({ path, line })) : []
                );
                hits.slice(0, GREP_LIMIT).forEach(({ path, line }) => terminal.print(`${path}: ${line}`));
                if (hits.length > GREP_LIMIT) terminal.print(`... and ${hits.length - GREP_LIMIT} more`);
                if (!hits.length) terminal.print(`no matches under ${where}`);
                host.ping([...new Set(hits.map((h) => h.path))]);
            }
        }
    };
};
