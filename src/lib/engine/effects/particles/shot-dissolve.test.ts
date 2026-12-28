import { describe, expect, it } from 'vitest';
import { BEAM_COLOUR } from '#lib/engine/effects/beam-colour';
import { ShaderLibrary } from '#lib/engine/shaders/library';
import { bodyCubes, cubesOfBody, DISSOLVE, dissolveChunks, dissolvedAt } from './shot-dissolve';

describe('what the shot takes', () => {
    it('is a person of cubes, the same for the same seed, the top reached first', () => {
        const a = bodyCubes(400);
        expect(bodyCubes(400)).toEqual(a);
        expect(bodyCubes(401)).not.toEqual(a);
        const top = a.filter((c) => c.at[1] >= 8 * DISSOLVE.cube).map((c) => c.reaches);
        const feet = a.filter((c) => c.at[1] === 0).map((c) => c.reaches);
        expect(Math.max(...top)).toBeLessThan(Math.max(...feet));
        expect(a.every((c) => c.reaches >= 0 && c.reaches <= 1)).toBe(true);
    });

    it('dissolves a body of its own cubes: where they were, each its own size, the top first', () => {
        const matrices = new Float32Array(32);
        // two boxes, 2 by 1 by 1 (volume 2) at heights 1 and 5, beside a body at (10, 0, 0)
        matrices.set([2, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 11, 1, 0, 1], 0);
        matrices.set([2, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 11, 5, 0, 1], 16);
        const [low, high] = cubesOfBody(matrices, [10, 0, 0], 3);
        expect(low.at).toEqual([1, 1, 0]);
        expect(low.size).toBeCloseTo(Math.cbrt(2) * 1.15);
        expect(high.reaches).toBeLessThan(low.reaches);
        expect(cubesOfBody(new Float32Array(16), [0, 0, 0], 1)).toEqual([]);
    });

    it('goes slowly at first, quickly through the middle, and is whole at the start and gone at the end', () => {
        expect(dissolvedAt(0)).toBe(0);
        expect(dissolvedAt(DISSOLVE.seconds)).toBe(1);
        expect(dissolvedAt(DISSOLVE.seconds / 2)).toBeCloseTo(0.5);
        expect(dissolvedAt(DISSOLVE.seconds * 0.1)).toBeLessThan(0.1);
        expect(dissolvedAt(-1)).toBe(0);
    });

    it('draws every cube whole at first, then shrinks, in place, those the front passes, and none once it is done', () => {
        const cubes = bodyCubes(1);
        const whole = dissolveChunks([0, 0, 0], cubes, 0);
        expect(whole).toHaveLength(cubes.length);
        expect(whole.every((c) => c.size === DISSOLVE.cube)).toBe(true);
        const mid = dissolveChunks([0, 0, 0], cubes, 0.5);
        expect(mid.length).toBeLessThan(cubes.length);
        const sparks = mid.filter((c) => c.size < DISSOLVE.cube);
        expect(sparks.length).toBeGreaterThan(0);
        // none falls: nothing is lower than the body's feet, and no cube turns as it goes
        expect(Math.min(...mid.map((c) => c.at[1]))).toBeGreaterThanOrEqual(0);
        expect(mid.every((c) => c.spin === 0)).toBe(true);
        expect(dissolveChunks([0, 0, 0], cubes, 1)).toEqual([]);
    });

    it('stands where the body stands', () => {
        const [first] = dissolveChunks([5, 1, -3], bodyCubes(2), 0);
        expect(first.at[0]).toBeGreaterThan(3);
        expect(first.at[2]).toBeCloseTo(-3);
    });

    it('under reduced motion shrinks and drops nothing: whole until gone', () => {
        const cubes = bodyCubes(3);
        const mid = dissolveChunks([0, 0, 0], cubes, 0.6, true);
        expect(mid).toHaveLength(cubes.length);
        expect(mid.every((c) => c.size === DISSOLVE.cube && c.spin === 0)).toBe(true);
        expect(dissolveChunks([0, 0, 0], cubes, 1, true)).toEqual([]);
    });

    it('is drawn in the beam’s colour, by a shader that reads it', () => {
        const { fragmentSource } = new ShaderLibrary().get('dissolve');
        expect(fragmentSource).toContain('shaderUniforms.beam');
        // as matrix code: glyph cells in columns, changing with the time
        expect(fragmentSource).toContain('fn glyph');
        expect(fragmentSource).toContain('shaderUniforms.look.z');
        expect(BEAM_COLOUR.hdr[1]).toBeGreaterThan(1);
    });
});
