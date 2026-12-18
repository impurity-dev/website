import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(import.meta.dirname, '../..');
const SCRIPT = join(ROOT, 'scripts/plans.mjs');

const run = (...args: string[]) => {
    try {
        return {
            code: 0,
            out: execFileSync('node', [SCRIPT, ...args], {
                encoding: 'utf8',
                stdio: ['ignore', 'pipe', 'pipe']
            })
        };
    } catch (error) {
        const failed = error as { status: number; stderr: string };
        return { code: failed.status, out: failed.stderr };
    }
};

/** A plan with the given state and Review, one open or ticked task. */
const plan = (status: string, review: string, tick = ' ', priority = 1) => `---
status: ${status}
priority: ${priority}
summary: A test plan.
---

# Test

## Goal

x

## Spec

x

## Tasks

- [${tick}] a step

## Verify

x

## Review

${review}
`;

const inFolder = (files: Record<string, string>) => {
    const base = mkdtempSync(join(tmpdir(), 'plans-'));
    const dir = join(base, 'plan');
    mkdirSync(dir);
    writeFileSync(join(base, 'PLAN.md'), '<!-- board:start -->\n<!-- board:end -->\n');
    for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text);
    return { dir, base };
};

describe('the plan board', () => {
    it('keeps every real plan sound and the board up to date', () => {
        const result = run('--check');
        expect(result.out).toBe('');
        expect(result.code).toBe(0);
    });

    it('refuses a bad state, and an unfinished review', () => {
        const { dir, base } = inFolder({
            'a.md': plan('started', 'x'),
            'b.md': plan('reviewing', 'short', 'x')
        });
        const result = run('--check', dir);
        rmSync(base, { recursive: true });
        expect(result.code).toBe(1);
        expect(result.out).toContain('a.md: status must be one of');
        expect(result.out).toContain('b.md: reviewing needs its Review written');
    });

    it('refuses a todo with a ticked task and an open task in a reviewing plan', () => {
        const review = 'x'.repeat(50) + '';
        const { dir, base } = inFolder({
            'a.md': plan('todo', '_later_', 'x'),
            'b.md': plan('reviewing', review, ' ')
        });
        const result = run('--check', dir);
        rmSync(base, { recursive: true });
        expect(result.out).toContain('a.md: todo, yet a task is ticked');
        expect(result.out).toContain('b.md: reviewing, yet 1 task(s) are open');
    });

    it('wants a priority on every plan, none shared within a state, and none ahead of what it needs', () => {
        const { dir, base } = inFolder({
            'a.md': plan('todo', '_later_').replace('priority: 1\n', ''),
            'b.md': plan('todo', '_later_', ' ', 2),
            'c.md': plan('todo', '_later_', ' ', 2),
            'd.md': plan('todo', '_later_', ' ', 3).replace('summary:', 'needs: [b]\nsummary:'),
            'e.md': plan('todo', '_later_', ' ', 1).replace('summary:', 'needs: [b]\nsummary:')
        });
        const result = run('--check', dir);
        rmSync(base, { recursive: true });
        expect(result.out).toContain('a.md: priority must be a whole number');
        expect(result.out).toContain('b.md: priority 2 is shared');
        expect(result.out).toContain('e.md: priority 1 is not after b');
        expect(result.out).not.toContain('d.md: priority');
    });

    it('numbers a done plan too, files it in done/, and lets an open and a done plan share a number', () => {
        const review = 'x'.repeat(50) + '';
        const { dir, base } = inFolder({
            'a.md': plan('done', review, 'x', 3),
            'b.md': plan('todo', '_later_', ' ', 3),
            'c.md': plan('done', review, 'x', 3),
            'd.md': plan('done', review, 'x').replace('priority: 1\n', '')
        });
        const result = run('--check', dir);
        run(dir);
        rmSync(base, { recursive: true });
        expect(result.out).toContain('a.md: should be named done/03-a.md');
        expect(result.out).toContain('a.md: priority 3 is shared with another done plan');
        expect(result.out).toContain('d.md: priority must be a whole number');
        expect(result.out).not.toContain('b.md: priority');
    });

    it('moves a plan into done/ with its links still reaching their targets', () => {
        const review = 'x'.repeat(50) + '';
        const body = plan('done', review, 'x', 2) + '\nSee [other](other.md) and [doc](../DESIGN.md).\n';
        const { dir, base } = inFolder({
            'a.md': body,
            'other.md': plan('todo', '_later_', ' ', 4)
        });
        run(dir);
        const moved = readFileSync(join(dir, 'done/02-a.md'), 'utf8');
        const names = readdirSync(dir);
        const fresh = run('--check', dir);
        rmSync(base, { recursive: true });
        expect(names).toEqual(['04-other.md', 'done']);
        expect(moved).toContain('[other](../04-other.md)');
        expect(moved).toContain('[doc](../../DESIGN.md)');
        expect(fresh.code).toBe(0);
    });

    it('names an open plan by its priority, and renames the file and links to it', () => {
        const { dir, base } = inFolder({ 'a.md': plan('todo', '_later_', ' ', 4) });
        const stale = run('--check', dir);
        run(dir);
        const fresh = run('--check', dir);
        const names = readdirSync(dir);
        rmSync(base, { recursive: true });
        expect(stale.out).toContain('a.md: should be named 04-a.md');
        expect(fresh.code).toBe(0);
        expect(names).toEqual(['04-a.md']);
    });

    it('writes a board that lists each plan under its state, and flags a stale one', () => {
        const review = 'x'.repeat(50) + '';
        const { dir, base } = inFolder({ 'a.md': plan('reviewing', review, 'x') });
        const stale = run('--check', dir);
        const wrote = run(dir);
        const fresh = run('--check', dir);
        rmSync(base, { recursive: true });
        expect(stale.out).toContain('board is out of date');
        expect(wrote.code).toBe(0);
        expect(fresh.code).toBe(0);
    });
});

describe('the docs', () => {
    const docs = (dir: string): string[] =>
        readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
            const path = join(dir, entry.name);
            if (entry.isDirectory()) return docs(path);
            return entry.name.endsWith('.md') ? [path] : [];
        });

    it('link only to files that exist', () => {
        const broken: string[] = [];
        for (const file of docs(join(ROOT, 'docs'))) {
            const text = readFileSync(file, 'utf8').replace(/```[\s\S]*?```/g, '');
            for (const [, link] of text.matchAll(/\]\(([^)#\s]+)(?:#[^)\s]*)?\)/g)) {
                if (/^[a-z]+:/i.test(link) || link.startsWith('/')) continue;
                if (!existsSync(resolve(file, '..', link))) broken.push(`${file.slice(ROOT.length + 1)} -> ${link}`);
            }
        }
        expect(broken).toEqual([]);
    });
});
