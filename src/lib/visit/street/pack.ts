/**
 * The tentacle people on your heels. They go where you went: your own steps are kept as a trail
 * and they follow it, so every way you take is a way they can, with nothing to walk into. Pure:
 * where you stand in, where each of them is out.
 */
import type { Vec3Tuple } from '$lib/engine/shared/math';

export const PACK = {
	many: 8,
	/** How far behind you the first comes into being, and how far apart they run. */
	start: 14,
	apart: 2.2,
	/** To each side of the trail, at most. */
	aside: 2,
	/** How far back they are knocked as one of them is killed. */
	knock: 6,
	/** As near as they come, and as far as they are ever left. */
	near: 9,
	far: 30,
	/** Their speed (you run at 32), and as they take you. */
	speed: 26,
	pounce: 70,
	/** On top of you, and held off by the snow globe. */
	on: 3.5,
	held: 8,
	/** Seconds each takes to glitch into being. */
	forming: 0.8
} as const;

/** A step is kept once this far from the last; further than `LEAP` at once, you were put there. */
const STEP = 0.8;
const LEAP = 15;

const apart = (a: Vec3Tuple, b: Vec3Tuple) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);

export type Chaser = {
	at: Vec3Tuple;
	facing: [x: number, z: number];
	/** How far it has run, for its legs; and how lately it came into being (1: only now). */
	walked: number;
	glitch: number;
};

export class Pack {
	/** Where you have been, and how far along each is. */
	private trail: { at: Vec3Tuple; along: number }[] = [];
	/** How far along the trail the first of them is. */
	private leader = 0;
	private born: (number | undefined)[] = [];
	private time = 0;
	private mode: 'chasing' | 'taking' | 'held' = 'chasing';

	get running() {
		return this.trail.length > 0;
	}

	/** Nobody, and nowhere been. */
	reset = () => {
		this.trail = [];
		this.born = [];
		this.leader = 0;
		this.mode = 'chasing';
	};

	/** After you from `here`; `behind` is a place at their backs to come at you from. */
	start = (here: Vec3Tuple, behind?: Vec3Tuple) => {
		this.reset();
		const from = behind ?? here;
		this.trail = [{ at: from, along: 0 }];
		if (behind) this.trail.push({ at: here, along: apart(behind, here) });
		this.leader = Math.max(0, this.length - PACK.start);
	};

	private get length() {
		return this.trail.at(-1)?.along ?? 0;
	}

	/** Where your feet are now. */
	see = (feet: Vec3Tuple) => {
		const last = this.trail.at(-1);
		if (!last) return;
		const far = apart(last.at, feet);
		if (far > LEAP) return this.start(feet);
		if (far >= STEP) this.trail.push({ at: feet, along: last.along + far });
	};

	/** You were caught: they have you, until you are thrown on. */
	take = () => void (this.mode = 'taking');
	/** The snow globe: they stop to look. */
	hold = () => void (this.mode = 'held');
	/** One of them put down: they fall back, never further than they are ever left. */
	push = () => void (this.leader = Math.max(this.length - PACK.far, this.leader - PACK.knock));
	/** The one in place `i` is another now: it glitches into being. */
	spawn = (i: number) => void (this.born[i] = this.time);
	/** On again. */
	loose = () => void (this.mode = 'chasing');

	step = (dt: number) => {
		this.time += dt;
		if (!this.running) return;
		const near = { chasing: PACK.near, taking: PACK.on, held: PACK.held }[this.mode];
		const speed = this.mode === 'taking' ? PACK.pounce : PACK.speed;
		const most = this.length - near;
		// never run backwards to keep their distance
		this.leader = Math.max(
			this.leader,
			Math.min(most, this.leader + speed * dt),
			this.length - PACK.far
		);
	};

	/** The point `along` the trail, and the way the trail runs there. */
	private at = (along: number) => {
		let i = 1;
		while (i < this.trail.length - 1 && this.trail[i].along < along) i++;
		const [a, b] = [this.trail[i - 1], this.trail[i]];
		const k = Math.max(0, Math.min(1, (along - a.along) / (b.along - a.along || 1)));
		const at = a.at.map((v, j) => v + (b.at[j] - v) * k) as Vec3Tuple;
		const [dx, dz] = [b.at[0] - a.at[0], b.at[2] - a.at[2]];
		const flat = Math.hypot(dx, dz) || 1;
		return { at, facing: [dx / flat, dz / flat] as [number, number] };
	};

	/** Each of them, or nothing for one with nowhere on the trail to be yet. */
	chasers = (): (Chaser | undefined)[] =>
		Array.from({ length: PACK.many }, (_, i) => {
			const along = this.leader - i * PACK.apart;
			if (this.trail.length < 2 || along < 0) return undefined;
			this.born[i] ??= this.time;
			const { at, facing } = this.at(along);
			const side = PACK.aside * (i === 0 ? 0 : i % 2 ? 1 : -1);
			return {
				at: [at[0] - facing[1] * side, at[1], at[2] + facing[0] * side],
				facing,
				walked: along,
				glitch: Math.max(0, 1 - (this.time - this.born[i]) / PACK.forming)
			};
		});

	/** The first of them, for the head to turn to. */
	head = (): Vec3Tuple | undefined => (this.trail.length < 2 ? undefined : this.at(this.leader).at);
}
