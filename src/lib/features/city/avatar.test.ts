import { describe, expect, it, vi } from 'vitest';
import { createAvatar } from './avatar';
import { landmark, route, secondsFor } from './nav';

/** Run the avatar for `seconds`, in frames. */
const run = (a: ReturnType<typeof createAvatar>, seconds: number, dt = 1 / 60) => {
	for (let t = 0; t < seconds; t += dt) a.step(dt);
};

describe('the visitor in the city', () => {
	it('starts standing at the harbour, and has nowhere to go until told', () => {
		const a = createAvatar();
		expect(a.state).toBe('idle');
		expect(a.node).toBe('plaza:harbour');
		expect(a.at).toEqual(landmark('plaza:harbour').at);
		run(a, 5);
		expect(a.at).toEqual(landmark('plaza:harbour').at);
	});

	it('goes where it is told, takes about as long as it said, and stops there looking at the place', () => {
		const a = createAvatar();
		const arrived = vi.fn();
		a.onArrive(arrived);
		const told = a.go('edge');
		expect(told).toMatchObject({ ok: true, to: 'plaza:edge' });
		if (!told.ok) return;
		expect(told.seconds).toBeGreaterThan(5);
		expect(a.state).toBe('walking');
		expect(a.node).toBeUndefined();
		run(a, told.seconds + 1);
		expect(a.state).toBe('idle');
		expect(a.node).toBe('plaza:edge');
		expect(arrived).toHaveBeenCalledOnce();
		expect(arrived).toHaveBeenCalledWith('plaza:edge');
		expect(a.at).toEqual(landmark('plaza:edge').at);
	});

	it('does not arrive early, and runs in about half the time', () => {
		const slow = createAvatar();
		const fast = createAvatar();
		const [one, two] = [slow.go('edge'), fast.go('edge', true)];
		if (!one.ok || !two.ok) throw new Error('no way');
		expect(two.seconds).toBeLessThan(one.seconds * 0.7);
		run(slow, one.seconds * 0.5);
		expect(slow.state).toBe('walking');
		run(fast, two.seconds + 0.5);
		expect(fast.node).toBe('plaza:edge');
	});

	it('rides up the tendril, and a ride cannot be stopped: it goes on to its end', () => {
		const a = createAvatar();
		a.place('plaza:edge');
		a.go('service-row');
		let rode = false;
		for (let t = 0; t < 60 && !rode; t += 1 / 60) {
			a.step(1 / 60);
			rode = a.state === 'riding';
		}
		expect(rode).toBe(true);
		expect(a.stop()).toBe(false);
		expect(a.state).toBe('riding');
		expect(a.go('harbour')).toMatchObject({ ok: false });
		run(a, 30);
		expect(a.node).toBe('plaza:service-row');
	});

	it('stops where it stands, and goes on to where it was going, or back, from wherever that is', () => {
		const a = createAvatar();
		a.go('edge');
		run(a, 3);
		expect(a.stop()).toBe(true);
		expect(a.state).toBe('idle');
		expect(a.node).toBeUndefined();
		const here = [...a.at];
		run(a, 3);
		expect(a.at).toEqual(here);
		// on to the place it was going, from where it stopped: shorter than the whole way
		const onward = a.go('edge');
		expect(onward.ok).toBe(true);
		const whole = secondsFor(route('plaza:harbour', 'plaza:edge')!);
		if (onward.ok) expect(onward.seconds).toBeLessThan(whole);
		run(a, 30);
		expect(a.node).toBe('plaza:edge');
		// stopped again, and sent back the way it came
		const b = createAvatar();
		b.go('edge');
		run(b, 3);
		b.stop();
		const back = b.go('harbour');
		expect(back.ok).toBe(true);
		run(b, 20);
		expect(b.node).toBe('plaza:harbour');
	});

	it('says why it will not go: no such place, already there, no way yet', () => {
		const a = createAvatar();
		expect(a.go('nowhere')).toMatchObject({ ok: false, error: expect.stringMatching(/no place/) });
		expect(a.go('harbour')).toMatchObject({
			ok: false,
			error: expect.stringMatching(/already at/)
		});
		a.place('plaza:edge');
		// the other region is across the water: there is no way on foot
		expect(a.go('west-bank')).toMatchObject({
			ok: false,
			error: expect.stringMatching(/no way/)
		});
	});

	it('takes a footfall every few paces on the ground, and none on a ride', () => {
		const a = createAvatar();
		const step = vi.fn();
		a.onStep(step);
		a.go('edge');
		run(a, 4);
		const walking = step.mock.calls.length;
		expect(walking).toBeGreaterThan(5);
		expect(walking).toBeLessThan(20);
		const b = createAvatar();
		b.place('plaza:service-row');
		b.go('about', false);
		const ride = vi.fn();
		b.onStep(ride);
		run(b, 3);
		expect(b.state === 'idle' || b.state === 'riding').toBe(true);
		expect(ride).not.toHaveBeenCalled();
	});

	it('faces the way it goes, and turns to the place when it gets there', () => {
		const a = createAvatar();
		a.go('edge');
		run(a, 4);
		// going east along the walkway
		expect(Math.sin(a.heading)).toBeGreaterThan(0.7);
		run(a, 30);
		const look = landmark('plaza:edge').look;
		const want = Math.atan2(look[0] - a.at[0], look[2] - a.at[2]);
		expect(Math.cos(a.heading - want)).toBeGreaterThan(0.99);
	});

	it('is carried to a place with no way, and put back at the start of a visit', () => {
		const a = createAvatar();
		a.place('plaza:cache-market');
		expect(a.node).toBe('plaza:cache-market');
		expect(a.at).toEqual(landmark('plaza:cache-market').at);
		a.reset();
		expect(a.node).toBe('plaza:harbour');
		expect(a.state).toBe('idle');
	});
});
