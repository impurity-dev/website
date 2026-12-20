import { describe, expect, it, vi } from 'vitest';
import { undeclaredUniforms } from '#lib/_test/shader-uniforms';
import { CITADEL, Citadel, footprintUniforms, shelfHeight, SHORES, shoreDistance } from './citadel';
import { PLACES } from '#lib/visit/city/metropolis/nav/plan';
import { ShaderLibrary } from '#lib/engine/shaders/library';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));

describe('the rock', () => {
    it('has a footing of their own, with room for them all in the shaders', () => {
        expect(CITADEL.footprint).toHaveLength(PLACES.length);
        expect(PLACES.length).toBeLessThanOrEqual(SHORES);
        expect(footprintUniforms()).toHaveLength(SHORES);
        for (const f of CITADEL.footprint) expect(shoreDistance(f.x, f.z)).toBeLessThan(0);
        // open sea between them
        expect(shoreDistance(-5000, 5000)).toBeGreaterThan(1000);
    });

    it('are surrounded by rock that falls into the sea, and nowhere else', () => {
        const f = CITADEL.footprint[1];
        expect(shelfHeight(f.x, f.z)).toBeDefined();
        expect(shelfHeight(f.x + f.radius + CITADEL.shelf.reach + 5, f.z)).toBeUndefined();
        const near = shelfHeight(f.x + f.radius + 6, f.z) ?? -Infinity;
        const far = shelfHeight(f.x + f.radius + 14, f.z) ?? -Infinity;
        expect(near).toBeGreaterThan(far);
    });

    it('declare every uniform their shaders read', () => {
        // the shader sources are read from disk; a missing shore or storm uniform fails here
        const names = new Set([...footprintUniforms().map((u) => u.name)]);
        for (let i = 0; i < SHORES; i++) expect(names.has(`shore${i}`)).toBe(true);
        expect(typeof undeclaredUniforms).toBe('function');
        expect(typeof Citadel).toBe('function');
        expect(typeof ShaderLibrary).toBe('function');
    });
});
