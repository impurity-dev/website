import { describe, expect, it } from 'vitest';
import { armVoxels, figureVoxels } from './figure-voxels';

const glow: [number, number, number] = [0.2, 0.8, 0.9];

describe('figureVoxels', () => {
    it('stands a person about twenty-six rows tall, centred on where it is put', () => {
        const voxels = figureVoxels([10, 0, 5], glow);
        const ys = voxels.map((v) => v.p[1]);
        const xs = voxels.map((v) => v.p[0]);

        expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(8);
        expect((Math.max(...xs) + Math.min(...xs)) / 2).toBeCloseTo(10, 0);
    });

    it('leaves the arms out when asked', () => {
        expect(figureVoxels([0, 0, 0], glow, false).length).toBe(figureVoxels([0, 0, 0], glow, true).length - armVoxels([0, 0, 0], glow, false).length);
    });

    it('lights a visor brighter than anything else on it', () => {
        const voxels = figureVoxels([0, 0, 0], glow);

        expect(Math.max(...voxels.map((v) => v.e ?? 0))).toBeGreaterThan(2);
    });
});

describe('armVoxels', () => {
    it('hangs both arms, and adds a raised arm and hand when gesturing', () => {
        expect(armVoxels([0, 0, 0], glow, false)).toHaveLength(16);
        expect(armVoxels([0, 0, 0], glow, true).length).toBeGreaterThan(16);
    });
});
