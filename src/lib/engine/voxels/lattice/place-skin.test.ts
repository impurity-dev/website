import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PlaceSkin, PlaceSkinParts, type PlaceSkinProps } from './place-skin';
import type { Voxel } from '#lib/engine/voxels/block';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));
const skin = { count: 7, setStates: vi.fn(), setChaos: vi.fn(), setSpots: vi.fn(), setActive: vi.fn(), update: vi.fn(), dispose: vi.fn() };
const made = vi.fn();
const parts = Object.assign(new PlaceSkinParts(), {
    skin: (props: unknown) => {
        made(props);
        return skin as never;
    }
});
beforeEach(() => vi.clearAllMocks());

const voxel = (x: number): Voxel => ({ p: [x, 0, 0], c: [1, 1, 1] }) as Voxel;

const make = (extra: Partial<PlaceSkinProps> = {}) => {
    const place = new PlaceSkin({
        scene: {} as never,
        shaders: {} as never,
        voxels: {} as never,
        parts,
        name: 'place',
        groups: [[voxel(0), voxel(1)], [voxel(5)]],
        edge: [0.2, 0.4, 0.6],
        ...extra
    });
    return { place, skin, made };
};

describe('PlaceSkin', () => {
    it('makes one lattice skin of every group, glowing in the edge colour, its states written once', () => {
        const { skin, made } = make();
        const props = made.mock.calls[0][0] as { accent: number[]; shader: string; name: string; cells: unknown[]; states: number };

        expect(made).toHaveBeenCalledOnce();
        expect(props).toMatchObject({ accent: [0.2, 0.4, 0.6], shader: 'place', name: 'place' });
        expect(props.cells.length).toBeGreaterThan(0);
        expect(skin.setStates).toHaveBeenCalledOnce();
    });

    it('says how many cells it has', () => {
        expect(make().place.count).toBe(7);
    });

    it('heats a group or takes it away, writing the table only at the next update, and only when something changed', () => {
        const { place, skin } = make();
        skin.setStates.mockClear();
        place.setGroup(1, 0.5, true);
        place.update(0.1);
        expect(skin.setStates).toHaveBeenCalledOnce();
        const table = skin.setStates.mock.calls[0][0] as Float32Array;
        expect([table[4], table[5]]).toEqual([0.5, 1]);
        place.setGroup(1, 0.5, true);
        place.update(0.1);
        expect(skin.setStates).toHaveBeenCalledOnce();
        place.setGroup(1, 0.5, false);
        place.update(0.1);

        expect(skin.setStates).toHaveBeenCalledTimes(2);
        expect((skin.setStates.mock.calls[1][0] as Float32Array)[5]).toBe(0);
    });

    it('passes the rest on to its skin: chaos, spots, active, and the frame', () => {
        const { place, skin } = make();
        place.setChaos(0.5, [1, 2, 3], 1);
        place.setSpots([]);
        place.setActive(false);
        place.update(0.2);

        expect(skin.setChaos).toHaveBeenCalledWith(0.5, [1, 2, 3], 1);
        expect(skin.setSpots).toHaveBeenCalledWith([]);
        expect(skin.setActive).toHaveBeenCalledWith(false);
        expect(skin.update).toHaveBeenCalledWith(0.2);
    });

    it('lets go of its skin when disposed', () => {
        const { place, skin } = make();
        place.dispose();

        expect(skin.dispose).toHaveBeenCalled();
    });
});
