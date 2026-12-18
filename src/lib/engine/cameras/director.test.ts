import { describe, expect, it } from 'vitest';
import { easeInOutCubic, MAX_ELEVATION, NO_ORBIT, orbitPose, type Pose } from './director';

const base: Pose = { position: [0, 0, -10], target: [0, 0, 0] };

describe('easeInOutCubic', () => {
    it('runs 0 → 1, symmetric, clamped', () => {
        expect(easeInOutCubic(0)).toBe(0);
        expect(easeInOutCubic(0.5)).toBe(0.5);
        expect(easeInOutCubic(1)).toBe(1);
        expect(easeInOutCubic(-1)).toBe(0);
        expect(easeInOutCubic(2)).toBe(1);
    });
});

describe('orbitPose', () => {
    it('is the identity with no orbit', () => {
        const pose = orbitPose(base, NO_ORBIT);
        pose.position.forEach((v, i) => expect(v).toBeCloseTo(base.position[i]));
        expect(pose.target).toEqual(base.target);
    });

    it('yaws around the target at a constant distance', () => {
        const { position } = orbitPose(base, { yaw: Math.PI / 2, pitch: 0, zoom: 1 });
        expect(Math.hypot(...position)).toBeCloseTo(10);
        expect(position[2]).toBeCloseTo(0);
    });

    it('pitches up but never past the elevation limit', () => {
        const up = orbitPose(base, { yaw: 0, pitch: 0.5, zoom: 1 });
        expect(up.position[1]).toBeCloseTo(10 * Math.sin(0.5));
        const over = orbitPose(base, { yaw: 0, pitch: 5, zoom: 1 });
        expect(over.position[1]).toBeCloseTo(10 * Math.sin(MAX_ELEVATION));
    });

    it('leaves a steep base pose untouched when not pitching', () => {
        const steep: Pose = { position: [0, 30, -5], target: [0, 0, 0] };
        const pose = orbitPose(steep, { yaw: 0, pitch: 0, zoom: 1 });
        pose.position.forEach((v, i) => expect(v).toBeCloseTo(steep.position[i]));
    });

    it('dollies by zoom', () => {
        expect(orbitPose(base, { yaw: 0, pitch: 0, zoom: 0.5 }).position[2]).toBeCloseTo(-5);
    });
});

describe('first person: turning the head', () => {
    const pose = {
        position: [0, 10, 0] as [number, number, number],
        target: [20, 10, 0] as [number, number, number]
    };
    it('leaves the camera where it stands and keeps how far it looks', async () => {
        const { lookPose } = await import('./director');
        const turned = lookPose(pose, { yaw: 0.5, pitch: 0.2, zoom: 3 });
        expect(turned.position).toEqual(pose.position);
        const d = Math.hypot(...turned.target.map((v, i) => v - pose.position[i]));
        expect(d).toBeCloseTo(20, 6);
        expect(turned.target[2]).toBeGreaterThan(0);
        expect(turned.target[1]).toBeGreaterThan(10);
    });

    it('cannot turn over: looking up and down is limited', async () => {
        const { lookPose, LOOK_LIMIT } = await import('./director');
        const up = lookPose(pose, { yaw: 0, pitch: 9, zoom: 1 });
        const elevation = Math.atan2(up.target[1] - 10, Math.hypot(up.target[0], up.target[2]));
        expect(elevation).toBeCloseTo(LOOK_LIMIT, 6);
        expect(lookPose(pose, { yaw: 0, pitch: 0, zoom: 1 }).target[0]).toBeCloseTo(20, 6);
    });
});
