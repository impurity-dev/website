import { describe, expect, it } from 'vitest';
import { CENTRE_X, mirror, NODES, SILHOUETTE_PATH, VERTICES, type Point } from './portrait';

describe('portrait geometry', () => {
    it('is exactly symmetrical', () => {
        const key = ([x, y]: Point) => `${x},${y}`;
        const nodes = new Set(NODES.map(key));
        for (const node of NODES) expect(nodes.has(key(mirror(node)))).toBe(true);
        expect(nodes.size).toBe(NODES.length);
    });

    it('keeps the left half on the left and inside the drawing', () => {
        for (const [x, y] of Object.values(VERTICES)) {
            expect(x).toBeGreaterThanOrEqual(0);
            expect(x).toBeLessThanOrEqual(CENTRE_X);
            expect(y).toBeGreaterThanOrEqual(0);
            expect(y).toBeLessThanOrEqual(240);
        }
    });

    it('closes the silhouette', () => {
        expect(SILHOUETTE_PATH).toMatch(/^M[\d. L]+Z$/);
    });
});
