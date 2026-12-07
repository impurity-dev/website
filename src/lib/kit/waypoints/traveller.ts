/**
 * A walker on a waypoint mesh: it holds where it is, the way it is going and how far along it is;
 * a machine says whether it is standing at a waypoint, going along a hop or halted part way
 * along one. Telling it a place starts it off (`go`); it stops where it is when told; it arrives
 * when the way is done. Nothing here draws or reads the keyboard: whatever place it is in draws
 * it, and the shell tells it. The city's visitor, the street's, the arcade's and the chase's are
 * all one of these, on a mesh of their own (`table.ts`).
 */
import { Machine, type StateDef } from '$lib/core/machine';
import type { Vec3Tuple } from '$lib/engine/shared/math';
import {
	lengthOfLeg,
	pointAt,
	remaining,
	secondsFor,
	turnedAbout,
	upTo,
	type Leg,
	type Speeds
} from './legs';
import type { Mesh } from './mesh';

/**
 * Where it is, on the mesh: standing at a waypoint, going along a hop from one to the next, or
 * halted part of the way along one. The machine's state is the place; what moves it is an event
 * (set off, pass a waypoint, arrive, halt, be put somewhere).
 */
export type Spot = `at:${string}` | `along:${string}>${string}` | `halted:${string}>${string}`;

type Input =
	/** Set off (or turn about on the way) into a hop, from a waypoint, a hop or a halt. */
	| { type: 'set-off'; into: Spot }
	/** Passed a waypoint on the way: on along the next hop. */
	| { type: 'pass'; into: Spot }
	/** Stopped part of the way along a hop. */
	| { type: 'halt'; into: Spot }
	/** Reached the waypoint the journey was for. */
	| { type: 'arrive'; at: string }
	/** Carried to a waypoint, with no walk. */
	| { type: 'place'; at: string }
	/** The gait changes with the leg it is on (the hop's own machine takes these). */
	| GaitInput;

/** How it goes along a hop: on its feet, or carried. */
type Gait = 'walking' | 'riding';
type GaitInput = { type: 'ride' } | { type: 'walk' };

/** Something that happened at a waypoint, for whatever listens (the city's events, the sound). */
export type Passage = { kind: 'departed' | 'passed' | 'arrived'; node: string };

/** What it is called while idle, walking or riding: what is drawn by. */
export type Stance = 'idle' | 'walking' | 'riding';

export type Told = { ok: true; seconds: number; to: string } | { ok: false; error: string };

/** Distance between footfalls, walking and running. */
const STRIDE = { walk: 5.5, run: 8 } as const;

/** One hop of a journey, or the part of one still to go (or already gone). */
type Segment = { from: string; to: string; legs: Leg[]; length: number };
const segment = (from: string, to: string, legs: Leg[]): Segment => ({
	from,
	to,
	legs,
	length: legs.reduce((n, leg) => n + lengthOfLeg(leg), 0)
});
const turned = (s: Segment): Segment => segment(s.to, s.from, turnedAbout(s.legs));

const at = (id: string): Spot => `at:${id}`;
const along = (from: string, to: string): Spot => `along:${from}>${to}`;
const halted = (from: string, to: string): Spot => `halted:${from}>${to}`;

/** What a traveller needs to know of the place it is in. */
export type Ground = {
	/** Its name, for the machine's path (`avatar`, `street`...). */
	id: string;
	mesh: Mesh;
	/** Where the feet stand at a waypoint, and what the eyes rest on there. */
	waypoint: (id: string) => { at: Vec3Tuple; look: Vec3Tuple };
	/** The waypoint a word names, if one. */
	find: (word: string) => string | undefined;
	/** What a waypoint is called to the visitor, for what is said of it. */
	called?: (id: string) => string;
	start: string;
	speeds: Speeds;
};

/** The machine of the mesh: a state for each waypoint and each hop (and a halt on it). */
const travellerStates = (mesh: Mesh, gait: Machine<Gait, GaitInput>) => {
	const ids = mesh.waypoints;
	const standing = ids.map(at);
	const states: Record<string, StateDef<Spot, Input>> = {};
	const common = { place: (e: { at: string }) => at(e.at) };
	for (const id of ids) {
		states[at(id)] = {
			to: [...standing, ...mesh.neighbours(id).map((n) => along(id, n))],
			on: { ...common, 'set-off': (e) => e.into }
		};
		for (const n of mesh.neighbours(id)) {
			states[along(id, n)] = {
				to: [
					...standing,
					along(id, n),
					halted(id, n),
					...mesh.neighbours(n).map((c) => along(n, c))
				],
				child: gait,
				on: {
					...common,
					'set-off': (e) => e.into,
					pass: (e) => e.into,
					halt: (e) => e.into,
					arrive: (e) => at(e.at)
				}
			};
			states[halted(id, n)] = {
				to: [...standing, along(id, n), along(n, id)],
				on: { ...common, 'set-off': (e) => e.into }
			};
		}
	}
	return states;
};

export const createTraveller = (ground: Ground) => {
	const { mesh, speeds, start } = ground;
	const nameOf = (id: string) => ground.called?.(id) ?? id;
	const gait = new Machine<Gait, GaitInput>({
		id: 'gait',
		initial: 'walking',
		states: {
			walking: { to: ['riding'], on: { ride: () => 'riding' } },
			// a ride cannot be left half way: it carries on to its end
			riding: { to: ['walking'], on: { walk: () => 'walking' } }
		}
	});
	const machine = new Machine<Spot, Input>({
		id: ground.id,
		initial: at(start),
		states: travellerStates(mesh, gait) as Record<Spot, StateDef<Spot, Input>>
	});
	machine.start();

	let node: string | undefined = start;
	let here: Vec3Tuple = [...ground.waypoint(start).at];
	const aim = (from: Vec3Tuple, point: Vec3Tuple) =>
		Math.atan2(point[0] - from[0], point[2] - from[2]);
	let heading = aim(here, ground.waypoint(start).look);
	/** The journey: its hops in turn, the legs of them all, and how far along each ends. */
	let journey: Segment[] = [];
	let legs: Leg[] = [];
	let ends: number[] = [];
	let part = 0;
	let travelled = 0;
	let total = 0;
	let target: string | undefined;
	let running = false;
	/** How much faster than its usual pace it goes (hurrying home, reduced motion). */
	let rate = 1;
	/** How far it has walked on its feet in all, for the steps and the bob of the eyes. */
	let walked = 0;
	/** Where it was going, if it stopped between waypoints. */
	let stranded: { to: string } | undefined;
	/** Phase of the walk cycle, in radians. */
	let phase = 0;
	let sinceStep = 0;
	/** The last waypoint passed or stood at: where it is put back if it is knocked back. */
	let safe = start;
	/** Something has it frozen where it is, on its way or not. */
	let held = false;
	const arrivals = new Set<(node: string) => void>();
	const steps = new Set<() => void>();
	const watchers = new Set<(at: Passage) => void>();
	const announce = (kind: Passage['kind'], place: string) => {
		for (const run of watchers) run({ kind, node: place });
	};

	const face = (point: Vec3Tuple) => {
		heading = aim(here, point);
	};

	/** Lay a journey out: its hops, where each ends along the whole. */
	const lay = (hops: Segment[]) => {
		journey = hops;
		legs = hops.flatMap((h) => h.legs);
		let run = 0;
		ends = hops.map((h) => (run += h.length));
		total = run;
		travelled = 0;
		part = 0;
	};

	const arrive = () => {
		const done = target!;
		node = done;
		safe = done;
		stranded = undefined;
		here = [...ground.waypoint(done).at];
		legs = [];
		journey = [];
		target = undefined;
		machine.send({ type: 'arrive', at: done });
		// it stops where it is, looking at what the place is for
		face(ground.waypoint(done).look);
		announce('arrived', done);
		for (const run of arrivals) run(done);
	};

	/** The hops of a way from one waypoint to another, if there is one. */
	const hopsBetween = (from: string, to: string): Segment[] | undefined => {
		const path = mesh.itinerary(from, to);
		return path && mesh.hopsAlong(path).map((h) => segment(h.from, h.to, h.legs));
	};

	return {
		machine,
		get at() {
			return here;
		},
		get heading() {
			return heading;
		},
		/** The last waypoint it passed or stood at. */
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
		/** The waypoint it is standing at, or nothing while it is on its way. */
		get node() {
			return node;
		},
		get target() {
			return target;
		},
		get state(): Stance {
			return machine.state.startsWith('along:') ? gait.state : 'idle';
		},
		get phase() {
			return phase;
		},
		get running() {
			return running;
		},
		/** How fast it is going, 0 (standing) to 1 (running). */
		get pace() {
			if (this.state === 'idle' || held) return 0;
			return this.state === 'riding' ? 0.3 : running ? 1 : 0.55;
		},

		/**
		 * Set off for a waypoint, by name or id. `via` names waypoints to pass on the way, in order,
		 * for when one of several ways between two places is the one wanted.
		 */
		go(where: string, run = false, via: readonly string[] = []): Told {
			const goal = ground.find(where);
			if (!goal) return { ok: false, error: `no place called '${where}'` };
			if (this.state === 'riding') return { ok: false, error: 'wait: you are on a ride' };
			if (node === goal) return { ok: false, error: `you are already at ${nameOf(goal)}` };
			let way: Segment[] | undefined;
			const between = !node && journey.length;
			if (node) {
				const stops = [node, ...via, goal];
				const hops = stops.slice(1).map((to, i) => hopsBetween(stops[i], to));
				way = hops.every((h) => h) ? hops.flatMap((h) => h!) : undefined;
			} else if (between) {
				// on to where it was going, or back to where it came from, whichever is shorter
				const [first, last] = [journey[0].from, journey[journey.length - 1].to];
				const gone = journey.slice(0, part + 1).map((h, i) => {
					const within = i === part ? travelled - (ends[i - 1] ?? 0) : h.length;
					return within >= h.length ? h : segment(h.from, h.to, upTo(h.legs, within));
				});
				const ahead = journey.slice(part).map((h, i) => {
					if (i) return h;
					const within = travelled - (ends[part - 1] ?? 0);
					return segment(h.from, h.to, remaining(h.legs, within));
				});
				const [forward, back] = [hopsBetween(last, goal), hopsBetween(first, goal)];
				const options = [
					forward ? [...ahead, ...forward] : undefined,
					back ? [...gone.map(turned).reverse(), ...back] : undefined
				].filter((hops): hops is Segment[] => !!hops);
				way = options.sort(
					(a, b) => a.reduce((n, h) => n + h.length, 0) - b.reduce((n, h) => n + h.length, 0)
				)[0];
			}
			if (!way) return { ok: false, error: `there is no way to ${nameOf(goal)} on foot yet` };
			const departing = node;
			lay(way);
			target = goal;
			running = run;
			node = undefined;
			stranded = undefined;
			machine.send({ type: 'set-off', into: along(way[0].from, way[0].to) });
			if (departing) announce('departed', departing);
			return { ok: true, seconds: secondsFor(legs, speeds, run), to: goal };
		},

		/** How much faster than its usual pace it goes. */
		get rate() {
			return rate;
		},
		set rate(by: number) {
			rate = by;
		},
		/** How far it has walked on its feet, in all. */
		get walked() {
			return walked;
		},

		/** Change pace on the way. */
		setRunning: (run: boolean) => void (running = run),

		/** Stop where it is, if it is on the ground; a ride goes on to its end. */
		stop(facingOn = false): boolean {
			if (this.state !== 'walking' || !target) return false;
			const next = ground.waypoint(target);
			stranded = { to: target };
			target = undefined;
			machine.send({ type: 'halt', into: halted(journey[part].from, journey[part].to) });
			node = undefined;
			// something on the way is being watched: keep looking at it, not up at where you were bound
			if (!facingOn) face(next.look);
			return true;
		},

		/** Put it at a waypoint with no walk (carried there). */
		place(id: string) {
			node = id;
			safe = id;
			held = false;
			here = [...ground.waypoint(id).at];
			legs = [];
			journey = [];
			target = undefined;
			stranded = undefined;
			machine.send({ type: 'place', at: id });
			face(ground.waypoint(id).look);
		},

		/** Back to where a visit begins. */
		reset() {
			this.place(start);
		},

		/** Turn toward a point. */
		face,

		step(dt: number) {
			if (!target || held) return;
			const riding = this.state === 'riding';
			const speed = (riding ? speeds.ride : running ? speeds.run : speeds.walk) * rate;
			travelled += speed * dt;
			if (!riding) walked += speed * dt;
			const where = pointAt(legs, travelled);
			const moved = Math.hypot(where.at[0] - here[0], where.at[2] - here[2]);
			here = where.at;
			// on past a waypoint: the next hop of the journey
			while (part < journey.length - 1 && travelled >= ends[part]) {
				const passed = journey[part].to;
				part++;
				safe = passed;
				machine.send({ type: 'pass', into: along(journey[part].from, journey[part].to) });
				announce('passed', passed);
			}
			// it turns to face the way it goes, not all at once
			if (moved > 0.001) {
				let turn = where.heading - heading;
				while (turn > Math.PI) turn -= Math.PI * 2;
				while (turn < -Math.PI) turn += Math.PI * 2;
				heading += turn * Math.min(1, dt * 9);
			}
			// the gait follows the leg it is on
			if (where.kind === 'ride') machine.send({ type: 'ride' });
			else if (riding) machine.send({ type: 'walk' });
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

		/** Told of every waypoint it sets off from, passes or reaches. Returns what stops listening. */
		onWaypoint: (run: (at: Passage) => void) => {
			watchers.add(run);
			return () => void watchers.delete(run);
		},
		/** Told whenever it reaches a waypoint. Returns what stops listening. */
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

export type Traveller = ReturnType<typeof createTraveller>;
