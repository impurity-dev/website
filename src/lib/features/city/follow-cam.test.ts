import { describe, expect, it } from 'vitest';
import { clearOfCells, followGoal, STAND } from './follow-cam';

const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

describe('the camera behind the visitor', () => {
	const walking = {
		at: [0, 10, 0] as [number, number, number],
		heading: 0,
		state: 'walking' as const
	};

	it('stands behind and above while it goes, looking where it is going', () => {
		const pose = followGoal(walking);
		expect(pose.position[2]).toBeLessThan(0);
		expect(pose.position[1]).toBeGreaterThan(10);
		expect(pose.target[2]).toBeGreaterThan(0);
		// facing east, it is behind to the west
		const east = followGoal({ ...walking, heading: Math.PI / 2 });
		expect(east.position[0]).toBeLessThan(0);
		expect(east.target[0]).toBeGreaterThan(0);
	});

	it('stands further back and higher on a ride, and on a narrow screen', () => {
		const here = dist(followGoal(walking).position, walking.at);
		expect(dist(followGoal({ ...walking, state: 'riding' }).position, walking.at)).toBeGreaterThan(
			here
		);
		expect(dist(followGoal(walking, true).position, walking.at)).toBeGreaterThan(here);
		expect(STAND.narrow.back).toBeGreaterThan(STAND.wide.back);
	});

	it('looks past the visitor at what the place is for while it waits', () => {
		const look: [number, number, number] = [0, 60, 40];
		const idle = followGoal({ ...walking, state: 'idle', look });
		expect(idle.target[1]).toBeGreaterThan(walking.at[1] + 15);
		expect(idle.target[2]).toBeGreaterThan(20);
		// and drifts a little, so it is not a still picture
		expect(followGoal({ ...walking, state: 'idle', look }, false, 20).position).not.toEqual(
			idle.position
		);
	});

	it('is brought in, nearer and nearer, until nothing is in its way', () => {
		const goal = followGoal(walking);
		expect(clearOfCells(goal, walking.at, () => false)).toEqual(goal);
		const near = clearOfCells(goal, walking.at, (p) => dist(p, walking.at) > 20);
		expect(dist(near.position, walking.at)).toBeLessThanOrEqual(20);
		expect(dist(near.position, walking.at)).toBeGreaterThan(5);
		// nothing clear at all: it keeps its goal rather than standing inside the visitor
		expect(clearOfCells(goal, walking.at, () => true)).toEqual(goal);
	});
});
