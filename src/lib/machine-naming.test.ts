import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Every machine is an `XMachine` of `XState`s (`XLoadableState` when it waits on loads): one way to name them, found by what a class extends. */
const LIB = join(process.cwd(), 'src/lib');

const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) return files(path);
        return /\.(ts|svelte)$/.test(entry.name) && !/\.(test|stories|exhibits)\./.test(entry.name) ? [path] : [];
    });

type Declared = { name: string; parent: string; file: string };

const declared: Declared[] = files(LIB)
    .filter((file) => !file.includes('/_test/'))
    .flatMap((file) =>
        [...readFileSync(file, 'utf8').matchAll(/^(?:export )?(?:abstract )?class (\w+)(?:<[^{]*?>)? extends (\w+)/gm)].map((m) => ({
            name: m[1],
            parent: m[2],
            file: file.slice(LIB.length + 1)
        }))
    );

const named = (parent: RegExp) => declared.filter((d) => parent.test(d.parent));

describe('machine naming', () => {
    it('names every machine XMachine', () => {
        const wrong = named(/^(StateMachine|LoadableMachine)$/).filter((d) => !/Machine$/.test(d.name));
        expect(wrong).toEqual([]);
    });

    it('names every state XState, and a loading one XLoadableState', () => {
        const states = named(/^(State|LoadableState)$/);
        expect(states.filter((d) => !/State$/.test(d.name))).toEqual([]);
        expect(states.filter((d) => d.parent === 'LoadableState' && !/LoadableState$/.test(d.name))).toEqual([]);
    });

    it('lets only a machine be called XMachine and only a state XState', () => {
        const isMachine = (d: Declared) => /Machine$/.test(d.parent) || d.parent === 'StateMachine';
        const isState = (d: Declared) => /State$/.test(d.parent) || d.parent === 'State';
        expect(declared.filter((d) => /Machine$/.test(d.name) && !isMachine(d))).toEqual([]);
        expect(declared.filter((d) => /State$/.test(d.name) && !isState(d))).toEqual([]);
    });

    it('has no two machines or states with one name', () => {
        const seen = new Map<string, string>();
        const twice: string[] = [];
        for (const d of declared.filter((d) => /(Machine|State)$/.test(d.name))) {
            if (seen.has(d.name)) twice.push(`${d.name}: ${seen.get(d.name)} and ${d.file}`);
            seen.set(d.name, d.file);
        }
        expect(twice).toEqual([]);
    });

    it('builds no machine from `StateMachine` itself outside the core', () => {
        const direct = files(LIB)
            .filter((file) => !file.includes('/_test/') && !file.includes('/core/'))
            .filter((file) => /new StateMachine\b/.test(readFileSync(file, 'utf8')))
            .map((file) => file.slice(LIB.length + 1));
        expect(direct).toEqual([]);
    });
});
