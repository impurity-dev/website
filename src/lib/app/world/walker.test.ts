import { describe, expect, it, vi } from 'vitest';
import type { Pose } from '$lib/engine/cameras/director';
import { fallingAt, RIDE_SECONDS, ridingAt, runSeconds, runWay, standAt } from '$lib/visit/street';
import { arcadeStandAt } from './arcade-ground';
import { Walker, type Stand } from './walker';

const setup = () => {
	const step = vi.fn();
	const home = vi.fn();
	let inHub = true;
	const rig: Pose = { position: [-600, 30, 0], target: [-500, 30, 0] };
	const walker = new Walker({
		inHub: () => inHub,
		rig: () => rig,
		step,
		home,
		reduced: () => false
	});
	walker.stance.start();
	const frames = (seconds: number) => {
		let last: Pose | undefined;
		for (let t = 0; t < seconds; t += 0.05)
			last = walker.guide(walker.stance.send, 0.05, false) ?? last;
		return last;
	};
	return { walker, step, home, frames, away: () => (inHub = false) };
};

describe('the feet in the opening', () => {
	it('stays home, giving the realm its own view, until asked to stand', () => {
		const { walker, frames } = setup();
		expect(frames(1)).toBeUndefined();
		expect(walker.standing).toBe(false);
	});

	it('rides the train in, carried with it, then steps off at its door', () => {
		const { walker, frames } = setup();
		walker.stance.send({ type: 'stand', station: 'carriage' });
		const early = frames(2)!;
		expect(early.position[0]).toBeCloseTo(ridingAt(2).position[0], 0);
		const late = frames(RIDE_SECONDS)!;
		const stop = standAt('carriage').position;
		for (let i = 0; i < 3; i++) expect(late.position[i]).toBeCloseTo(stop[i], 1);
		// off the train: a short walk to the door, never a jump
		walker.stance.send({ type: 'stand', station: 'doorway' });
		const first = frames(0.05)!;
		expect(Math.hypot(first.position[0] - stop[0], first.position[2] - stop[2])).toBeLessThan(2);
		const door = frames(2)!;
		const doorway = standAt('doorway').position;
		expect(Math.hypot(door.position[0] - doorway[0], door.position[2] - doorway[2])).toBeLessThan(
			0.1
		);
	});

	it('walks into the arcade, about it and out again, never jumping', () => {
		const { walker, frames } = setup();
		walker.stance.send({ type: 'stand', station: 'door' });
		let at = frames(1)!.position;
		const walk = (station: Stand, goal: Pose) => {
			walker.stance.send({ type: 'stand', station });
			for (let i = 0; i < 400; i++) {
				const next = frames(0.05)!.position;
				expect(Math.hypot(next[0] - at[0], next[2] - at[2]), String(station)).toBeLessThan(2);
				at = next;
			}
			expect(Math.hypot(at[0] - goal.position[0], at[2] - goal.position[2])).toBeLessThan(0.5);
		};
		for (const spot of ['arcade:door', 'arcade:claw'] as const) walk(spot, arcadeStandAt(spot));
		walk('out', standAt('out'));
		walk('arcade:booth', arcadeStandAt('arcade:booth'));
	});

	it('stands where asked, then walks between stands, a step at a time', () => {
		const { walker, frames, step } = setup();
		walker.ask('mouth');
		walker.stance.send({ type: 'stand', station: 'mouth' });
		expect(walker.standing).toBe(true);
		const there = frames(1)!;
		expect(there.position[0]).toBeCloseTo(standAt('mouth').position[0], 0);
		walker.stance.send({ type: 'stand', station: 'stall' });
		frames(10);
		expect(step.mock.calls.length).toBeGreaterThan(3);
		expect(walker.stand()).toEqual(standAt('stall'));
	});

	it('runs a way of the chase from where it begins to where it ends, at a run', () => {
		const { walker, frames } = setup();
		walker.stance.send({ type: 'stand', station: 'out' });
		frames(1);
		walker.stance.send({ type: 'stand', station: 'run:crossing' });
		// from where you stood, never a jump to the end
		const first = frames(0.05)!;
		const start = runWay('run:crossing').pointOn(0).at;
		expect(Math.hypot(first.position[0] - start[0], first.position[2] - start[2])).toBeLessThan(2);
		// there, about as soon as the story says (it waits that long before the next leg)
		const there = frames(runSeconds('crossing') + 0.1)!;
		const end = standAt('run:crossing').position;
		expect(Math.hypot(there.position[0] - end[0], there.position[2] - end[2])).toBeLessThan(0.1);
	});

	it('starts a way of the chase where it begins even if the stand before was far from it', () => {
		const { walker, frames } = setup();
		walker.stance.send({ type: 'stand', station: 'mouth' });
		frames(1);
		walker.stance.send({ type: 'stand', station: 'run:crossing' });
		const first = frames(0.05)!;
		const start = runWay('run:crossing').pointOn(0).at;
		expect(Math.hypot(first.position[0] - start[0], first.position[2] - start[2])).toBeLessThan(2);
	});

	it('runs a way of the chase from its start when it is the first place asked for', () => {
		const { walker, frames } = setup();
		walker.stance.send({ type: 'stand', station: 'run:crossing' });
		const first = frames(0.05)!;
		const start = runWay('run:crossing').pointOn(0).at;
		expect(Math.hypot(first.position[0] - start[0], first.position[2] - start[2])).toBeLessThan(2);
	});

	it('falls off the edge and down, the eyes where the fall takes them, from its start', () => {
		const { walker, frames } = setup();
		walker.stance.send({ type: 'stand', station: 'falling' });
		const early = frames(0.5)!;
		expect(early.position[1]).toBeCloseTo(fallingAt(0.5).position[1], 0);
		const late = frames(5)!;
		expect(Math.abs(late.position[1] - fallingAt(5.5).position[1])).toBeLessThan(2);
		expect(late.position[1]).toBeLessThan(early.position[1] - 20);
	});

	it('walks only in the hub, and goes home when let go from the shut street', () => {
		const { walker, frames, home, away } = setup();
		walker.stance.send({ type: 'stand', station: 'mouth' });
		frames(1);
		walker.stance.send({ type: 'stand', station: undefined });
		expect(walker.stance.state).toBe('returning');
		frames(0.2);
		expect(walker.stance.state).toBe('home');
		expect(home).toHaveBeenCalled();
		walker.stance.send({ type: 'stand', station: 'stall' });
		away();
		expect(frames(1)).toBeUndefined();
	});

	it('remembers what it was asked, through anything in between', () => {
		const { walker } = setup();
		expect(walker.ask('door')).toBe(true);
		expect(walker.ask('door')).toBe(false);
		expect(walker.wanted).toBe('door');
	});
});
