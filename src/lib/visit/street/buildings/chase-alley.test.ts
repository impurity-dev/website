import { describe, expect, it } from 'vitest';
import { Blocks, Material } from '#lib/engine/voxels/town';
import { ALLEY, ALLEY_DOOR, ALLEY_LAMP, ALLEY_SHADE, alley } from './chase-alley';
import { FIXED_LIGHTS } from '#lib/visit/street/signage/street-lights';
import { FLOOR, streetPoint } from '#lib/visit/street/layout';

const blocks = (() => {
    const b = new Blocks({ origin: [0, FLOOR, 0] });
    alley(b);
    return b.out;
})();
const inside = blocks.filter((b) => b.at[0] > ALLEY.u0 && b.at[0] < ALLEY.u1);

describe('the chase’s alley', () => {
    it('is wide: at least 8 between its walls (plan 07), and rich in detail', () => {
        expect(ALLEY.south - ALLEY.north).toBeGreaterThanOrEqual(8);
        expect(ALLEY.s).toBeCloseTo((ALLEY.north + ALLEY.south) / 2);
        expect(inside.length).toBeGreaterThan(700);
        expect(inside.filter((b) => b.material === Material.Cool || b.material === Material.Glass).length).toBeGreaterThan(20);
    });

    it('closes in overhead: something over the way along most of it', () => {
        let covered = 0;
        let all = 0;
        for (let u = ALLEY.u0 + 1; u < ALLEY.u1 - 1; u += 1.5) {
            all++;
            if (inside.some((b) => Math.abs(b.at[0] - u) < 1.5 && b.at[1] > ALLEY.over && b.at[2] > ALLEY.north + 1 && b.at[2] < ALLEY.s + 1.5)) covered++;
        }
        expect(covered / all).toBeGreaterThan(0.5);
    });

    it('keeps everything low to its walls, clear of the way', () => {
        const low = inside.filter((b) => b.at[1] < ALLEY.over);
        expect(low.length).toBeGreaterThan(50);
        for (const b of low) expect(Math.abs(b.at[2] - ALLEY.s) - b.size / 2).toBeGreaterThanOrEqual(ALLEY.clear - 0.4);
    });

    it('has one failing lamp, and eyes in a dark doorway', () => {
        const lamp = streetPoint(ALLEY_LAMP.s, ALLEY_LAMP.u, ALLEY_LAMP.y - 0.5);
        const lit = FIXED_LIGHTS.filter((l) => Math.hypot(l.at[0] - lamp[0], l.at[2] - lamp[2]) < 2);
        expect(lit).toHaveLength(1);
        expect(lit[0].moves).toBe('stutter');
        const eyes = blocks.filter((b) => b.material === Material.Watching);
        expect(eyes.length).toBeGreaterThan(1);
        for (const e of eyes) expect(Math.abs(e.at[0] - ALLEY_DOOR.u)).toBeLessThan(2);
        expect(blocks.some((b) => b.material === Material.Void && Math.abs(b.at[0] - ALLEY_DOOR.u) < 2)).toBe(true);
    });
});

describe('the chase’s alley, in the dark', () => {
    it('keeps the shader’s numbers the same as its own', async () => {
        const { readFileSync } = await import('node:fs');
        const chunk = readFileSync('src/lib/engine/shaders/wgsl/chunks/alive.wgsl', 'utf8');
        const number = (name: string) => Number(new RegExp(`const ${name} = (-?[\\d.]+);`).exec(chunk)?.[1]);
        const box = new RegExp('const ALLEY_SHADE = vec4<f32>\\(([^)]*)\\);').exec(chunk)?.[1].split(',').map(Number);
        expect(box).toEqual([ALLEY_SHADE.u0, ALLEY_SHADE.u1, ALLEY_SHADE.s0, ALLEY_SHADE.s1]);
        expect(number('ALLEY_TOP')).toBe(ALLEY_SHADE.top);
        expect(number('ALLEY_DARK')).toBe(ALLEY_SHADE.dark);
        expect(number('ALLEY_SOFT')).toBe(ALLEY_SHADE.soft);
        const fragment = readFileSync('src/lib/engine/shaders/wgsl/town.fragment.wgsl', 'utf8');
        expect(fragment).toContain('col *= alleyShade(input.vWorldPos);');
    });

    it('is dark along the whole way through it', () => {
        expect(ALLEY_SHADE.u0).toBeLessThanOrEqual(ALLEY.u0);
        expect(ALLEY_SHADE.u1).toBeGreaterThanOrEqual(ALLEY.u1);
        expect(ALLEY_SHADE.s0).toBeLessThan(ALLEY.s);
        expect(ALLEY_SHADE.s1).toBeGreaterThan(ALLEY.s);
        expect(ALLEY_SHADE.dark).toBeLessThan(0.3);
    });
});
