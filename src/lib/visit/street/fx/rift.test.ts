import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as lite from '@babylonjs/lite';
import { createFakeScene } from '#lib/_test/lite-mock';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import { RIFT } from './fall';
import { RiftDisc, riftForm, riftOpen } from './rift';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));
beforeEach(() => vi.clearAllMocks());

describe('riftOpen', () => {
    it('is none until it begins, and none again once you are well through', () => {
        expect(riftOpen(undefined)).toBeUndefined();
        expect(riftOpen(RIFT.reached + 3.1)).toBeUndefined();
    });

    it('is the seconds since it began while it is there to see', () => {
        expect(riftOpen(0)).toBe(0);
        expect(riftOpen(RIFT.reached)).toBe(RIFT.reached);
    });
});

describe('riftForm', () => {
    it('is shut before it begins and early on, and whole once formed', () => {
        expect(riftForm(undefined)).toBe(0);
        expect(riftForm(-1)).toBe(0);
        expect(riftForm(RIFT.forms * 0.3)).toBe(0);
        expect(riftForm(RIFT.forms)).toBe(1);
        expect(riftForm(99)).toBe(1);
    });

    it('opens out in between', () => {
        const half = riftForm(RIFT.forms * 0.65);

        expect(half).toBeGreaterThan(0);
        expect(half).toBeLessThan(1);
    });
});

describe('RiftDisc', () => {
    const make = () => new RiftDisc({ scene: createFakeScene() as never, shaders: { get: () => ({}) } as unknown as ShaderLibrary, at: [5, 6, 7] });

    it('lies flat in the scene at its place, hidden', () => {
        make();
        const [, matrices, count] = (lite.setThinInstances as ReturnType<typeof vi.fn>).mock.calls[0];

        expect(count).toBe(1);
        expect(Array.from(matrices.slice(12))).toEqual([5, 6, 7, 1]);
        expect(lite.setThinInstanceCount).toHaveBeenCalledWith(expect.anything(), 0);
        expect(lite.addToScene).toHaveBeenCalledOnce();
    });

    it('shows itself once it begins to form, and only once', () => {
        const disc = make();
        vi.clearAllMocks();
        disc.update(0.1, undefined);
        expect(lite.setThinInstanceCount).not.toHaveBeenCalled();
        disc.update(0.1, RIFT.forms);
        disc.update(0.1, RIFT.forms);

        expect(lite.setThinInstanceCount).toHaveBeenCalledTimes(1);
        expect(lite.setThinInstanceCount).toHaveBeenCalledWith(expect.anything(), 1);
        expect(lite.setShaderFloat).toHaveBeenCalledWith(expect.anything(), 'riftForm', 1);
    });

    it('goes when put out, and shows again when it forms again', () => {
        const disc = make();
        disc.update(0.1, RIFT.forms);
        vi.clearAllMocks();
        disc.setActive(false);
        expect(lite.setThinInstanceCount).toHaveBeenCalledWith(expect.anything(), 0);
        disc.setActive(true);
        disc.update(0.1, RIFT.forms);

        expect(lite.setThinInstanceCount).toHaveBeenLastCalledWith(expect.anything(), 1);
    });

    it('leaves the scene when disposed', () => {
        const disc = make();
        disc.dispose();

        expect(lite.removeFromScene).toHaveBeenCalledOnce();
    });
});
