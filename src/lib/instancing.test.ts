import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/** The pattern of `docs/features/rendering.md` ("Instancing"): a thing is a class, a series is a batch, nothing else lays instances. */
const SRC = join(process.cwd(), 'src');
const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);
        return entry.isDirectory() ? walk(path) : [path];
    });
const sources = walk(SRC)
    .filter((path) => path.endsWith('.ts') && !/\.(test|spec)\.ts$/.test(path) && !path.includes('/_test/'))
    .map((path) => ({ file: relative(SRC, path), text: readFileSync(path, 'utf8') }));
const code = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

describe('instancing', () => {
    it('is laid only by engine/instancing: nothing else sets thin instances', () => {
        const strays = sources
            .filter(({ file, text }) => !file.startsWith('lib/engine/instancing/') && /setThinInstance(s|Count|Colors)\s*\(/.test(code(text)))
            .map(({ file }) => file);
        expect(strays).toEqual([]);
    });

    it('names a series `XBatch`, a pool `XPool`, and has each extend one of the bases', () => {
        const bases = /^(Batch|Pool|Apparition|Cloud|[A-Z]\w*(Batch|Pool|Cloud))\b/;
        const wrong = sources.flatMap(({ file, text }) =>
            [...code(text).matchAll(/\bclass\s+(\w+(?:Batch|Pool))\b([^{]*)\{/g)]
                .filter((m) => !bases.test(/\bextends\s+(\w+)/.exec(m[2])?.[1] ?? ''))
                .map((m) => `${file}: ${m[1]}`)
        );
        expect(wrong).toEqual([]);
    });

    it('draws only things that implement Instanced', () => {
        const items = new Set(sources.flatMap(({ text }) => [...code(text).matchAll(/\bclass\s+(\w+)[^{]*\bimplements\s+[^{]*\bInstanced\b/g)].map((m) => m[1])));
        const drawn = sources
            .filter(({ file }) => !file.startsWith('lib/engine/instancing/'))
            .flatMap(({ file, text }) => [...code(text).matchAll(/\bextends\s+(?:Batch|Pool|Apparition)<(\w+)>/g)].map((m) => ({ file, item: m[1] })));
        expect(drawn.length).toBeGreaterThan(5);
        expect(drawn.filter(({ item }) => !items.has(item))).toEqual([]);
    });

    it('leaves a cloud its material and its clock to the base: no subclass keeps its own', () => {
        const own = sources
            .filter(({ file, text }) => !file.startsWith('lib/engine/instancing/') && /\bextends\s+Cloud\b/.test(code(text)))
            .filter(({ text }) => /\bprivate\s+(readonly\s+)?material\b|\bprivate\s+time\b/.test(code(text)))
            .map(({ file }) => file);
        expect(own).toEqual([]);
    });
});
