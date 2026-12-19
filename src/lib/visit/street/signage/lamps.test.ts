import { describe, expect, it, vi } from 'vitest';
import { RIDE_DIM, STREET_DIM } from './lights';
import { StreetLamps, type StreetLampsProps } from './lamps';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));

const make = (steady = false) => {
    const beams: { set: ReturnType<typeof vi.fn>; dispose: ReturnType<typeof vi.fn> }[] = [];
    const lit = [{ setLamps: vi.fn() }, { setLamps: vi.fn() }];
    const lamps = new StreetLamps({
        make: vi.fn(() => {
            const beam = { set: vi.fn(), dispose: vi.fn() };
            beams.push(beam);
            return beam;
        }),
        scene: {},
        shaders: {},
        lit,
        steady
    } as unknown as StreetLampsProps);
    return { lamps, beams, lit };
};

const frame = { time: 1, along: 100, aside: 0, floor: 0, train: undefined, passing: [], open: false };

describe('StreetLamps', () => {
    it('makes a small beam for each of the welcome sign’s lamps', () => {
        expect(make().beams.length).toBeGreaterThan(0);
    });

    it('gives what the street lights the lamps near the eyes, dimmed by the street’s dim', () => {
        const { lamps, lit } = make();
        lamps.light(frame);

        for (const skin of lit) {
            const [spots, dim] = skin.setLamps.mock.calls[0];
            expect(spots.length).toBeGreaterThan(0);
            expect(dim).toBe(STREET_DIM);
        }
    });

    it('dims further riding in the open air', () => {
        const { lamps, lit } = make();
        lamps.light({ ...frame, open: true });

        expect(lit[0].setLamps.mock.calls[0][1]).toBe(RIDE_DIM);
    });

    it('holds the lights still when less motion is asked for', () => {
        const [a, b] = [make(true), make(true)];
        a.lamps.light({ ...frame, time: 1 });
        b.lamps.light({ ...frame, time: 7.3 });

        expect(a.lit[0].setLamps.mock.calls[0][0]).toEqual(b.lit[0].setLamps.mock.calls[0][0]);
    });

    it('shines the sign’s lamps up its face while you ride in, and puts them out after', () => {
        const { lamps, beams } = make();
        lamps.shine(true, 0.1);
        for (const b of beams) expect(b.set).toHaveBeenLastCalledWith(expect.objectContaining({ power: 0.35 }), 0.1);
        lamps.shine(false, 0.1);

        for (const b of beams) expect(b.set).toHaveBeenLastCalledWith(undefined, 0.1);
    });
});
