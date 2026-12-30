import { describe, expect, it, vi } from 'vitest';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));

import { createFakeScene, createShaderMaterial, setShaderFloat, setThinInstanceCount } from '#lib/_test/lite-mock';
import { ShaderLibrary } from '#lib/engine/shaders/library';
import { undeclaredUniforms } from '#lib/_test/shader-uniforms';
import { CabinetScreens, DEMO_SECONDS, EYE_AFTER, eyeFor, playedFor, SCREEN, SCREENS, CabinetScreen } from './arcade-screens';
import { CABINETS, ROW_Z } from '#lib/visit/arcade/room/room';

const make = () => {
    const screens = new CabinetScreens({
        scene: createFakeScene() as never,
        shaders: new ShaderLibrary()
    });
    const materials = vi.mocked(createShaderMaterial).mock.results.map((r) => r.value);
    return { screens, materials };
};

describe('the cabinets’ screens', () => {
    it('lights the three live cabinets, each its own game, and leaves DEEP STACK dark', () => {
        expect(SCREENS.map((s) => s.id)).toEqual(['packet-run', 'quorum', 'rainline']);
        expect(SCREENS.map((s) => s.game)).toEqual([0, 1, 2]);
        expect(CABINETS.some((c) => c.id === 'deep-stack')).toBe(true);
    });

    it('lies just in front of its cabinet’s face, over the screen', () => {
        const m = new Float32Array(16);
        new CabinetScreen({ x: 4 }).writeMatrix(m, 0);
        expect([m[12], m[13]]).toEqual([4, SCREEN.middle]);
        expect(m[14] + m[10] / 2).toBeLessThan(ROW_Z);
        expect(m[14] + m[10] / 2).toBeGreaterThan(ROW_Z - 0.1);
    });

    it('declares every uniform its shader reads, and its demo lasts as long as the shader says', () => {
        const { materials } = make();
        const options = vi.mocked(createShaderMaterial).mock.calls.at(-1)![0];
        const source = new ShaderLibrary().get('cabinet');
        expect(undeclaredUniforms(source, options.uniforms as readonly (string | { name: string })[])).toEqual([]);
        expect(source.fragmentSource).toContain(`DEMO_LENGTH: f32 = ${DEMO_SECONDS}.0`);
        expect(materials.length).toBeGreaterThanOrEqual(3);
    });

    it('runs a cabinet’s demo from when it is played, and not before', () => {
        expect(playedFor(10, undefined)).toBe(-1);
        expect(playedFor(10, 7)).toBe(3);
        const { screens } = make();
        const materials = vi
            .mocked(createShaderMaterial)
            .mock.results.slice(-3)
            .map((r) => r.value);
        screens.update(5);
        expect(setShaderFloat).toHaveBeenCalledWith(materials[1], 'screenPlayed', -1);
        screens.play('quorum');
        screens.play('deep-stack');
        screens.update(2);
        expect(setShaderFloat).toHaveBeenCalledWith(materials[1], 'screenPlayed', 2);
        expect(setShaderFloat).toHaveBeenCalledWith(materials[0], 'screenPlayed', -1);
        // going out and back in: the attract loops again
        screens.setActive(false);
        expect(setThinInstanceCount).toHaveBeenLastCalledWith(expect.anything(), 0);
        screens.setActive(true);
        vi.mocked(setShaderFloat).mockClear();
        screens.update(1);
        expect(setShaderFloat).toHaveBeenCalledWith(materials[1], 'screenPlayed', -1);
    });

    it('shows PACKET RUN’s eye for a frame, a moment after the tell, and on no other screen', () => {
        expect(eyeFor(5, undefined)).toBe(-1);
        expect(eyeFor(5, 6)).toBe(-1);
        expect(eyeFor(6.02, 6)).toBeCloseTo(0.02);
        const { screens } = make();
        const materials = vi
            .mocked(createShaderMaterial)
            .mock.results.slice(-3)
            .map((r) => r.value);
        screens.update(1);
        screens.glimpse();
        vi.mocked(setShaderFloat).mockClear();
        screens.update(EYE_AFTER + 0.01);
        expect(setShaderFloat).toHaveBeenCalledWith(materials[0], 'screenEye', expect.closeTo(0.01, 5));
        expect(setShaderFloat).toHaveBeenCalledWith(materials[1], 'screenEye', -1);
        const source = new ShaderLibrary().get('cabinet').fragmentSource;
        expect(source).toMatch(/EYE_FRAME: f32 = 0\.0\d/);
    });
});
