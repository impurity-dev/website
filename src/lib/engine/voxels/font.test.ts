import { describe, expect, it } from 'vitest';
import { ADVANCE, facingBasis, GLYPH_HEIGHT, GLYPH_WIDTH, glyphPixels, layoutText, textHeight, textWidth, wrapText } from './font';
import { hasGlyph } from '#lib/content/glyphs';

describe('glyphs', () => {
    it('covers letters, digits and common punctuation, case-insensitively', () => {
        for (const c of "ABCDEFGHIJKLMNOPQRSTUVWXYZabcxyz0123456789 .,-_/&+#@:()[]'!?|<>*=%") {
            expect(hasGlyph(c)).toBe(true);
        }
        expect(glyphPixels('a')).toEqual(glyphPixels('A'));
    });

    it('keeps every pixel inside the 5×7 cell', () => {
        for (const c of 'AMW09@#%') {
            for (const [x, y] of glyphPixels(c)) {
                expect(x).toBeGreaterThanOrEqual(0);
                expect(x).toBeLessThan(GLYPH_WIDTH);
                expect(y).toBeGreaterThanOrEqual(0);
                expect(y).toBeLessThan(GLYPH_HEIGHT);
            }
        }
    });

    it('renders unknown characters as ? and space as nothing', () => {
        expect(glyphPixels('€')).toEqual(glyphPixels('?'));
        expect(glyphPixels(' ')).toEqual([]);
    });

    it('draws recognisable shapes', () => {
        // "I" is a centre column plus serifs; "-" is a single middle row.
        expect(glyphPixels('-')).toEqual([0, 1, 2, 3, 4].map((x) => [x, 3]));
        expect(glyphPixels('I').filter(([x]) => x === 2)).toHaveLength(7);
    });
});

describe('wrapText', () => {
    it('wraps on word boundaries', () => {
        expect(wrapText('the quick brown fox', 9)).toEqual(['the quick', 'brown fox']);
    });

    it('hard-splits words longer than a line', () => {
        expect(wrapText('abcdefghij', 4)).toEqual(['abcd', 'efgh', 'ij']);
    });

    it('handles empty input', () => {
        expect(wrapText('   ', 10)).toEqual([]);
    });
});

describe('layoutText', () => {
    const layout = {
        origin: [0, 0, 0] as [number, number, number],
        right: [1, 0, 0] as [number, number, number],
        up: [0, 1, 0] as [number, number, number],
        pixel: 0.5
    };

    it('emits one point per lit pixel', () => {
        expect(layoutText(['HI'], layout)).toHaveLength(glyphPixels('H').length + glyphPixels('I').length);
    });

    it('centres lines on the origin by default', () => {
        const xs = layoutText(['HH'], layout).map(([x]) => x);
        expect(Math.min(...xs) + Math.max(...xs)).toBeCloseTo(0);
    });

    it('stacks lines downward', () => {
        const ys = layoutText(['-', '-'], layout).map(([, y]) => y);
        expect(new Set(ys).size).toBe(2);
        expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(9 * 0.5);
    });

    it('advances characters left to right along `right`', () => {
        const left = layoutText(['I '], { ...layout, align: 'left' });
        const right = layoutText([' I'], { ...layout, align: 'left' });
        expect(right[0][0] - left[0][0]).toBeCloseTo(ADVANCE * 0.5);
    });

    it('reports line width and block height', () => {
        expect(textWidth(3, 1)).toBe(17);
        expect(textWidth(0, 1)).toBe(0);
        expect(textHeight(2, 1)).toBe(16);
    });
});

describe('facingBasis', () => {
    it('reads left-to-right for a viewer on the normal side (left-handed)', () => {
        // Text facing -Z is read by a camera at -Z looking down +Z, whose right is +X.
        const close = (a: number[], b: number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i]));
        close(facingBasis([0, 0, -1]).right, [1, 0, 0]);
        close(facingBasis([1, 0, 0]).right, [0, 0, 1]);
        expect(facingBasis([0, 0, -1]).up).toEqual([0, 1, 0]);
    });
});
