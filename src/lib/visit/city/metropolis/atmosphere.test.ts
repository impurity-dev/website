import { describe, expect, it, vi } from 'vitest';
import { Atmosphere, HARBOUR_AIR, type AtmosphereProps } from './atmosphere';
import { SEARCHLIGHTS } from './weather/searchlights';
import { CityView } from './cityrig';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));

const make = (over: Partial<AtmosphereProps> = {}, solid = 1, since = 10) => {
    const beams: { set: ReturnType<typeof vi.fn> }[] = [];
    const skins = [{ skin: { setLamps: vi.fn() } }];
    const theme = { fogColor: [1, 0, 0], fogDensity: 0.05, banks: 0.7 } as never;
    const scene = { fog: { color: [0, 0, 0], density: 0, end: 0 } };
    const construction = { solid: vi.fn(() => solid), sinceBuilt: vi.fn(() => since) };
    const turn = { angerAt: vi.fn(() => 0) };
    const props = {
        make: vi.fn(() => {
            const beam = { set: vi.fn() };
            beams.push(beam);
            return beam;
        }),
        scene,
        shaders: {},
        theme,
        turn,
        districts: [],
        towns: skins,
        construction,
        view: new CityView(),
        ...over
    } as unknown as AtmosphereProps;
    return { atmosphere: new Atmosphere(props), beams, skins, scene, turn, construction, view: props.view };
};

describe('Atmosphere, the fog', () => {
    it('makes a beam for each searchlight', () => {
        expect(make().beams).toHaveLength(SEARCHLIGHTS);
    });

    it('leaves the fog alone when not asked, or when there is none', () => {
        const a = make();
        a.atmosphere.tintFog(false);
        expect(a.scene.fog.density).toBe(0);
        const b = make({ scene: {} as never });

        expect(() => b.atmosphere.tintFog(true)).not.toThrow();
    });

    it('is the calm haze where the change has not reached, and the crimson smog where it has', () => {
        const calm = make();
        calm.atmosphere.tintFog(true);
        const angry = make();
        angry.turn.angerAt.mockReturnValue(1);
        angry.atmosphere.tintFog(true);

        expect(calm.scene.fog.density).toBeCloseTo(0.0115);
        expect(angry.scene.fog.density).toBeCloseTo(0.05);
        expect(angry.scene.fog.color[0]).toBeCloseTo(1);
        expect(calm.scene.fog.end).toBe(0.7);
        expect(calm.turn.angerAt).toHaveBeenCalledWith(HARBOUR_AIR[0], HARBOUR_AIR[2]);
    });

    it('takes a district’s own air, banks and place over the plain', () => {
        const district = { airAt: [5, 0, 6], air: () => 0.3, banks: () => 0.2 };
        const a = make({ districts: [district as never] });
        a.atmosphere.tintFog(true);

        expect(a.scene.fog.density).toBe(0.3);
        expect(a.scene.fog.end).toBe(0.2);
        expect(a.turn.angerAt).toHaveBeenCalledWith(5, 6);
    });
});

describe('Atmosphere, the lanterns', () => {
    it('lights what is round the eyes once the build has reached it, at most every tenth of a second', () => {
        const a = make();
        a.atmosphere.lightLanterns(0.05);
        expect(a.skins[0].skin.setLamps).not.toHaveBeenCalled();
        a.view.pose = { position: [-600, 10, 0], target: [0, 0, 0] };
        a.atmosphere.lightLanterns(0.1);

        expect(a.skins[0].skin.setLamps).toHaveBeenCalledOnce();
    });

    it('lights nothing where the build has not reached', () => {
        const a = make({}, 1, -1);
        a.atmosphere.lightLanterns(0.2);
        const [lamps, dim] = a.skins[0].skin.setLamps.mock.calls[0];

        expect(lamps).toEqual([]);
        expect(dim).toBe(0);
    });
});

describe('Atmosphere, the searchlights', () => {
    it('swings them while the night is calm, each at its power', () => {
        const a = make();
        a.atmosphere.sweep(1, true);

        for (const b of a.beams) expect(b.set).toHaveBeenCalledWith(expect.objectContaining({ power: expect.any(Number) }), 1);
    });

    it('puts them out where the build has not reached, or when the night is not calm', () => {
        const unbuilt = make({}, 0);
        unbuilt.atmosphere.sweep(1, true);
        const stormy = make();
        stormy.atmosphere.sweep(1, false);

        for (const b of [...unbuilt.beams, ...stormy.beams]) expect(b.set).toHaveBeenCalledWith(undefined, 1);
    });

    it('puts them all out at once', () => {
        const a = make();
        a.atmosphere.putOut();

        for (const b of a.beams) expect(b.set).toHaveBeenCalledWith(undefined, 0);
    });
});
