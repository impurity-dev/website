import { describe, expect, it } from 'vitest';
import { bearing, framed, inFrame, inView, LENS, rolledUp, lensFor, looking, stride, tipFor, towards } from './head';
import { LOOK_LIMIT, type Pose } from './director';

const AHEAD: Pose = { position: [0, 8, 0], target: [10, 8, 0] };
const GAIT = { speed: 20, turn: 2 };
const walk = (from: Pose, goal: Pose, seconds: number, dt = 1 / 60) => {
    let pose = from;
    for (let t = 0; t < seconds; t += dt) pose = stride(pose, goal, dt, GAIT);
    return pose;
};

describe('the head', () => {
    it('has one lens for each shape of screen', () => {
        expect(lensFor(16 / 9)).toBe(LENS.wide);
        expect(lensFor(0.5)).toBe(LENS.tall);
    });

    it('is tipped by the same share whatever lies over the view, and turns where it stands', () => {
        const seen = framed(AHEAD, LENS.wide);
        expect(seen.position).toEqual(AHEAD.position);
        expect(bearing(seen).pitch).toBeCloseTo(-tipFor(LENS.wide));
        expect(bearing(framed(AHEAD, LENS.wide, 1)).yaw).toBeCloseTo(1);
    });

    it('turns toward a point, part of the way or all of it, without moving the feet', () => {
        const point: [number, number, number] = [0, 8, 10];
        expect(bearing(towards(AHEAD, point, 0.5)).yaw).toBeCloseTo(Math.PI / 4);
        expect(bearing(towards(AHEAD, point, 1)).yaw).toBeCloseTo(Math.PI / 2);
        expect(bearing(towards(AHEAD, point, 9)).yaw).toBeCloseTo(Math.PI / 2);
        expect(towards(AHEAD, point, 1).position).toEqual(AHEAD.position);
        expect(bearing(towards(AHEAD, [0, 900, 0.01], 1)).pitch).toBeCloseTo(LOOK_LIMIT);
    });

    it('goes the short way round behind', () => {
        const behind = looking([0, 0, 0], Math.PI - 0.1, 0, 1);
        const other: [number, number, number] = [Math.cos(-Math.PI + 0.1), 0, Math.sin(-Math.PI + 0.1)];
        expect(Math.abs(bearing(towards(behind, other, 0.5)).yaw)).toBeCloseTo(Math.PI);
    });
});

describe('a stride', () => {
    const goal: Pose = { position: [0, 8, 60], target: [0, 8, 90] };

    it('arrives, facing as it was asked to', () => {
        const there = walk(AHEAD, goal, 8);
        there.position.forEach((v, i) => expect(v).toBeCloseTo(goal.position[i], 0));
        expect(bearing(there).yaw).toBeCloseTo(Math.PI / 2, 2);
    });

    it('never goes faster than its gait, nor turns faster', () => {
        let pose = AHEAD;
        const back: Pose = { position: [200, 8, 0], target: [-10, 8, 0] };
        for (let i = 0; i < 120; i++) {
            const next = stride(pose, back, 1 / 60, GAIT);
            expect(Math.hypot(...next.position.map((v, k) => v - pose.position[k]))).toBeLessThanOrEqual(GAIT.speed / 60 + 1e-6);
            const swung = Math.atan2(Math.sin(bearing(next).yaw - bearing(pose).yaw), Math.cos(bearing(next).yaw - bearing(pose).yaw));
            expect(Math.abs(swung)).toBeLessThanOrEqual(GAIT.turn / 60 + 1e-6);
            pose = next;
        }
    });

    it('holds its feet back until the head has come round', () => {
        const aside = stride(AHEAD, goal, 0.1, GAIT);
        const straight = stride(looking([0, 8, 0], Math.PI / 2, 0, 10), goal, 0.1, GAIT);
        expect(aside.position[2]).toBeLessThan(straight.position[2] / 2);
    });

    it('stays put when it is already there', () => {
        const same = stride(AHEAD, AHEAD, 0.1, GAIT);
        same.target.forEach((v, i) => expect(v).toBeCloseTo(AHEAD.target[i]));
    });
});

describe('what is in frame', () => {
    const pose: Pose = { position: [0, 0, 0], target: [10, 0, 0] };
    const fov = 1;

    it('holds what is ahead inside the lens, and not what is behind or far to a side', () => {
        expect(inFrame(pose, fov, 1, [[20, 0, 0]])).toBe(true);
        expect(inFrame(pose, fov, 1, [[-20, 0, 0]])).toBe(false);
        expect(inFrame(pose, fov, 1, [[20, 0, 30]])).toBe(false);
        expect(inFrame(pose, fov, 1, [[20, 30, 0]])).toBe(false);
    });

    it('is wider on a wide screen than an upright one, the same up and down', () => {
        const side: [number, number, number][] = [[20, 0, 15]];
        expect(inFrame(pose, fov, 16 / 9, side)).toBe(true);
        expect(inFrame(pose, fov, 0.5, side)).toBe(false);
        expect(inFrame(pose, fov, 0.5, [[20, 8, 0]])).toBe(true);
    });

    it('needs every point, not one of them', () => {
        expect(
            inFrame(pose, fov, 1, [
                [20, 0, 0],
                [20, 0, 30]
            ])
        ).toBe(false);
    });
});

describe('what is in view', () => {
    it('is ahead and to the sides within the view, not behind', () => {
        const eyes: [number, number, number] = [0, 8, 0];
        const target: [number, number, number] = [10, 8, 0];
        expect(inView(eyes, target, [30, 8, 0])).toBe(true);
        expect(inView(eyes, target, [10, 8, 10], 0)).toBe(true);
        expect(inView(eyes, target, [-30, 8, 0])).toBe(false);
        expect(inView(eyes, target, [-5, 8, 40])).toBe(false);
    });
});

describe('degenerate heads', () => {
    const same: Pose = { position: [1, 2, 3], target: [1, 2, 3] };

    it('reads a head looking at nothing as level, with a reach of one', () => {
        expect(bearing(same)).toEqual({ yaw: 0, pitch: 0, reach: 1 });
    });

    it('puts nothing in frame from a head with no direction', () => {
        expect(inFrame(same, 1, 1, [[5, 2, 3]])).toBe(false);
    });

    it('sees a point straight above the head looking straight up, and rolls it about the vertical', () => {
        const up: Pose = { position: [0, 0, 0], target: [0, 10, 0] };
        expect(inFrame(up, 1, 1, [[0, 5, 0]])).toBe(true);
        expect(rolledUp([0, 0, 0], [0, 5, 0], 0.5)).toEqual([expect.closeTo(0), Math.cos(0.5), expect.closeTo(0)]);
    });

    it('takes a point on the eye, or a target on the eye, as in view', () => {
        expect(inView([0, 0, 0], [5, 0, 0], [0, 0, 0])).toBe(true);
        expect(inView([0, 0, 0], [0, 0, 0], [5, 0, 0])).toBe(true);
    });

    it('does not roll a level head', () => {
        expect(rolledUp([0, 0, 0], [1, 0, 0], 0)).toEqual([0, 1, 0]);
    });
});
