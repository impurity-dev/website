import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as lite from '@babylonjs/lite';
import { createFakeScene } from '#lib/_test/lite-mock';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import { PaneGlass } from './glass';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));
beforeEach(() => vi.clearAllMocks());

const make = () => new PaneGlass({ scene: createFakeScene() as never, shaders: { get: () => ({}) } as unknown as ShaderLibrary, name: 'panes', count: 3 });

describe('PaneGlass', () => {
    it('starts with its panes made and none shown', () => {
        make();

        expect(lite.setThinInstances).toHaveBeenCalledWith(expect.anything(), expect.any(Float32Array), 3);
        expect(lite.setThinInstanceCount).toHaveBeenCalledWith(expect.anything(), 0);
        expect(lite.addToScene).toHaveBeenCalledOnce();
    });

    it('places no panes until it is shown, and then where the matrices say, as lit as asked', () => {
        const glass = make();
        const matrices = new Float32Array(48).fill(2);
        glass.place(matrices, 0.4);
        const before = (lite.setThinInstances as ReturnType<typeof vi.fn>).mock.calls.length;
        glass.setActive(true);
        glass.place(matrices, 0.4);

        expect(before).toBe(1);
        expect(lite.setThinInstances).toHaveBeenLastCalledWith(expect.anything(), matrices, 3);
        expect(lite.setShaderFloat).toHaveBeenCalledWith(expect.anything(), 'lit', 0.4);
        expect(lite.setThinInstanceCount).toHaveBeenLastCalledWith(expect.anything(), 3);
    });

    it('is clear of rain indoors and wet outdoors', () => {
        const glass = make();
        glass.setCalm(true);
        expect(lite.setShaderFloat).toHaveBeenLastCalledWith(expect.anything(), 'calm', 1);
        glass.setCalm(false);

        expect(lite.setShaderFloat).toHaveBeenLastCalledWith(expect.anything(), 'calm', 0);
    });

    it('counts time, and hides its panes when put out', () => {
        const glass = make();
        glass.update(0.5);
        glass.update(0.5);
        glass.setActive(false);

        expect(lite.setShaderFloat).toHaveBeenCalledWith(expect.anything(), 'time', 1);
        expect(lite.setThinInstanceCount).toHaveBeenLastCalledWith(expect.anything(), 0);
    });

    it('leaves the scene when disposed', () => {
        make().dispose();

        expect(lite.removeFromScene).toHaveBeenCalledOnce();
    });
});
