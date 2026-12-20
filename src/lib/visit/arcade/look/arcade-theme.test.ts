import { describe, expect, it } from 'vitest';
import { lampPool } from './arcade-lights';
import { TINTS } from '#lib/visit/arcade/cabinets/karts';
import { SIGNS } from './arcade-signs';
import { glow, THEME } from './arcade-theme';
import { STYLES } from '#lib/visit/arcade/room/interior';
import { Track } from '#lib/visit/arcade/cabinets/track';

const key = (c: readonly number[]) => c.map((v) => v.toFixed(2)).join(',');

describe('the arcade theme', () => {
    it('lets the signs and the karts use only the four colours', () => {
        const four = new Set(THEME.map(key));
        for (const s of SIGNS) expect(four.has(key(s.colour)), s.id).toBe(true);
        for (const t of TINTS.slice(0, 4)) expect(four.has(key(t))).toBe(true);
    });

    it('blends between its colours, never reaching a green', () => {
        for (let h = 0; h < 1; h += 0.01) {
            const [r, g, b] = glow(h);
            expect(Math.max(r, b)).toBeGreaterThan(g * 0.9);
        }
    });

    it('keeps lamp colours inside the blend of the four', () => {
        for (const l of lampPool(3, new Track().snapshot(), 0)) {
            const [r, g, b] = l.colour;
            expect(Math.max(r, b)).toBeGreaterThan(g * 0.85);
        }
    });

    it('gives each machine its own shape', () => {
        expect(new Set(STYLES.map((s) => s.shape)).size).toBe(STYLES.length);
    });
});
