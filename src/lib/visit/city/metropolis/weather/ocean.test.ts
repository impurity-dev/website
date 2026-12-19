import { describe, expect, it, vi } from 'vitest';
import { APRON_SCALE, buildOcean } from './ocean';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));

/** How far out along x or z the sea's voxels reach. */
const reach = (matrices: Float32Array) => {
    let far = 0;
    for (let i = 0; i < matrices.length; i += 16) far = Math.max(far, Math.abs(matrices[i + 12]) + matrices[i] / 2);
    return far;
};

describe('the sea', () => {
    it('runs on far past the apron, further than the train starts out', () => {
        const [size, spacing] = [290, 3];
        const { matrices, count } = buildOcean(size, spacing);
        expect(matrices.length).toBe(count * 16);
        expect(reach(matrices)).toBeGreaterThan(size * spacing * APRON_SCALE * 3);
        expect(reach(matrices)).toBeGreaterThan(6000);
    });
});
