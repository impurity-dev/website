import { describe, expect, it } from 'vitest';
import type { Pose } from '#lib/engine/cameras/director';
import { bearing, turnBetween } from '#lib/engine/cameras/head';
import { Follow, Gaze, LOOK_MOST, lookGoal, settle, smoother } from './easing';

const ahead: Pose = { position: [0, 5, 0], target: [10, 5, 0] };
const turned = (yawDegrees: number): Pose => {
    const a = (yawDegrees * Math.PI) / 180;
    return { position: [0, 5, 0], target: [Math.cos(a) * 10, 5, Math.sin(a) * 10] };
};
const run = (gaze: Gaze, seconds: number, goal: Pose, engaged: boolean, reduced = false) => {
    const yaws: number[] = [];
    for (let t = 0; t < seconds; t += 1 / 60) yaws.push(bearing(gaze.step({ delta: 1 / 60, goal, ahead, engaged, reduced })).yaw);
    return yaws;
};

describe('settle', () => {
    it('comes to the target without passing it, and starts and ends gently', () => {
        let [value, speed] = [0, 0];
        const values: number[] = [];
        for (let i = 0; i < 300; i++) {
            ({ value, speed } = settle(value, speed, 1, 1 / 60, 4));
            values.push(value);
        }
        expect(Math.max(...values)).toBeLessThanOrEqual(1);
        expect(values.at(-1)).toBeCloseTo(1, 3);
        expect(values[0]).toBeLessThan(0.005);
        expect(values[1] - values[0]).toBeLessThan(values[20] - values[19]);
    });
});

describe('smoother', () => {
    it('goes from 0 to 1, slow in and slow out, and never past either', () => {
        expect([smoother(-1), smoother(0), smoother(1), smoother(2)]).toEqual([0, 0, 1, 1]);
        expect(smoother(0.5)).toBeCloseTo(0.5, 6);
        expect(smoother(0.1)).toBeLessThan(0.02);
        expect(smoother(0.9)).toBeGreaterThan(0.98);
    });
});

describe('Gaze', () => {
    it('leaves the pose alone while nothing is looked at', () => {
        expect(new Gaze().step({ delta: 1 / 60, goal: ahead, ahead, engaged: false, reduced: false })).toBe(ahead);
    });

    it('turns straight to what it is given, the short way, on a smooth curve: never a jerk, never back on itself', () => {
        const yaws = run(new Gaze(), 2, turned(170), true);
        const steps = yaws.slice(1).map((y, i) => y - yaws[i]);
        // all one way, the whole way, and never past it
        expect(steps.every((d) => d >= -1e-9)).toBe(true);
        expect(Math.max(...yaws)).toBeLessThanOrEqual((170 * Math.PI) / 180 + 1e-6);
        expect(yaws.at(-1)).toBeCloseTo((170 * Math.PI) / 180, 2);
        // slow at the start and the end, quick in the middle
        const quick = Math.max(...steps);
        expect(steps[0]).toBeLessThan(quick * 0.1);
        expect(steps.at(-1)!).toBeLessThan(quick * 0.1);
    });

    it('takes the short way over the back of the circle, not the long way round', () => {
        const yaws = run(new Gaze(), 2, turned(-170), true);
        expect(Math.min(...yaws)).toBeGreaterThanOrEqual((-170 * Math.PI) / 180 - 1e-6);
        expect(yaws.every((y) => y <= 1e-6)).toBe(true);
    });

    it('goes from one look to another from where it is, with no snap', () => {
        const gaze = new Gaze();
        run(gaze, 2, turned(80), true);
        const across = run(gaze, 2, turned(-80), true);
        const steps = across.slice(1).map((y, i) => Math.abs(y - across[i]));
        expect(Math.max(...steps)).toBeLessThan(0.1);
        expect(across.at(-1)).toBeCloseTo((-80 * Math.PI) / 180, 2);
    });

    it('eases back to the way ahead when let go, then leaves the pose alone', () => {
        const gaze = new Gaze();
        run(gaze, 2, turned(60), true);
        const back = run(gaze, 0.3, ahead, false);
        expect(back.at(-1)).toBeGreaterThan(0.05);
        run(gaze, 3, ahead, false);
        expect(gaze.step({ delta: 1 / 60, goal: ahead, ahead, engaged: false, reduced: false })).toBe(ahead);
    });

    it('comes round in a moment where less motion is asked for', () => {
        expect(run(new Gaze(), 0.2, turned(60), true, true).at(-1)).toBeGreaterThan(0.95);
    });

    it('forgets everything when cleared', () => {
        const gaze = new Gaze();
        run(gaze, 0.5, turned(60), true);
        gaze.clear();
        expect(gaze.step({ delta: 1 / 60, goal: ahead, ahead, engaged: false, reduced: false })).toBe(ahead);
    });
});

describe('lookGoal', () => {
    const pose: Pose = { position: [0, 0, 0], target: [0, 0, 10] };
    const point: [number, number, number] = [30, 8, 40];

    it('puts the centre of the view exactly on a point, which is how a person is looked at', () => {
        const goal = bearing(lookGoal(pose, point, false));
        const want = bearing({ position: pose.position, target: point });

        expect(goal.yaw).toBeCloseTo(want.yaw, 6);
        expect(goal.pitch).toBeCloseTo(want.pitch, 6);
    });

    it('comes round to a named place most of the way, not all of it', () => {
        const goal = bearing(lookGoal(pose, point, true));
        const want = bearing({ position: pose.position, target: point });

        expect(Math.abs(goal.yaw - want.yaw)).toBeGreaterThan(0.01);
    });
});

describe('Follow, something that crosses behind you and goes on', () => {
    it('is looked back at, never followed the long way round (a 360)', () => {
        const follow = new Follow();
        let widest = 0;
        let unwound = 0;
        let last = 0;
        // it runs past your back from the left to the right, then on up the road ahead of you on the right
        for (let i = 0; i < 360; i++) {
            const angle = 2.9 + (i / 360) * 3.4;
            const at: [number, number, number] = [Math.cos(angle) * 30, 5, Math.sin(angle) * 30];
            const pose = follow.step({ delta: 1 / 60, rest: ahead, at, amount: 0.8, reduced: false });
            const yaw = bearing(pose).yaw;
            unwound += turnBetween(last, yaw);
            last = yaw;
            widest = Math.max(widest, Math.abs(unwound));
        }
        expect(widest).toBeLessThanOrEqual(LOOK_MOST + 1e-6);
    });
});
