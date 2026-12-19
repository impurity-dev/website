import { describe, expect, it } from 'vitest';
import { GLYPH_ROWS, hasGlyph } from './glyphs';

describe('glyphs', () => {
    it('draw every glyph as seven rows of five cells', () => {
        for (const [char, rows] of Object.entries(GLYPH_ROWS)) {
            const lines = rows.split(' ');
            expect(lines, char).toHaveLength(7);
            expect(
                lines.every((line) => /^[#.]{5}$/.test(line)),
                char
            ).toBe(true);
        }
    });

    it('draws a letter in either case, and only what has a glyph', () => {
        expect(hasGlyph('a')).toBe(true);
        expect(hasGlyph('A')).toBe(true);
        expect(hasGlyph('é')).toBe(false);
    });

    it('draws the space as an empty cell', () => {
        expect(GLYPH_ROWS[' ']).not.toContain('#');
    });
});
