import { describe, expect, it } from 'vitest';
import { Blocks } from '#lib/engine/voxels/town';
import { EYES, FLOOR, HALF, STREET_FEET } from '#lib/visit/street/layout';
import { ENCOUNTER } from '#lib/visit/street/plunge/pack';
import { GNASH, mouthBlocks, MOUTHS } from '#lib/visit/street/plunge/mouth';
import {
    bitesAt,
    BITE,
    blastChunks,
    pullChunks,
    pullsAt,
    VORTEX,
    clampGap,
    eatenCubes,
    GAP,
    gapAfter,
    gapClosed,
    mouthAt,
    mouthDrop,
    mouthShift,
    DESCENT,
    PURSUER,
    PURSUIT_END
} from './pursuit';
import { readFileSync } from 'node:fs';

describe('the gap', () => {
    it('starts inside its bounds, and never leaves them however it is moved', () => {
        expect(clampGap(GAP.start)).toBe(GAP.start);
        let gap: number = GAP.start;
        for (let i = 0; i < 100; i++) gap = gapAfter(gap, 'hit');
        expect(gap).toBe(GAP.near);
        for (let i = 0; i < 100; i++) gap = gapAfter(gap, i % 2 ? 'kill' : 'clean');
        expect(gap).toBe(GAP.far);
        expect(gapClosed(GAP.near, 100)).toBe(GAP.near);
    });

    it('is closed by a hit, opened by a kill and by a clean dodge, and closes slowly on a run', () => {
        expect(gapAfter(60, 'hit')).toBe(60 - GAP.hit);
        expect(gapAfter(60, 'kill')).toBe(60 + GAP.kill);
        expect(gapAfter(60, 'clean')).toBe(60 + GAP.clean);
        expect(gapClosed(60, 10)).toBeCloseTo(60 - GAP.closing * 10);
    });
});

describe('where the mouth is', () => {
    it('stays over the arcade’s doors until you have run the gap, then follows, always behind you by it', () => {
        expect(mouthShift(PURSUER.at[2] - GAP.start + 5, GAP.start)).toBe(0);
        for (const playerS of [270, 200, 120, 60, 5]) {
            for (const gap of [GAP.near, GAP.start, GAP.far]) {
                const [, , s] = mouthAt(playerS, gap);
                expect(s).toBeGreaterThanOrEqual(Math.min(PURSUER.at[2], playerS + gap) - 1e-9);
                expect(s).toBeGreaterThanOrEqual(PURSUIT_END);
                expect(s).toBeLessThanOrEqual(PURSUER.at[2]);
            }
        }
    });

    it('is never ahead of you: not in front of where you are, and never nearer than the least gap', () => {
        for (let playerS = 280; playerS > 0; playerS -= 7)
            for (const gap of [GAP.near, 60, GAP.far]) expect(mouthAt(playerS, gap)[2]).toBeGreaterThanOrEqual(Math.min(PURSUER.at[2], playerS + GAP.near));
    });

    it('is never within reach of a walker: whatever of it whips, no cube comes within ENCOUNTER.clear of you along the street, however it hangs (it is the gap behind you, once it has come off the arcade)', () => {
        const blocks = new Blocks({ origin: [0, FLOOR, 0] });
        mouthBlocks(blocks, MOUTHS.indexOf(PURSUER));
        const sweep = (GNASH.writhe + GNASH.grab) * PURSUER.radius;
        for (const playerS of [240, 220, 170, 120, 90, 64]) {
            const shift = mouthShift(playerS, GAP.near);
            for (const { at } of blocks.out) expect(at[2] + shift - sweep - playerS).toBeGreaterThan(ENCOUNTER.clear);
        }
    });
});

describe('what it bites', () => {
    it('is seeded: the same clock gives the same bites', () => {
        expect(bitesAt(12.3, 200, 150)).toEqual(bitesAt(12.3, 200, 150));
        expect(bitesAt(12.3, 200, 150)).not.toEqual(bitesAt(40.3, 200, 150));
    });

    it('never has more than the cap on at once, none in front of you, and all inside the street', () => {
        for (let clock = 0; clock < 120; clock += 0.37) {
            const bites = bitesAt(clock, 200, 150);
            expect(bites.length).toBeLessThanOrEqual(BITE.most);
            for (const {
                at: [u, y, s],
                age
            } of bites) {
                expect(s).toBeGreaterThanOrEqual(150 + BITE.clear);
                expect(s).toBeLessThanOrEqual(200);
                expect(Math.abs(u)).toBeLessThan(HALF);
                expect(y).toBeGreaterThanOrEqual(BITE.low);
                expect(age).toBeGreaterThanOrEqual(0);
                expect(age).toBeLessThan(BITE.life + BITE.every);
            }
        }
    });

    it('takes nothing when the mouth is on top of you', () => {
        for (let clock = 0; clock < 30; clock += 0.5) expect(bitesAt(clock, 156, 150)).toEqual([]);
    });

    it('blasts as a flash first, then cubes thrown out that shrink to nothing', () => {
        const bite = { id: 3, at: [0, 10, 100] as [number, number, number] };
        const first = blastChunks({ ...bite, age: 0.02 });
        expect(Math.max(...first.map((c) => c.size))).toBeGreaterThan(3);
        const later = blastChunks({ ...bite, age: 1 });
        expect(Math.max(...later.map((c) => c.size))).toBeLessThan(1.2);
        expect(blastChunks({ ...bite, age: BITE.life + 0.1 })).toEqual([]);
        expect(blastChunks({ ...bite, age: -1 })).toEqual([]);
    });

    it('eats a block of cubes from the top down, the same each time', () => {
        const cubes = eatenCubes(5);
        expect(cubes.length).toBeGreaterThan(10);
        expect(eatenCubes(5)).toEqual(cubes);
        const top = cubes.filter((c) => c.at[1] > 3);
        const foot = cubes.filter((c) => c.at[1] < 1);
        const mean = (list: typeof cubes) => list.reduce((sum, c) => sum + c.reaches, 0) / list.length;
        expect(mean(top)).toBeLessThan(mean(foot));
    });
});

describe('how near the mouth comes', () => {
    it('never has a cube of it, tentacles and teeth too, within twice ENCOUNTER.clear of your eyes, however it is gaining', () => {
        const blocks = new Blocks({ origin: [0, FLOOR, 0] });
        mouthBlocks(blocks, 1);
        for (const playerS of [270, 200, 120, 92]) {
            const shift = mouthShift(playerS, GAP.near);
            const eyes = [0, STREET_FEET + EYES, playerS];
            const nearest = Math.min(...blocks.out.map(({ at }) => Math.hypot(at[0] - eyes[0], at[1] - eyes[1], at[2] + shift - eyes[2])));
            // (at the stand, 270, it is still in its doorway over the arcade: as far as its own place allows)
            expect(nearest, `at ${playerS}`).toBeGreaterThanOrEqual(playerS === 270 ? ENCOUNTER.clear : ENCOUNTER.clear * 2);
        }
    });
});

describe('buildings vortexed into the mouth', () => {
    const mouth: [number, number, number] = [0, 22, 150];

    it('are torn up now and then between the mouth and you, by the road, never on your side of the clear distance, and the same every time', () => {
        const seen = new Map<number, number>();
        for (let t = 0; t < 40; t += 0.25)
            for (const pull of pullsAt(t, mouth[2], 100)) {
                seen.set(pull.id, (seen.get(pull.id) ?? 0) + 1);
                expect(Math.abs(pull.from[0])).toBeGreaterThan(HALF);
                expect(pull.from[2]).toBeLessThan(mouth[2] - VORTEX.near + 1e-9);
                expect(pull.from[2]).toBeGreaterThanOrEqual(100 + BITE.clear);
                expect(pull.age).toBeLessThanOrEqual(VORTEX.life);
            }
        expect(seen.size).toBeGreaterThanOrEqual(6);
        expect(pullsAt(13, mouth[2], 100)).toEqual(pullsAt(13, mouth[2], 100));
        expect(pullsAt(0, mouth[2], 100).every((p) => p.age >= 0)).toBe(true);
        // none when you are nearer the mouth than they stand
        expect(pullsAt(13, mouth[2], mouth[2] - 10)).toEqual([]);
    });

    it('spiral in to the mouth, round it, shrinking, and are gone into its throat at the end', () => {
        const [pull] = pullsAt(2.5, mouth[2], 0);
        const start = pullChunks({ ...pull, age: 0 }, mouth);
        const end = pullChunks({ ...pull, age: VORTEX.life }, mouth);
        const near = (chunks: ReturnType<typeof pullChunks>) => Math.min(...chunks.map((c) => Math.hypot(c.at[0] - mouth[0], c.at[1] - mouth[1], c.at[2] - mouth[2])));
        expect(start).toHaveLength(VORTEX.cubes);
        expect(near(start)).toBeGreaterThan(5);
        expect(end.every((c) => Math.hypot(c.at[0] - mouth[0], c.at[1] - mouth[1], c.at[2] - mouth[2]) < 0.5)).toBe(true);
        expect(Math.max(...end.map((c) => c.size))).toBeLessThan(Math.max(...start.map((c) => c.size)) * 0.4);
        // it turns: the cubes are off the straight line between, and at different places a moment on
        const mid = pullChunks({ ...pull, age: VORTEX.life * 0.5 }, mouth);
        expect(mid[0].at).not.toEqual(pullChunks({ ...pull, age: VORTEX.life * 0.55 }, mouth)[0].at);
    });
});

describe('the mouth coming down into the street', () => {
    it('hangs over the arcade at first, and is a house’s height over the road once it has followed you in', () => {
        expect(mouthDrop(0)).toBeCloseTo(0);
        expect(mouthAt(PURSUER.at[2] - GAP.start, GAP.start)[1]).toBe(PURSUER.at[1]);
        const down = mouthAt(100, GAP.near);
        expect(down[1]).toBeCloseTo(PURSUER.at[1] - DESCENT.drop);
        expect(down[1]).toBeLessThan(PURSUER.at[1]);
        let last = 0;
        for (let shift = 0; shift >= -80; shift -= 5) {
            expect(mouthDrop(shift)).toBeLessThanOrEqual(last);
            last = mouthDrop(shift);
        }
    });

    it('is the same descent in the shader', () => {
        const vertex = readFileSync('src/lib/engine/shaders/wgsl/town.vertex.wgsl', 'utf8');
        const constant = (name: string) => Number(new RegExp(`const ${name} = (-?[\\d.]+);`).exec(vertex)?.[1]);
        expect([constant('DESCENT_DROP'), constant('DESCENT_ALONG')]).toEqual([DESCENT.drop, DESCENT.along]);
    });
});
