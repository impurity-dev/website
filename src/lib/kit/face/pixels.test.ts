import { describe, expect, it } from 'vitest';
import { PixelGrid, H, mix, rgba, W } from './pixels';

describe('the pixel grid', () => {
    it('is square', () => expect(W).toBe(H));

    it('reads colours as a canvas does and mixes them', () => {
        expect(rgba('#ff0000')).toBe(0xff0000ff);
        expect(rgba('#0f0')).toBe(0xff00ff00);
        expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
    });

    it('draws an ellipse symmetrically, a rect, and an outline around them', () => {
        const g = new PixelGrid();
        const c = rgba('#fff');
        g.ellipse(20, 20, 6, 4, c);
        for (let y = 0; y < H; y++) for (let x = 1; x <= 6; x++) expect(!!g.get(20 - x, y)).toBe(!!g.get(20 + x, y));
        g.outline(rgba('#000'));
        expect(g.get(20, 15)).toBe(rgba('#000'));
        expect(g.get(20, 20)).toBe(c);
    });

    it('fills a polygon and slides rows sideways', () => {
        const g = new PixelGrid();
        g.poly(
            [
                [10, 10],
                [20, 10],
                [20, 20],
                [10, 20]
            ],
            rgba('#fff')
        );
        expect(g.get(15, 15)).toBeTruthy();
        expect(g.get(25, 15)).toBe(0);
        g.shiftRows(10, 20, 5);
        expect(g.get(12, 15)).toBe(0);
        expect(g.get(27, 15)).toBe(0);
        expect(g.get(22, 15)).toBeTruthy();
    });
});
