import { describe, expect } from 'vitest';
import { fc, property, propertyIntegration } from '#lib/_test/property';
import { allPodCells } from '#lib/visit/city/metropolis/build/pods';
import { portalCells } from './portals';
import { blocked, clear, LANDMARKS, onFoot, route } from './nav';

const SOLIDS = [...allPodCells(), ...portalCells()].map((cell) => cell.at);
const ON_FOOT = LANDMARKS.filter(onFoot).map((landmark) => landmark.id);
const RADIUS = fc.double({ min: 0, max: 8, noNaN: true });
const OFFSET = fc.double({ min: -1, max: 1, noNaN: true });

describe('the walking map, for any point and any trip', () => {
    property('a point inside a solid is blocked, for any radius', [fc.constantFrom(...SOLIDS), RADIUS], (at, radius) => {
        expect(blocked(at, radius)).toBe(true);
    });

    property('a point blocked at a radius is blocked at any larger one', [fc.constantFrom(...SOLIDS), OFFSET, OFFSET, OFFSET, RADIUS, RADIUS], (at, dx, dy, dz, a, b) => {
        const near: [number, number, number] = [at[0] + dx * 6, at[1] + dy * 6, at[2] + dz * 6];
        const [small, large] = [Math.min(a, b), Math.max(a, b)];
        if (blocked(near, small)) expect(blocked(near, large)).toBe(true);
    });

    // building every link of the city takes seconds: tier 2
    propertyIntegration('every ride and walk of a route keeps clear of everything', [fc.constantFrom(...ON_FOOT), fc.constantFrom(...ON_FOOT)], (from, to) => {
        const legs = route(from, to);
        if (!legs) return;
        const bodies = legs.filter((leg) => leg.kind !== 'deck');
        for (const leg of bodies) expect(clear(leg.points, 2.4), `${from} to ${to}`).toBe(true);
    });
});
