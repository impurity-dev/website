import { afterEach, describe, expect, it, vi } from 'vitest';
import { LoadableMachine } from '#lib/core/machine/loadable';
import { buildStreetCubes, StreetCubesWork } from './cubes';

const packs = vi.hoisted(() => ({ calls: [] as unknown[] }));
vi.mock('#lib/engine/voxels/town', async (original) => ({
    ...(await original<object>()),
    packBlocks: (blocks: unknown) => (packs.calls.push(blocks), { matrices: new Float32Array(16), count: 1 })
}));
vi.mock('./street', async (original) => ({ ...(await original<object>()), streetBlocks: () => 'street-blocks' }));
vi.mock('#lib/visit/street/rail/rail-approach', async (original) => ({ ...(await original<object>()), approachBlocks: () => 'approach-blocks' }));

afterEach(() => vi.unstubAllGlobals());

describe('the street’s cubes', () => {
    it('packs the street’s blocks and the approach’s, each on the street’s frame', () => {
        packs.calls.length = 0;
        const cubes = buildStreetCubes();

        expect(packs.calls).toEqual(['street-blocks', 'approach-blocks']);
        expect(cubes.street.count).toBe(1);
        expect(cubes.approach.matrices).toHaveLength(16);
    });

    it('builds them here, once, where no worker can be made', async () => {
        vi.stubGlobal('Worker', undefined);
        const cubes = new LoadableMachine({ work: new StreetCubesWork() });
        const first = await cubes.load();

        expect(first.street.count).toBe(1);
        expect(cubes.is('ready')).toBe(true);
        expect(await cubes.load()).toBe(first);
    });
});
