import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { describeCubes, cubesOf } from '#lib/_test/cubes';
import { Material, SIGHTING } from '#lib/engine/voxels/town';
import { HALF } from '#lib/visit/street/layout';
import { alleys, ALLEYS, DARK, FIGURES, FIRST_LANE, reaching, SECOND_LANE, shadow } from './side-alleys';

describeCubes('the side alleys: shadow', () => cubesOf(shadow));
describeCubes('the side alleys: alleys', () => cubesOf(alleys));
describeCubes('the side alleys: reaching', () => cubesOf(reaching));

describe('the figure of the first walk', () => {
    const cubes = cubesOf(alleys);
    const eyes = cubes.filter((c) => c.material === Material.WatchEyes);
    const shades = cubes.filter((c) => c.material === Material.Shade);
    const inside = (a: (typeof ALLEYS)[number]) => (c: { at: readonly number[] }) => c.at[0] * a.side - HALF > 0 && c.at[2] > a.s && c.at[2] < a.s + a.wide;

    it('is seen in the two new alleys only, three places in all, each a seed the shader answers to', () => {
        expect(FIGURES.map((f) => f.seed)).toEqual([SIGHTING.first, SIGHTING.far, SIGHTING.near]);
        for (const cube of [...eyes, ...shades]) expect([FIRST_LANE, SECOND_LANE].some((a) => inside(a)(cube))).toBe(true);
        for (const a of ALLEYS.filter((o) => o !== FIRST_LANE && o !== SECOND_LANE)) expect([...eyes, ...shades].filter(inside(a))).toEqual([]);
    });

    it('has two eyes in each of its places, none in the dark alley, and never the pale ones', () => {
        for (const f of FIGURES) expect(eyes.filter((c) => c.seed === f.seed)).toHaveLength(2);
        expect(eyes.filter(inside(DARK))).toEqual([]);
        expect(cubes.filter((c) => c.material === Material.Watching).filter(inside(FIRST_LANE))).toEqual([]);
        expect(cubes.filter((c) => c.material === Material.Watching).filter(inside(SECOND_LANE))).toEqual([]);
    });

    it('stands with its eyes in its head, higher than anything in it but the pipes and the lamp', () => {
        for (const f of FIGURES) {
            const mine = shades.filter((c) => c.seed === f.seed);
            const top = Math.max(...mine.map((c) => c.at[1]));
            for (const e of eyes.filter((c) => c.seed === f.seed)) expect(e.at[1]).toBeGreaterThan(top - 1.6);
            expect(mine.length).toBeGreaterThan(30);
        }
    });

    it('is nearer the street the second time it is seen, in the same alley', () => {
        const [, far, near] = FIGURES;
        expect(far.alley).toBe(near.alley);
        expect(near.d).toBeLessThan(far.d);
        expect(far.d - near.d).toBeGreaterThanOrEqual(4);
    });
});

describe('the shader’s numbers for the figure', () => {
    const vertex = readFileSync('src/lib/engine/shaders/wgsl/town.vertex.wgsl', 'utf8');
    const fragment = readFileSync('src/lib/engine/shaders/wgsl/town.fragment.wgsl', 'utf8');

    it('answers to the same seeds the cubes are laid with', () => {
        expect(vertex).toContain(`const SIGHT_FIRST: f32 = ${SIGHTING.first};`);
        expect(vertex).toContain(`const SIGHT_FAR: f32 = ${SIGHTING.far};`);
        expect(vertex).toContain(`const SIGHT_NEAR: f32 = ${SIGHTING.near};`);
    });

    it('draws the eyes bright yellow, never red, and does not touch the pale ones', () => {
        const eyes = /isMaterial\(kind, WATCHEYES\)\) \{\s*return vec4<f32>\(applyFog\(vec3<f32>\(([\d.]+), ([\d.]+), ([\d.]+)\)/.exec(fragment)!;
        const [r, g, b] = eyes.slice(1).map(Number);
        expect(r).toBeGreaterThan(0.9);
        expect(g).toBeGreaterThan(0.6);
        expect(g).toBeLessThan(r);
        expect(b).toBeLessThan(0.2);
        // `Watching` still turns red with the change, as it did
        expect(fragment).toContain('mix(vec3<f32>(0.65, 0.95, 0.5) * open * 2.0, vec3<f32>(1.0, 0.04, 0.03) * 3.0, anger)');
    });

    it('keeps the figure out of the street’s heaving and shoving, and out of the mouths’ ids', () => {
        expect(vertex).toContain('let maw = material > 50.5 && material < 54.5;');
        expect(vertex).toContain('maw || figure, time)');
        expect(vertex).toContain('!maw && !figure && !folk');
        expect(Material.WatchEyes).toBeGreaterThan(54.5);
        expect(Material.Shade).toBeLessThan(56.5);
    });
});
