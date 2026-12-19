import { describe, expect, it } from 'vitest';
import { axesOf, NO_WORMHOLE, tunnelToWorld } from './wormhole';

const pose = { position: [1, 2, 3] as [number, number, number], target: [1, 2, 13] as [number, number, number] };

describe('wormhole', () => {
    it('takes the camera axes from where it looks', () => {
        const { right, up, forward } = axesOf(pose);

        expect(forward).toEqual([0, 0, 1]);
        expect(right).toEqual([1, 0, 0]);
        expect(up).toEqual([0, 1, 0]);
    });

    it('carries a point of the tunnel frame into the world', () => {
        expect(tunnelToWorld(pose, [0, 0, 0])).toEqual([1, 2, 3]);
        expect(tunnelToWorld(pose, [1, 2, 3])).toEqual([2, 4, 6]);
    });

    it('rests with nothing of the tunnel showing', () => {
        expect(NO_WORMHOLE.amount).toBe(0);
        expect(NO_WORMHOLE.approach).toBe(0);
    });
});
