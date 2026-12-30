import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** What an agent reads is held to its own limits (docs/features/testing.md): a size budget, and no reference to what is gone. */
const ROOT = process.cwd();
const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        if (['node_modules', '.git', '.svelte-kit', 'build', 'reports', 'test-results'].includes(entry.name)) return [];
        const path = join(dir, entry.name);
        return entry.isDirectory() ? walk(path) : [path];
    });
const lines = (path: string) => readFileSync(join(ROOT, path), 'utf8').split('\n').length - 1;
const inDir = (dir: string) => readdirSync(join(ROOT, dir)).filter((f) => f.endsWith('.md'));

const FEATURE_MAX = 200;
const AGENTS_MAX = 150;
const PLAN_MAX = 500;
/** Feature docs still over their limit, with their size: it may only shrink. */
const OVER: Record<string, number> = {};

describe('the size of the docs', () => {
    it('keeps AGENTS.md within its cap', () => {
        expect(lines('AGENTS.md')).toBeLessThanOrEqual(AGENTS_MAX);
    });

    it('keeps each plan within its cap', () => {
        const long = inDir('docs/plan').filter((f) => lines(`docs/plan/${f}`) > PLAN_MAX);
        expect(long).toEqual([]);
    });

    it('keeps each feature doc within its cap, but the ones still listed, which only shrink', () => {
        const over = Object.fromEntries(
            inDir('docs/features')
                .map((f) => [f, lines(`docs/features/${f}`)] as const)
                .filter(([, n]) => n > FEATURE_MAX)
                .sort()
        );
        expect(over).toEqual(OVER);
    });
});

const DOCS = ['AGENTS.md', ...walk(join(ROOT, 'docs')).map((p) => p.slice(ROOT.length + 1)), ...walk(join(ROOT, '.claude')).map((p) => p.slice(ROOT.length + 1))].filter((p) =>
    p.endsWith('.md')
);
const everything = walk(ROOT).map((p) => p.slice(ROOT.length + 1));
const names = new Set(everything.map((p) => basename(p)));
const openPlans = new Set(inDir('docs/plan').map((f) => f.slice(0, 2)));

/** A backticked path under a top folder, without a line number, a glob, a placeholder or a suffix of prose. */
const pathsIn = (text: string) =>
    [...text.matchAll(/`((?:src|docs|scripts|\.claude|e2e)\/[A-Za-z0-9_./@$-]+)`/g)].map((m) => m[1].replace(/[.,:;]+$/, '')).filter((p) => !/[*<>{}]|\.\.\./.test(p));
const testsIn = (text: string) => [...text.matchAll(/`([A-Za-z0-9_.-]+\.test\.ts)`/g)].map((m) => m[1]);
const plansIn = (text: string) => [...text.matchAll(/\bplan (\d{2})\b/gi)].map((m) => m[1]);

describe('what the docs point at', () => {
    const text = (path: string) => readFileSync(join(ROOT, path), 'utf8');
    /** A plan names what it will build, so only the docs that describe what is there are held to it; `settings.local.json` is the owner's and not committed. */
    const built = DOCS.filter((doc) => !doc.startsWith('docs/plan/'));
    const LOCAL = new Set(['.claude/settings.local.json']);

    it('names only paths that exist', () => {
        const dangling = built.flatMap((doc) =>
            pathsIn(text(doc))
                .filter((p) => !LOCAL.has(p) && !existsSync(join(ROOT, p)) && !everything.some((f) => f.startsWith(`${p}/`)))
                .map((p) => `${doc}: ${p}`)
        );
        expect(dangling).toEqual([]);
    });

    it('names only tests that exist', () => {
        const dangling = built.flatMap((doc) =>
            testsIn(text(doc))
                .filter((t) => !names.has(t))
                .map((t) => `${doc}: ${t}`)
        );
        expect(dangling).toEqual([]);
    });

    it('mentions only plans that are still open (a finished plan’s file is deleted)', () => {
        const dangling = DOCS.filter((doc) => !doc.startsWith('docs/plan/') && doc !== 'docs/PLAN.md').flatMap((doc) =>
            plansIn(text(doc))
                .filter((n) => !openPlans.has(n))
                .map((n) => `${doc}: plan ${n}`)
        );
        expect(dangling).toEqual([]);
    });

    it('links only to files that exist', () => {
        const dangling = built.flatMap((doc) =>
            [...text(doc).matchAll(/\]\((?!https?:|mailto:|#)([^)#\s]+)(?:#[^)]*)?\)/g)]
                .map((m) => m[1])
                .filter((target) => !existsSync(join(ROOT, dirname(doc), target)))
                .map((target) => `${doc}: ${target}`)
        );
        expect(dangling).toEqual([]);
    });
});
