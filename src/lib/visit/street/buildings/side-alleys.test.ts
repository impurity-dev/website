import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { describeCubes, cubesOf } from '#lib/_test/cubes';
import { Material } from '#lib/engine/voxels/town';
import { HALF, PAVED } from '#lib/visit/street/layout';
import { alleys, ALLEYS, FIRST_LANE, reaching, SECOND_LANE, shadow } from './side-alleys';
import { BUSINESSES, LEANER, LEANER_AT, leanerLamp, postOf, POSTS, RATS, STANDS_UNDER } from './lanes';

describeCubes('the side alleys: shadow', () => cubesOf(shadow));
describeCubes('the side alleys: alleys', () => cubesOf(alleys));
describeCubes('the side alleys: reaching', () => cubesOf(reaching));

describe('the first walk’s two long alleys', () => {
    const cubes = cubesOf(alleys);
    const inside = (a: (typeof ALLEYS)[number]) => (c: { at: readonly number[] }) => c.at[0] * a.side - HALF > 0 && c.at[2] > a.s && c.at[2] < a.s + a.wide;

    it('are the first on the right and the second on the left, a long way apart, and both far longer than the old ones', () => {
        expect([FIRST_LANE.side, SECOND_LANE.side]).toEqual([1, -1]);
        expect(SECOND_LANE.s - FIRST_LANE.s).toBeGreaterThan(80);
        for (const old of ALLEYS.slice(0, 4)) {
            expect(FIRST_LANE.deep).toBeGreaterThan(old.deep * 3);
            expect(SECOND_LANE.deep).toBeGreaterThan(FIRST_LANE.deep * 1.5);
        }
        // the second is a walkway: wider, and much taller, its lamps higher than the first's
        expect(SECOND_LANE.wide).toBeGreaterThan(FIRST_LANE.wide);
        expect(SECOND_LANE.high).toBeGreaterThan(FIRST_LANE.high * 1.5);
        expect(postOf(0)[1]).toBeGreaterThan(leanerLamp()[1] + 8);
    });

    it('hold no cubes of a man: he is a jointed person, never cubes, and the eyes of a look are not built in', () => {
        expect(cubes.filter((c) => c.material === Material.WatchEyes)).toEqual([]);
    });

    it('have a lamp over where the man leans, and over each of six posts, each a long way farther in than the one nearer', () => {
        expect(leanerLamp()[0] * FIRST_LANE.side - HALF).toBeCloseTo(LEANER.d, 5);
        expect(POSTS).toHaveLength(6);
        for (let i = 1; i < POSTS.length; i++) expect(POSTS[i - 1] - POSTS[i]).toBeGreaterThanOrEqual(14);
        expect(POSTS[0]).toBeGreaterThan(100);
        POSTS.forEach((d, i) => {
            const [u, y, s] = postOf(i);
            expect(u * SECOND_LANE.side - HALF).toBeCloseTo(d, 5);
            expect(s).toBeCloseTo(SECOND_LANE.s + SECOND_LANE.wide / 2, 5);
            expect(y).toBeGreaterThan(PAVED + 20);
        });
    });

    it('put him where the lamps are: leaning on the wall under the first, facing across; under each post, facing the street', () => {
        const lean = LEANER_AT();
        expect(lean.at[0] * FIRST_LANE.side - HALF).toBeCloseTo(LEANER.d, 5);
        expect(lean.at[2] - FIRST_LANE.s).toBeLessThan(3);
        POSTS.forEach((d, i) => {
            const under = STANDS_UNDER(i);
            expect(under.at[0] * SECOND_LANE.side - HALF).toBeCloseTo(d, 5);
            // the street is toward the mouth: along `u` the way the side is not
            expect(under.faces[0]).toBe(-SECOND_LANE.side);
        });
    });

    it('are dressed: bins and crates down both, rats in each, and doors, lit and shut and under neon, down the second', () => {
        expect(RATS.filter((r) => r.alley === FIRST_LANE).length).toBeGreaterThanOrEqual(4);
        expect(RATS.filter((r) => r.alley === SECOND_LANE).length).toBeGreaterThanOrEqual(6);
        expect(new Set(BUSINESSES.map((b) => b.kind))).toEqual(new Set(['lit', 'shut', 'neon']));
        expect(new Set(BUSINESSES.map((b) => b.wall))).toEqual(new Set([0, 1]));
        for (const a of [FIRST_LANE, SECOND_LANE]) {
            const mine = cubes.filter(inside(a));
            expect(mine.filter((c) => c.material === Material.Trim && c.at[1] < PAVED + 3.2).length).toBeGreaterThan(8);
        }
        expect(cubes.filter(inside(SECOND_LANE)).filter((c) => c.material === Material.Neon).length).toBeGreaterThan(10);
        expect(cubes.filter(inside(SECOND_LANE)).filter((c) => c.material === Material.Warm).length).toBeGreaterThan(40);
    });

    it('keep every rat on the floor inside its alley, and clear of where he stands', () => {
        for (const r of RATS) {
            expect(r.along).toBeGreaterThan(0.75);
            expect(r.along).toBeLessThan(r.alley.wide - 0.75);
            expect(r.d).toBeLessThan(r.alley.deep - 1);
        }
    });
});

describe('the shader’s numbers for the eyes of a look', () => {
    const vertex = readFileSync('src/lib/engine/shaders/wgsl/town.vertex.wgsl', 'utf8');
    const fragment = readFileSync('src/lib/engine/shaders/wgsl/town.fragment.wgsl', 'utf8');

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

    it('keeps the eyes out of the mouths’ ids', () => {
        expect(vertex).toContain('let maw = material > 50.5 && material < 54.5;');
        expect(Material.WatchEyes).toBeGreaterThan(54.5);
    });
});
