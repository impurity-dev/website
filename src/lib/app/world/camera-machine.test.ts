import { describe, expect, it, vi } from 'vitest';
import type { Part } from '#lib/core/state-machine';
import { CameraMachine } from './camera-machine';

const make = () => {
    const hooks = { stand: vi.fn(), endWarp: vi.fn(), clearIntro: vi.fn() };
    const stance = { start: vi.fn(), stop: vi.fn(), path: () => [] } as unknown as Part;
    const camera = new CameraMachine({ hooks, stance });
    return { camera, hooks, stance };
};

describe('CameraMachine', () => {
    it('stands the visitor where they are meant to be on resting, and the stance runs inside it', () => {
        const { camera, hooks, stance } = make();
        camera.start();

        expect(camera.state).toBe('resting');
        expect(hooks.stand).toHaveBeenCalledOnce();
        expect(stance.start).toHaveBeenCalled();
    });

    it('ends a jump when it leaves it, and clears the cinematic when it leaves that', () => {
        const { camera, hooks } = make();
        camera.start();
        camera.go('jumping');
        camera.go('resting');
        expect(hooks.endWarp).toHaveBeenCalledOnce();
        expect(hooks.stand).toHaveBeenCalledTimes(2);
        camera.go('cinematic');
        camera.go('resting');

        expect(hooks.clearIntro).toHaveBeenCalledOnce();
    });

    it('can go from a jump to the cinematic, and from rest to either, but never from the cinematic to a jump', () => {
        const { camera } = make();

        expect(camera.graph()).toEqual({ resting: ['jumping', 'cinematic'], jumping: ['resting', 'cinematic'], cinematic: ['resting'] });
    });
});
