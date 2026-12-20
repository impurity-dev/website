import { describe, expect, it } from 'vitest';
import { LAMP_COUNT } from '#lib/engine/effects/light/lamps';
import type { Snapshot } from '#lib/visit/arcade/cabinets/track';
import { lampPool, lampsAt } from './arcade-lights';

const snap = { state: 'idle', karts: [], leader: undefined, committed: 0, uncommitted: 0 } as unknown as Snapshot;

describe('the arcade’s lamps', () => {
    it('is a pool of the cabinets’, the hall’s and the karts’, each with a place, a reach and a colour', () => {
        const pool = lampPool(1, snap, 0);

        expect(pool.length).toBeGreaterThan(LAMP_COUNT);
        for (const l of pool) {
            expect(l.at.every(Number.isFinite)).toBe(true);
            expect(l.radius).toBeGreaterThanOrEqual(0);
            expect(l.colour).toHaveLength(3);
        }
    });

    it('flares the line when a lap is made, and not otherwise', () => {
        const radii = (flash: number) => lampPool(1, snap, flash).map((l) => l.radius);

        expect(Math.max(...radii(1))).toBeGreaterThan(Math.max(0, ...radii(0).filter((r) => r === 34)));
        expect(radii(1)).toContain(34);
        expect(radii(0)).not.toContain(34);
    });

    it('gives the shader the sixteen nearest the eyes, none that are all but out', () => {
        const eyes: [number, number, number] = [0, 4, 30];
        const lit = lampsAt(2, snap, 0, eyes);
        const edge = (l: (typeof lit)[number]) => Math.hypot(l.at[0] - eyes[0], l.at[1] - eyes[1], l.at[2] - eyes[2]) - l.radius;

        expect(lit).toHaveLength(LAMP_COUNT);
        expect(lit.every((l) => l.radius > 0.5)).toBe(true);
        expect(lit.map(edge)).toEqual([...lit.map(edge)].sort((a, b) => a - b));
    });

    it('moves with time', () => {
        expect(lampPool(0, snap, 0)).not.toEqual(lampPool(5, snap, 0));
    });
});
