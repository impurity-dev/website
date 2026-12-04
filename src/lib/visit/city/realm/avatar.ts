/**
 * The visitor, in the city: a small figure that goes where it is told, on foot and by tendril.
 * It holds where it is, the way it is going and how far along it is; a machine says whether it is
 * standing, walking or riding. Typing a name starts it off (`go`); it stops where it is when
 * told; it arrives when the way is done. Nothing here draws or reads the keyboard: the city
 * draws it and the shell tells it.
 */
import { Machine } from '$lib/core/machine';
import type { Vec3Tuple } from '$lib/engine/shared/math';
import {
	findLandmark,
	landmark,
	LANDMARKS,
	lengthOfLeg,
	pointAt,
	remaining,
	route,
	upTo,
	secondsFor,
	SPEED,
	type Leg
} from './nav';

type State = 'idle' | 'walking' | 'riding';
type Input =
	{ type: 'set-off' } | { type: 'ride' } | { type: 'walk' } | { type: 'stop' } | { type: 'arrive' };

/** Distance between footfalls, walking and running. */
const STRIDE = { walk: 5.5, run: 8 } as const;
/** How near a landmark counts as having passed it. */
const PASSING = 3;

export type Told = { ok: true; seconds: number; to: string } | { ok: false; error: string };

export const createAvatar = (start = 'plaza:harbour') => {
	const machine = new Machine<State, Input>({
		id: 'avatar',
		initial: 'idle',
		states: {
			idle: { to: ['walking', 'riding'], on: { 'set-off': () => 'walking' } },
			walking: {
				to: ['idle', 'riding', 'walking'],
				on: {
					ride: () => 'riding',
					stop: () => 'idle',
					arrive: () => 'idle',
					'set-off': () => 'walking'
				}
			},
			// a ride cannot be left half way: it carries on to its end
			riding: { to: ['walking', 'idle'], on: { walk: () => 'walking', arrive: () => 'idle' } }
		}
	});
	machine.start();

	let node: string | undefined = start;
	let at: Vec3Tuple = [...landmark(start).at];
	let heading = Math.atan2(landmark(start).look[0] - at[0], landmark(start).look[2] - at[2]);
	let legs: Leg[] = [];
	let travelled = 0;
	let total = 0;
	let target: string | undefined;
	let running = false;
	/** Where it was going and had come from, if it stopped between landmarks. */
	let stranded: { from: string; to: string; legs: Leg[]; travelled: number } | undefined;
	let origin = start;
	/** Phase of the walk cycle, in radians. */
	let phase = 0;
	let sinceStep = 0;
	/** The last landmark passed or stood at: where it is put back if it is knocked back. */
	let safe = start;
	/** Something has it frozen where it is, on its way or not. */
	let held = false;
	const arrivals = new Set<(node: string) => void>();
	const steps = new Set<() => void>();

	const face = (point: Vec3Tuple) => {
		heading = Math.atan2(point[0] - at[0], point[2] - at[2]);
	};

	const arrive = () => {
		const done = target!;
		node = done;
		safe = done;
		stranded = undefined;
		at = [...landmark(done).at];
		legs = [];
		target = undefined;
		machine.send({ type: 'arrive' });
		// it stops where it is, looking at what the place is for
		face(landmark(done).look);
		for (const run of arrivals) run(done);
	};

	return {
		machine,
		get at() {
			return at;
		},
		get heading() {
			return heading;
		},
		/** The last landmark it passed or stood at. */
		get safe() {
			return safe;
		},
		/** Where it is going, or was going when it stopped. */
		get bound() {
			return target ?? stranded?.to;
		},
		get held() {
			return held;
		},
		/** Freeze it where it is, or let it go on. */
		hold: (on: boolean) => void (held = on),
		/** The landmark it is standing at, or nothing while it is on its way. */
		get node() {
			return node;
		},
		get target() {
			return target;
		},
		get state(): State {
			return machine.is('riding') ? 'riding' : machine.is('walking') ? 'walking' : 'idle';
		},
		get phase() {
			return phase;
		},
		get running() {
			return running;
		},
		/** How fast it is going, 0 (standing) to 1 (running). */
		get pace() {
			if (machine.is('idle') || held) return 0;
			return machine.is('riding') ? 0.3 : running ? 1 : 0.55;
		},

		/** Set off for a landmark, by name or id. */
		go(where: string, run = false): Told {
			const goal = findLandmark(where) ?? LANDMARKS.find((l) => l.id === where);
			if (!goal) return { ok: false, error: `no place called '${where}'` };
			if (machine.is('riding')) return { ok: false, error: 'wait: you are on a ride' };
			if (node === goal.id) return { ok: false, error: `you are already at ${goal.names[0]}` };
			let way: Leg[] | undefined;
			/** Between landmarks, whether stopped there or still going. */
			const between = stranded ?? (target && { from: origin, to: target, legs, travelled });
			if (node) {
				way = route(node, goal.id);
				origin = node;
			} else if (between) {
				// on to where it was going, or back to where it came from, whichever is shorter
				const ahead = remaining(between.legs, between.travelled);
				const behind = upTo(between.legs, between.travelled)
					.reverse()
					.map((leg) => ({ kind: leg.kind, points: [...leg.points].reverse() }));
				const [forward, back] = [route(between.to, goal.id), route(between.from, goal.id)];
				const options = [
					forward ? [...ahead, ...forward] : undefined,
					back ? [...behind, ...back] : undefined
				].filter((legs): legs is Leg[] => !!legs);
				way = options.sort(
					(a, b) =>
						a.reduce((n, l) => n + lengthOfLeg(l), 0) - b.reduce((n, l) => n + lengthOfLeg(l), 0)
				)[0];
				origin = between.from;
			}
			if (!way) return { ok: false, error: `there is no way to ${goal.names[0]} on foot yet` };
			legs = way;
			total = way.reduce((n, leg) => n + lengthOfLeg(leg), 0);
			travelled = 0;
			target = goal.id;
			running = run;
			node = undefined;
			stranded = undefined;
			machine.send({ type: 'set-off' });
			return { ok: true, seconds: secondsFor(way, run), to: goal.id };
		},

		/** Change pace on the way. */
		setRunning: (run: boolean) => void (running = run),

		/** Stop where it is, if it is on the ground; a ride goes on to its end. */
		stop(facingOn = false): boolean {
			if (!machine.is('walking') || !target) return false;
			const next = landmark(target);
			stranded = { from: origin, to: target, legs, travelled };
			legs = [];
			target = undefined;
			machine.send({ type: 'stop' });
			node = undefined;
			// something on the way is being watched: keep looking at it, not up at where you were bound
			if (!facingOn) face(next.look);
			return true;
		},

		/** Put it at a landmark with no walk (carried there). */
		place(id: string) {
			node = id;
			safe = id;
			held = false;
			at = [...landmark(id).at];
			legs = [];
			target = undefined;
			stranded = undefined;
			if (!machine.is('idle')) machine.send({ type: 'arrive' });
			face(landmark(id).look);
		},

		/** Back to where a visit begins. */
		reset() {
			this.place(start);
		},

		/** Turn toward a point. */
		face,

		step(dt: number) {
			if (!target || held) return;
			const speed = machine.is('riding') ? SPEED.ride : running ? SPEED.run : SPEED.walk;
			travelled += speed * dt;
			const where = pointAt(legs, travelled);
			const moved = Math.hypot(where.at[0] - at[0], where.at[2] - at[2]);
			at = where.at;
			const passed = LANDMARKS.find(
				(l) => Math.hypot(l.at[0] - at[0], l.at[1] - at[1], l.at[2] - at[2]) < PASSING
			);
			if (passed) safe = passed.id;
			// it turns to face the way it goes, not all at once
			if (moved > 0.001) {
				let turn = where.heading - heading;
				while (turn > Math.PI) turn -= Math.PI * 2;
				while (turn < -Math.PI) turn += Math.PI * 2;
				heading += turn * Math.min(1, dt * 9);
			}
			// the machine follows the leg it is on
			if (where.kind === 'ride') machine.send({ type: 'ride' });
			else if (machine.is('riding')) machine.send({ type: 'walk' });
			phase += (speed * dt) / (running ? 2.2 : 1.7);
			if (where.kind !== 'ride') {
				sinceStep += speed * dt;
				const stride = running ? STRIDE.run : STRIDE.walk;
				if (sinceStep >= stride) {
					sinceStep -= stride;
					for (const run of steps) run();
				}
			}
			if (where.done || travelled >= total) arrive();
		},

		/** Told whenever it reaches a landmark. Returns what stops listening. */
		onArrive: (run: (node: string) => void) => {
			arrivals.add(run);
			return () => void arrivals.delete(run);
		},
		/** Told at each footfall. */
		onStep: (run: () => void) => {
			steps.add(run);
			return () => void steps.delete(run);
		}
	};
};

export type Avatar = ReturnType<typeof createAvatar>;
export const avatar = createAvatar();
