import { describe, expect, it } from 'vitest';
import { spotUniforms } from './spotlights';

describe('spotUniforms', () => {
    it('declares a place and a tint for each of five spots, all dark to begin with', () => {
        const decls = spotUniforms();

        expect(decls).toHaveLength(10);
        expect(new Set(decls.map((d) => d.name)).size).toBe(10);
        expect(decls.every((d) => d.type === 'vec4<f32>' && Array.isArray(d.defaultValue) && d.defaultValue.every((n) => n === 0))).toBe(true);
    });
});
