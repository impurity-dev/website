import { describe, expect, it } from 'vitest';
import { BUILD } from '#lib/engine/effects/build';
import { ARCADE } from '#lib/visit/street/layout';
import { arcadeDoors, paneMatrices, trainPanes } from './street-glass';

describe('the train’s glass', () => {
    const panes = trainPanes();

    it('is a pane to each run of window on each side of each car, the same each time', () => {
        expect(panes.length).toBeGreaterThan(10);
        expect(trainPanes()).toEqual(panes);
        for (const p of panes) {
            expect(p.wide).toBeGreaterThan(0);
            expect(p.high).toBeGreaterThan(0);
        }
    });

    it('has panes on the doors that go with the doors', () => {
        expect(panes.some((p) => p.door)).toBe(true);
        expect(panes.some((p) => !p.door)).toBe(true);
    });

    it('is nothing between trains', () => {
        expect(Array.from(paneMatrices(panes, undefined, undefined, 0)).every((v) => v === 0)).toBe(true);
    });

    it('puts each pane at the train, a matrix of sixteen, its last row where it stands', () => {
        const out = paneMatrices(panes, 0, undefined, 0);

        expect(out).toHaveLength(panes.length * 16);
        expect(out[15]).toBe(1);
        expect(out[12]).not.toBe(0);
    });

    it('shuts a door’s pane as the door slides open, and leaves a window’s whole', () => {
        const [door] = panes.map((p, i) => [p, i] as const).filter(([p]) => p.door);
        const [window] = panes.map((p, i) => [p, i] as const).filter(([p]) => !p.door);
        const shut = paneMatrices(panes, 0, undefined, 0);
        const open = paneMatrices(panes, 0, undefined, 1);
        const width = (m: Float32Array, i: number) => Math.hypot(m[i * 16], m[i * 16 + 2]);

        expect(width(open, door[1])).toBe(0);
        expect(width(shut, door[1])).toBeGreaterThan(0);
        expect(width(open, window[1])).toBeCloseTo(width(shut, window[1]));
    });

    it('grows with the build: nothing before it, whole after', () => {
        const before = paneMatrices(panes, 0, -100, 0);
        const after = paneMatrices(panes, 0, 1e6, 0);

        expect(Math.hypot(before[0], before[2])).toBe(0);
        expect(Math.hypot(after[0], after[2])).toBeGreaterThan(0);
        expect(BUILD.pop).toBeGreaterThan(0);
    });
});

describe('the arcade’s doors', () => {
    const width = (m: Float32Array, i: number) => Math.hypot(m[i * 16], m[i * 16 + 2]);

    it('is two leaves that meet in the middle as they shut, and are open when not', () => {
        const open = arcadeDoors(0);
        const shut = arcadeDoors(1);

        expect(open).toHaveLength(32);
        expect(width(open, 0)).toBe(0);
        expect(width(shut, 0)).toBeCloseTo(ARCADE.door.half);
        expect(width(shut, 1)).toBeCloseTo(ARCADE.door.half);
    });

    it('grows with the build round a focus, and is whole with none', () => {
        const focus: [number, number, number] = [0, 0, 0];
        const before = arcadeDoors(1, { elapsed: -100, focus });
        const after = arcadeDoors(1, { elapsed: 1e6, focus });

        expect(width(before, 0)).toBe(0);
        expect(width(after, 0)).toBeCloseTo(width(arcadeDoors(1), 0));
    });

    it('writes into the array it is given', () => {
        const out = new Float32Array(32);

        expect(arcadeDoors(1, undefined, out)).toBe(out);
    });
});
