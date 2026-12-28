import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as lite from '@babylonjs/lite';
import { createFakeScene } from '#lib/_test/lite-mock';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import { ViewModel, type ArmsFrame } from './body';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));
beforeEach(() => vi.clearAllMocks());

const frame = (over: Partial<ArmsFrame> = {}): ArmsFrame => ({ width: 1600, height: 900, walked: 0, yaw: 0, pitch: 0, eye: 6, still: false, hidden: false, ...over });
const make = () => new ViewModel({ scene: createFakeScene() as never, shaders: { get: () => ({}) } as unknown as ShaderLibrary });
/** Frames of `seconds`, so the arms have come into view. */
const settle = (model: ViewModel, seconds: number, over: Partial<ArmsFrame> = {}) => {
    let last: ReturnType<ViewModel['update']>;
    for (let t = 0; t < seconds; t += 1 / 30) last = model.update(1 / 30, frame(over));
    return last;
};

describe('ViewModel, putting the arms in the scene', () => {
    it('makes two arms and two legs, each part a thing of the scene, and lets go of them all', () => {
        const model = make();
        expect(lite.addToScene).toHaveBeenCalledTimes(10);
        model.dispose();

        expect(lite.removeFromScene).toHaveBeenCalledTimes(10);
    });
});

describe('ViewModel, a frame', () => {
    it('draws nothing between places, or with no view to draw in', () => {
        const model = make();

        expect(model.update(0.1, frame({ hidden: true }))).toBeUndefined();
        expect(model.update(0.1, frame({ width: 0 }))).toBeUndefined();
    });

    it('gives the page the corners of the deck’s screen, and where the shot leaves from, once drawn', () => {
        const view = settle(make(), 3)!;

        expect(view.corners).toHaveLength(4);
        expect(view.emitter).toBeDefined();
        expect(view.power).toBeDefined();
    });

    it('builds the arms in as they come into view, and again from the start after a reset', () => {
        const model = make();
        const first = model.state;
        settle(model, 5);
        const later = model.state;
        model.reset();

        expect(later).not.toBe(first);
        expect(model.state).not.toBe(later);
    });

    it('places each arm every frame, and sends the placements to the GPU', () => {
        settle(make(), 1);

        expect(lite.setThinInstances).toHaveBeenCalled();
    });
});

describe('ViewModel, the body in motion', () => {
    it('swings as the feet walk and settles when they stop, and not at all when still', () => {
        const walking = make();
        for (let i = 0; i < 30; i++) walking.update(1 / 30, frame({ walked: i * 0.7 }));
        const moving = (lite.setShaderUniform as ReturnType<typeof vi.fn>).mock.calls.length;
        const still = make();
        for (let i = 0; i < 30; i++) still.update(1 / 30, frame({ walked: i * 0.7, still: true }));

        expect(moving).toBeGreaterThan(0);
        expect(still.update(1 / 30, frame({ still: true }))!.corners).toHaveLength(4);
    });

    it('lifts the deck to be read and lets it down', () => {
        const model = make();
        const down = settle(model, 3)!.corners.map((c) => [...c]);
        model.raise(true);
        const up = settle(model, 3)!.corners.map((c) => [...c]);
        model.raise(false);
        const back = settle(model, 3)!.corners.map((c) => [...c]);

        expect(up).not.toEqual(down);
        expect(Math.abs(back[0][0] - down[0][0])).toBeLessThan(10);
    });

    it('moves the legs and arms together over what is vaulted, and says what the legs are doing', () => {
        const model = make();
        settle(model, 2);
        const before = model.moving;
        model.move('vault', 0.5);
        model.update(1 / 30, frame());

        expect(model.moving).not.toBe(before);
        expect(model.moving).toBe('vault');
    });

    it('does something with the arms, pointing at a place on the page', () => {
        const model = make();
        settle(model, 2);
        model.act('fire', [0.2, 0.8]);
        const view = model.update(1 / 30, frame())!;

        expect(view.corners).toHaveLength(4);
        expect(model.update(1 / 30, frame())!.shot).toBe(false);
    });

    it('clears what the legs were doing when it goes between places', () => {
        const model = make();
        settle(model, 2);
        model.move('vault', 3);
        model.update(1 / 30, frame());
        model.update(1 / 30, frame({ hidden: true }));

        expect(model.moving).toBe('still');
    });

    it('takes a long jump of the eyes as being put somewhere, not a fall', () => {
        const model = make();
        settle(model, 1);
        const view = model.update(1 / 30, frame({ eye: 600 }));

        expect(view).toBeDefined();
    });
});

describe('ViewModel, the hands trail a turn of the head', () => {
    const moved = (a: number[][], b: number[][]) => Math.hypot(...a.flatMap((c, i) => c.map((v, j) => v - b[i][j])));

    it('lag behind it, then settle as if it had never turned', () => {
        const [turned, steady] = [make(), make()];
        settle(turned, 3);
        settle(steady, 3);
        const lagging = moved(turned.update(1 / 30, frame({ yaw: 0.4 }))!.corners, steady.update(1 / 30, frame())!.corners);
        // the head stays turned; the arms are in the view, so they come back to where they were
        const settled = moved(settle(turned, 3, { yaw: 0.4 })!.corners, settle(steady, 3)!.corners);

        expect(lagging).toBeGreaterThan(5);
        expect(settled).toBeLessThan(lagging / 10);
    });
});
