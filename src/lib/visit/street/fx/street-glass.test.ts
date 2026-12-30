import { describe, expect, it } from 'vitest';
import { BUILD } from '#lib/engine/effects/build';
import { ARCADE } from '#lib/visit/street/layout';
import { BREAK, breaksAt, TRAIN, TRAIN_LENGTH, WRECK } from '#lib/visit/street/ways/train';
import { onWreckRoof } from '#lib/visit/street/ways/street-chase';
import { arcadeDoors, glassShards, paneMatrices, SHARDS, trainPanes } from './street-glass';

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

describe('the glass roof of the wreck', () => {
    const panes = trainPanes();
    const roofAt = panes.findIndex((p) => p.roof);
    const mid = (m: Float32Array, i: number) => m[i * 16 + 13];

    it('is one sheet of the front car lying over the patch that gives way, wider than the aisle’s feet', () => {
        expect(panes.filter((p) => p.roof)).toHaveLength(1);
        const roof = panes[roofAt];
        expect(roof.car).toBe(0);
        expect(roof.wide).toBeCloseTo(BREAK.to - BREAK.from);
        expect(roof.high).toBeCloseTo(2 * BREAK.half);
        // the roof run to and dropped through is under it
        const back = TRAIN.car - (roof.at[0] - -TRAIN_LENGTH / 2);
        expect(back).toBeGreaterThan(BREAK.from);
        expect(back).toBeLessThan(BREAK.to);
        expect(breaksAt(-back, roof.at[2])).toBe(true);
        expect(onWreckRoof(28)[0]).toBeCloseTo(WRECK.pivot - 28, 6);
        expect(breaksAt(-28, roof.at[2])).toBe(true);
    });

    it('lies flat, shown in the wreck only, and goes with the roof when it gives way', () => {
        expect(
            paneMatrices(panes, 0, undefined, 0)
                .slice(roofAt * 16, roofAt * 16 + 16)
                .every((v) => v === 0)
        ).toBe(true);
        const whole = paneMatrices(panes, WRECK.offset, undefined, 0, undefined, { tilt: 0, broken: false });
        // its depth runs across and its height is thin
        expect(whole[roofAt * 16 + 5]).toBeGreaterThan(0);
        expect(whole[roofAt * 16 + 5]).toBeLessThan(0.2);
        expect(Math.hypot(whole[roofAt * 16 + 8], whole[roofAt * 16 + 10])).toBeCloseTo(panes[roofAt].high);
        const gone = paneMatrices(panes, WRECK.offset, undefined, 0, undefined, { tilt: 0, broken: true });
        expect(gone.slice(roofAt * 16, roofAt * 16 + 16).every((v) => v === 0)).toBe(true);
        // the front car's windows go with it, the second car's do not
        const [front, second] = [panes.findIndex((p) => p.car === 0 && !p.roof), panes.findIndex((p) => p.car === 1)];
        expect(gone.slice(front * 16, front * 16 + 16).every((v) => v === 0)).toBe(true);
        expect(gone.slice(second * 16, second * 16 + 16).some((v) => v !== 0)).toBe(true);
    });

    it('dips with the front car about the end it hangs from, the second car not at all', () => {
        const [level, dipped] = [0, 0.02].map((tilt) => paneMatrices(panes, WRECK.offset, undefined, 0, undefined, { tilt, broken: false }));
        const [nose, second] = [panes.findIndex((p) => p.car === 0 && !p.roof && p.at[0] < -TRAIN_LENGTH / 2 + 10), panes.findIndex((p) => p.car === 1)];
        expect(mid(dipped, nose)).toBeLessThan(mid(level, nose));
        expect(mid(dipped, second)).toBe(mid(level, second));
    });

    it('breaks into shards thrown up and falling, seen a short while and gone after', () => {
        expect(glassShards(undefined)).toEqual([]);
        expect(glassShards(-1)).toEqual([]);
        expect(glassShards(SHARDS.seconds + 0.1)).toEqual([]);
        const early = glassShards(0.2);
        expect(early).toHaveLength(SHARDS.count);
        expect(glassShards(0.2)).toEqual(early);
        // they fall: lower later than at the top of their throw
        const mean = (t: number) => glassShards(t).reduce((a, p) => a + p.at[1], 0) / SHARDS.count;
        expect(mean(SHARDS.seconds)).toBeLessThan(mean(0.2));
    });
});
