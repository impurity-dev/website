import { describe, expect, it } from 'vitest';
import type { Put } from '#lib/engine/voxels/facade';
import { at } from '#lib/environment/control/transform';
import { LanternString } from './lantern-string';

describe('LanternString', () => {
    it('hangs a lantern every few units, each on its own put, below its wire', () => {
        const strung = new LanternString({ span: 20, sag: 1.5, every: 4, inset: 3, thin: 0.5 });
        strung.place(at([-10, 16, 5]));
        const wire: number[] = [];
        const lanterns = new Map<number, number>();
        strung.emit(((_u, y) => wire.push(y)) as Put, (u) => ((_u, y) => lanterns.set(u, (lanterns.get(u) ?? 0) + 1 + 0 * y)) as Put);

        expect([...lanterns.keys()]).toEqual([-7, -3, 1, 5]);
        expect([...lanterns.values()].every((n) => n === 20)).toBe(true);
        expect(Math.min(...wire)).toBeLessThan(16.6);
    });
});
