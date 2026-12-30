import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as lite from '@babylonjs/lite';
import { createFakeScene } from '#lib/_test/lite-mock';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { Transform } from '#lib/engine/math/placement';
import { Pane } from './pane';
import { PaneBatch } from './pane-batch';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));
beforeEach(() => vi.clearAllMocks());

const make = (n = 3) =>
    new PaneBatch({
        scene: createFakeScene() as never,
        shaders: { get: () => ({}) } as unknown as ShaderLibrary,
        name: 'panes',
        panes: Array.from({ length: n }, () => new Pane())
    });
const at = (x: number): Transform => ({ position: [x, 1, 0], rotation: [0, 0, 0], scale: [2, 3, 0.1] });
const laid = () => vi.mocked(lite.setThinInstances).mock.calls.at(-1)![1] as Float32Array;

describe('Pane', () => {
    it('writes its transform as a matrix, and nothing once hidden', () => {
        const pane = new Pane();
        pane.place(at(5));
        const out = new Float32Array(16).fill(9);
        pane.writeMatrix(out, 0);
        expect(Array.from(out)).toEqual([2, 0, 0, 0, 0, 3, 0, 0, 0, 0, 0.1, 0, 5, 1, 0, 1].map(Math.fround));
        pane.hide();
        pane.writeMatrix(out, 0);
        expect(out.every((v) => v === 0)).toBe(true);
        expect(pane.shown).toBe(false);
    });

    it('stands as it is turned: a quarter turn puts its width along the depth, a lean tips its height', () => {
        const turned = new Pane();
        turned.place({ position: [0, 0, 0], rotation: [0, Math.PI / 2, 0], scale: [2, 3, 0.1] });
        const out = new Float32Array(16);
        turned.writeMatrix(out, 0);
        // across goes from +x to -z, out of it from +z to +x
        expect(Array.from(out.slice(0, 3)).map((v) => Math.round(v * 100) / 100)).toEqual([0, 0, -2]);
        expect(Array.from(out.slice(8, 11)).map((v) => Math.round(v * 100) / 100)).toEqual([0.1, 0, 0]);
        const leant = new Pane();
        leant.place({ position: [0, 0, 0], rotation: [Math.PI / 2, 0, 0], scale: [2, 3, 0.1] });
        leant.writeMatrix(out, 0);
        // its height now runs along the depth
        expect(Math.abs(out[6])).toBeCloseTo(3);
        expect(Math.abs(out[5])).toBeCloseTo(0);
    });

    it('says it changed when set or hidden, and not when hidden again', () => {
        const pane = new Pane();
        pane.settle();
        expect(pane.changed).toBe(false);
        pane.hide();
        expect(pane.changed).toBe(false);
        pane.place(at(0));
        expect(pane.changed).toBe(true);
        pane.settle();
        pane.hide();
        expect(pane.changed).toBe(true);
    });
});

describe('PaneBatch', () => {
    it('starts with its panes made and none shown', () => {
        make();
        expect(lite.setThinInstances).toHaveBeenCalledWith(expect.anything(), expect.any(Float32Array), 3);
        expect(lite.setThinInstanceCount).toHaveBeenLastCalledWith(expect.anything(), 0);
        expect(lite.addToScene).toHaveBeenCalledOnce();
    });

    it('lays no panes until it is shown, and then where each is set, as lit as asked', () => {
        const batch = make();
        batch.panes[1].place(at(4));
        batch.place(0.4);
        expect(lite.setShaderFloat).not.toHaveBeenCalledWith(expect.anything(), 'lit', 0.4);
        batch.setActive(true);
        batch.place(0.4);
        expect(laid()[16 + 12]).toBe(4);
        expect(lite.setShaderFloat).toHaveBeenCalledWith(expect.anything(), 'lit', 0.4);
        expect(lite.setThinInstanceCount).toHaveBeenLastCalledWith(expect.anything(), 3);
    });

    it('lays again only when a pane has changed', () => {
        const batch = make();
        batch.setActive(true);
        batch.place();
        vi.mocked(lite.setThinInstances).mockClear();
        batch.place();
        expect(lite.setThinInstances).not.toHaveBeenCalled();
        batch.panes[0].place(at(1));
        batch.place();
        expect(lite.setThinInstances).toHaveBeenCalledTimes(1);
    });

    it('is clear of rain indoors and wet outdoors, and keeps time', () => {
        const batch = make();
        batch.setCalm(true);
        expect(lite.setShaderFloat).toHaveBeenLastCalledWith(expect.anything(), 'calm', 1);
        batch.setCalm(false);
        expect(lite.setShaderFloat).toHaveBeenLastCalledWith(expect.anything(), 'calm', 0);
        batch.update(0.5);
        batch.update(0.25);
        expect(lite.setShaderFloat).toHaveBeenLastCalledWith(expect.anything(), 'time', 0.75);
    });
});
