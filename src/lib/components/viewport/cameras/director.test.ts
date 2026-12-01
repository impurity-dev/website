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
