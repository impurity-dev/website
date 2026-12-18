import { describe, expect, it } from 'vitest';
import { chunkName, resolveIncludes, ShaderIncludeError } from './compose';

describe('resolveIncludes', () => {
    it('returns sources without directives unchanged', () => {
        expect(resolveIncludes('fn main() {}', {})).toBe('fn main() {}');
    });

    it('inlines a chunk in place of its directive', () => {
        const out = resolveIncludes('a\n#include<math>\nb', { math: 'fn remap() {}' });
        expect(out).toBe('a\nfn remap() {}\nb');
    });

    it('tolerates indentation around directives', () => {
        expect(resolveIncludes('  \t#include<x>  ', { x: 'X' })).toBe('X');
    });

    it('resolves nested includes', () => {
        const out = resolveIncludes('#include<fbm>', {
            fbm: '#include<noise>\nFBM',
            noise: 'NOISE'
        });
        expect(out).toBe('NOISE\nFBM');
    });

    it('emits each chunk only once even when included repeatedly or transitively', () => {
        const out = resolveIncludes('#include<noise>\n#include<fbm>\n#include<noise>', {
            fbm: '#include<noise>\nFBM',
            noise: 'NOISE'
        });
        expect(out.match(/NOISE/g)).toHaveLength(1);
        expect(out).toContain('FBM');
    });

    it('only treats whole-line directives as includes', () => {
        const source = '// see #include<x> for details';
        expect(resolveIncludes(source, { x: 'X' })).toBe(source);
    });

    it('throws on unknown chunks', () => {
        expect(() => resolveIncludes('#include<missing>', {})).toThrow(ShaderIncludeError);
        expect(() => resolveIncludes('#include<missing>', {})).toThrow('Unknown shader chunk: missing');
    });

    it('throws on include cycles', () => {
        const chunks = { a: '#include<b>', b: '#include<a>' };
        expect(() => resolveIncludes('#include<a>', chunks)).toThrow('Shader include cycle: a -> b -> a');
    });
});

describe('chunkName', () => {
    it('strips the directory and .wgsl extension', () => {
        expect(chunkName('./wgsl/chunks/ocean-varyings.wgsl')).toBe('ocean-varyings');
        expect(chunkName('fbm.wgsl')).toBe('fbm');
    });
});
