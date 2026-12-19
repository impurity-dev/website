import { describe, expect, it, vi } from 'vitest';
import { createBox, type EngineContext } from '@babylonjs/lite';
import { VoxelFactory } from './factory';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));

describe('VoxelFactory', () => {
    it('creates a fresh, named, non-pickable unit cube per request', () => {
        const engine = {} as EngineContext;
        const manager = new VoxelFactory({ engine });

        const a = manager.getVoxel('a');
        const b = manager.getVoxel('b');

        expect(createBox).toHaveBeenCalledWith(engine, { size: 1 });
        expect(a).not.toBe(b);
        expect(a).toMatchObject({ name: 'a', pickable: false });
        expect(b).toMatchObject({ name: 'b', pickable: false });
    });
});
