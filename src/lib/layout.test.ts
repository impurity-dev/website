import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** The layout of `src/lib` (docs/features/layout.md): what a path says, held by the tree itself. */
const LIB = join(process.cwd(), 'src/lib');

const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);
        return entry.isDirectory() ? walk(path) : [path];
    });

const rel = (path: string) => path.slice(LIB.length + 1);
const all = walk(LIB).map(rel);

/** Code: `.ts` and `.svelte` that are not a test, a story, an exhibit or a declaration. */
const isSource = (file: string) => /\.(ts|svelte)$/.test(file) && !/\.(test|stories|exhibits)\.|\.exhibits\.|\.d\.ts$/.test(file) && !file.startsWith('_test/');
const source = all.filter(isSource);
const folderOf = (file: string) => file.split('/').slice(0, -1).join('/');

/** More source files than this in one folder means a sub-folder named for what the files do. */
const MAX_FILES = 12;
/** Folders still over the limit, with their size: every layout task shrinks this until it is empty (plan 02). */
const OVERSIZE: Record<string, number> = {};
/** File names several folders still share. Each is its own thing, so each is renamed (plan 02). */
const SHARED_NAMES: readonly string[] = [];
/** Folders whose stories and exhibits still sit beside their rules: each is moved into `_stories/` (plan 02). */
const LOOSE_STORIES: readonly string[] = [];
/** The same file in several folders is fine when it is the same role. */
const ROLE_NAMES = new Set(['index.ts', 'messages.ts', 'ui.ts', 'world.ts', 'serve.ts', 'stages.ts']);
/** Folder names that say nothing: a folder is named for what its files do. */
const VAGUE = new Set(['util', 'utils', 'misc', 'parts', 'helpers', 'helper', 'common', 'shared', 'stuff', 'lib', 'other', 'tmp', 'old']);

describe('the layout of src/lib', () => {
    it('has no folder over the file limit, but the ones still listed', () => {
        const counts = new Map<string, number>();
        for (const file of source) counts.set(folderOf(file), (counts.get(folderOf(file)) ?? 0) + 1);
        const over = Object.fromEntries([...counts].filter(([, n]) => n > MAX_FILES).sort());

        expect(over).toEqual(OVERSIZE);
    });

    it('gives each file name one meaning: a name in two folders is a role or is listed', () => {
        const where = new Map<string, string[]>();
        for (const file of source.filter((f) => !f.startsWith('_storybook/'))) {
            const name = basename(file);
            where.set(name, [...(where.get(name) ?? []), folderOf(file)]);
        }
        const shared = [...where].filter(([name, dirs]) => dirs.length > 1 && !ROLE_NAMES.has(name)).map(([name]) => name);

        expect(shared.sort()).toEqual([...SHARED_NAMES].sort());
    });

    it('names no folder util, misc, parts or the like', () => {
        const vague = [...new Set(all.flatMap((f) => f.split('/').slice(0, -1)))].filter((name) => VAGUE.has(name));

        expect(vague).toEqual([]);
    });

    it('keeps stories and exhibits in a `_stories` folder of the unit they show, never beside rules', () => {
        const loose = all.filter((f) => /\.stories\.svelte$|\.exhibits\./.test(f) && !f.includes('/_stories/') && !f.startsWith('_storybook/') && !f.startsWith('_test/'));

        expect([...new Set(loose.map(folderOf))].sort()).toEqual([...LOOSE_STORIES].sort());
    });
});

describe('the environment layer', () => {
    const LEVELS = ['base', 'compound', 'complex'] as const;
    const files = source.filter((f) => f.startsWith('environment/'));
    const imports = (file: string) => [...readFileSync(join(LIB, file), 'utf8').matchAll(/(?:from|import\()\s*'(#lib\/[^']+)'/g)].map((m) => m[1].slice('#lib/'.length));

    it('imports only core, engine and itself', () => {
        const wrong = files.flatMap((file) =>
            imports(file)
                .filter((spec) => !/^(core|engine|environment)\//.test(spec))
                .map((spec) => `${file} -> ${spec}`)
        );

        expect(wrong).toEqual([]);
    });

    it('imports down only: base < compound < complex, and no sibling kind folder', () => {
        const wrong = files.flatMap((file) => {
            const [, level, kind] = file.split('/');
            const at = LEVELS.indexOf(level as (typeof LEVELS)[number]);
            return imports(file)
                .filter((spec) => spec.startsWith('environment/'))
                .filter((spec) => {
                    const [, toLevel, toKind] = spec.split('/');
                    if (toLevel === 'control' || toLevel === undefined) return false;
                    const to = LEVELS.indexOf(toLevel as (typeof LEVELS)[number]);
                    if (to < 0) return false;
                    return to > at || (to === at && toKind !== kind);
                })
                .map((spec) => `${file} -> ${spec}`);
        });

        expect(wrong).toEqual([]);
    });

    it('lets `control` import nothing else of the layer', () => {
        const wrong = files
            .filter((f) => f.startsWith('environment/control/'))
            .flatMap((file) =>
                imports(file)
                    .filter((spec) => /^environment\/(base|compound|complex)\//.test(spec))
                    .map((spec) => `${file} -> ${spec}`)
            );

        expect(wrong).toEqual([]);
    });
});
