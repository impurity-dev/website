import { describe, expect, it, vi } from 'vitest';
import type { Pose } from '$lib/engine/cameras/director';
import { standAt } from '$lib/visit/street';
import { Walker } from './walker';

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
