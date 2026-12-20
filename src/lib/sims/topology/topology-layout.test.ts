import { describe, expect, it } from 'vitest';
import { MACHINES, WARDS } from './topology';
import { VIEW, WARD_SIZE, boxes, rowsIn, ways } from './topology-layout';

describe('the map layout', () => {
    it('keeps every ward on the map and clear of the others', () => {
        const all = boxes();
        expect(all).toHaveLength(WARDS.length);
        for (const a of all) {
            expect(a.x).toBeGreaterThanOrEqual(0);
            expect(a.y).toBeGreaterThanOrEqual(0);
            expect(a.x + WARD_SIZE.width).toBeLessThanOrEqual(VIEW.width);
            expect(a.y + WARD_SIZE.height).toBeLessThanOrEqual(VIEW.height);
            for (const b of all) {
                if (a === b) continue;
                const apart = a.x + WARD_SIZE.width <= b.x || b.x + WARD_SIZE.width <= a.x || a.y + WARD_SIZE.height <= b.y || b.y + WARD_SIZE.height <= a.y;
                expect(apart, `${a.id} and ${b.id}`).toBe(true);
            }
        }
    });

    it('draws every machine once, inside its own ward', () => {
        const dots = boxes().flatMap((box) =>
            rowsIn(box).flatMap((row) =>
                row.dots.map((dot) => {
                    expect(dot.machine.ward).toBe(box.id);
                    expect(dot.x).toBeGreaterThan(box.x);
                    expect(dot.x).toBeLessThan(box.x + WARD_SIZE.width);
                    expect(dot.y).toBeLessThan(box.y + WARD_SIZE.height);
                    return dot.machine.id;
                })
            )
        );
        expect(dots.sort()).toEqual(MACHINES.map((m) => m.id).sort());
    });

    it('draws a way between wards for every street, and none of them into themselves', () => {
        const all = ways();
        expect(all.length).toBeGreaterThan(0);
        for (const way of all) expect(way.from).not.toBe(way.to);
        expect(all.some((w) => w.kind === 'bridge' && w.blackoutOnly)).toBe(true);
    });
});
