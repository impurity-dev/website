import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as lite from '@babylonjs/lite';
import { applyDoorLight, doorLightUniforms } from './door-light';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));
beforeEach(() => vi.clearAllMocks());

const door = (n: number) => ({ colour: [n, n / 2, 0] as [number, number, number], x: n * 10, z: n * 100 });

describe('the gates’ light', () => {
    it('declares a colour and a place for each of five gates, and the eye’s glow', () => {
        const names = doorLightUniforms().map((u) => u.name);

        expect(names).toEqual(['door0', 'door1', 'door2', 'door3', 'door4', 'doorX0', 'doorX1', 'doorX2', 'doorX3', 'doorX4', 'eyeGlow']);
        expect(doorLightUniforms().at(-1)!.defaultValue).toBe(1);
    });

    it('hands each gate’s colour (with where its face is) and place to a material, and the eye', () => {
        const material = {} as never;
        applyDoorLight(material, { doors: [door(1), door(2)], eye: 0.4 });

        expect(lite.setShaderUniform).toHaveBeenCalledWith(material, 'door0', [1, 0.5, 0, 100]);
        expect(lite.setShaderFloat).toHaveBeenCalledWith(material, 'doorX1', 20);
        expect(lite.setShaderFloat).toHaveBeenCalledWith(material, 'eyeGlow', 0.4);
        expect(lite.setShaderUniform).toHaveBeenCalledTimes(2);
    });

    it('takes no more than five gates', () => {
        applyDoorLight({} as never, { doors: [1, 2, 3, 4, 5, 6, 7].map(door), eye: 1 });

        expect(lite.setShaderUniform).toHaveBeenCalledTimes(5);
    });
});
