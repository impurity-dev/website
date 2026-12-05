/**
 * The fall (TUTORIAL 16.1, step 7): off the edge past the shutter and down into the chasm, the
 * city sinking round you. Three times something of it comes at you, and a word must be typed
 * before it lands (`QUICK`, the Watcher's challenge shape that QUORUM's vote taught): a slab of
 * the street thrown at you, a tentacle out of the chasm's wall, a block of the shutter's building
 * from above. Typed in time, you twist clear; missed or mistyped, it hits (signal lost, never
 * below a floor). Then a green portal opens under you (`RIFT`), a ring of voxels round a light,
 * and you go through. All of it on one clock from the beat `fall`; the camera's way down is
 * `fallingAt`, each attack's flight `attackAt`. Pure.
 */
import type { Pose } from '$lib/engine/cameras/director';
import type { Vec3Tuple } from '$lib/engine/shared/math';
import { CHASE_EDGE } from './chase';
import { rng } from '$lib/engine/shared/rng';
import { Blocks, Material } from '$lib/engine/voxels/town';
import { ACROSS, COARSE, FINE, FLOOR, GATE, STREET_FEET, streetPoint } from './layout';

/** The eyes over the feet (as in `stands.ts`). */
const EYES = 6.4;

/**
 * The fall's shape: a few strides off the edge (`run`, to `off` along the street), then down,
 * gathering speed (`g`) to a steady `speed`, drifting on (`drift`) toward the far side.
 */
export const FALL = { run: 0.7, off: GATE.s - 3, g: 12, speed: 12, drift: 2 } as const;

/** One of the fall's quick-time events: what to type, what comes, from when and for how long. */
export type Quick = {
	word: string;
	/** What comes: the fall's are `slab`, `lash` and `block` (drawn by the street); others are told. */
	attack: string;
	at: number;
	seconds: number;
	/** What is seen coming, said as it comes. */
	coming: string;
};

export const QUICK: readonly Quick[] = [
	{
		word: 'dodge',
		attack: 'slab',
		at: 1.8,
		seconds: 4,
		coming: 'a slab of the street tears loose and comes at you, end over end.'
	},
	{
		word: 'kill -9 lash',
		attack: 'lash',
		at: 6.6,
		seconds: 4,
		coming: 'the chasm wall grows a tentacle, and it reaches for you.'
	},
	{
		word: 'roll',
		attack: 'block',
		at: 11.4,
		seconds: 4,
		coming:
			'above you, a whole block of the building that was behind the shutter, falling faster than you.'
	}
];

/** Seconds of the beat `fall`: the last attack, and a moment after. */
export const FALL_SECONDS = 16;

/** The portal: how long it takes to open, and when (into the beat `through`) you reach it. */
export const RIFT = { forms: 1.4, reached: 2.6, radius: 9, below: 9 } as const;

/** How far down the feet have fallen `t` seconds after leaving the edge. */
const dropAt = (t: number) => {
	const fast = FALL.speed / FALL.g;
	if (t <= fast) return 0.5 * FALL.g * t * t;
	return 0.5 * FALL.g * fast * fast + FALL.speed * (t - fast);
};

/** Where the feet are `t` seconds into the fall, in `[u, y, s]` on the street's grid. */
export const fallingFeet = (t: number): Vec3Tuple => {
	const [u, edge] = CHASE_EDGE;
	if (t <= FALL.run) return [u, STREET_FEET, edge + (FALL.off - edge) * (t / FALL.run)];
	const down = t - FALL.run;
	return [u, STREET_FEET - dropAt(down), FALL.off - FALL.drift * down];
};

/** A point of the street's grid, `[u, y, s]`, in the world. */
const world = ([u, y, s]: Vec3Tuple): Vec3Tuple => streetPoint(s, u, y);

/** Where the eyes are `t` seconds into the fall (across both beats, `fall` and `through`), and what they look at: on, and down. */
export const fallingAt = (t: number): Pose => {
	const [u, y, s] = fallingFeet(t);
	const down = Math.min(1, Math.max(0, (t - FALL.run) / 1.5));
	return {
		position: world([u, y + EYES, s]),
		target: world([u, y + EYES - 10 - 22 * down, s - 30 + 18 * down])
	};
};

/** Where the portal opens, on the street's grid: under you, where you will be when you reach it. */
export const riftGrid = (): Vec3Tuple => {
	const [u, y, s] = fallingFeet(FALL_SECONDS + RIFT.reached);
	return [u, y - RIFT.below + EYES, s];
};

/** Where the portal opens, in the world. */
export const riftAt = (): Vec3Tuple => world(riftGrid());

/** Where what the city throws is built, out of sight under the street's start (`HURL_Y` in the town shader is its height). */
export const HURL_REF: Vec3Tuple = [0, FLOOR - 20, 0];

/** The slab the city throws: a piece of its road, a painted stripe on it, broken concrete under. */
export const hurled = (blocks: Blocks) => {
	const [u0, y0, s0] = HURL_REF;
	for (let u = -3 + FINE / 2; u < 3; u += FINE)
		for (let s = -2.25 + FINE / 2; s < 2.25; s += FINE)
			for (const dy of [-FINE / 2, FINE / 2]) {
				// a ragged edge: some corners broken off
				if (Math.abs(u) > 2.2 && Math.abs(s) > 1.5 && (u * 7 + s * 3) % 2 > 1) continue;
				blocks.add(u0 + u, y0 + dy, s0 + s, FINE, Material.Hurl, 0.91, 0.5);
			}
};

/** The portal's ring: green cubes lying round where it opens, two deep, ragged, and shards round it. */
export const riftRing = (blocks: Blocks) => {
	const [cu, cy, cs] = riftGrid();
	const random = rng(77);
	const r = RIFT.radius;
	for (let u = -r - 1; u < r + 1; u += FINE)
		for (let s = -r - 1; s < r + 1; s += FINE) {
			const d = Math.hypot(u, s);
			if (d < r - 0.75 || d > r + 0.75) continue;
			blocks.add(cu + u, cy, cs + s, FINE, Material.Portal, random(), 0.5);
			blocks.add(cu + u, cy + FINE, cs + s, FINE, Material.Portal, random(), 0.5);
			if (random() < 0.3)
				blocks.add(cu + u, cy + FINE * 2, cs + s, FINE, Material.Portal, random(), 0.5);
		}
	for (let k = 0; k < 28; k++) {
		const angle = random() * Math.PI * 2;
		const d = r + 2 + random() * 3;
		blocks.add(
			cu + Math.cos(angle) * d,
			cy + (random() - 0.5) * 4,
			cs + Math.sin(angle) * d,
			COARSE,
			Material.Portal,
			random(),
			0.5
		);
	}
};

/** How an attack went: dodged or hit, and when (seconds into the fall). */
export type Outcome = { how: 'dodge' | 'hit'; at: number };

/**
 * Where attack `i` is `t` seconds into the fall: its centre in the world, how far it has
 * turned over, and whether it is shown. It flies from where it starts to the eyes, arriving as
 * its time runs out; dodged, it veers past; once past or landed, it is gone.
 */
export const attackAt = (
	i: number,
	t: number,
	outcome: Outcome | undefined
): { at: Vec3Tuple; spin: number; shown: boolean } => {
	const quick = QUICK[i];
	const end = outcome?.at ?? quick.at + quick.seconds;
	const k = (t - quick.at) / (end - quick.at);
	const eyes = fallingAt(Math.min(t, end)).position;
	// where it comes from: out of what is ahead of you, where you are looking, so you see it come
	const look = fallingAt(quick.at);
	const ahead = look.target.map((v, k) => v - look.position[k]);
	const far = Math.hypot(...ahead) || 1;
	const [dx, dy, dz] = ahead.map((v) => (v / far) * 45);
	const side = quick.attack === 'lash' ? -12 : quick.attack === 'slab' ? 12 : 0;
	const rise = quick.attack === 'block' ? 18 : 0;
	const from: Vec3Tuple = [
		eyes[0] + dx + ACROSS[0] * side,
		eyes[1] + dy + rise,
		eyes[2] + dz + ACROSS[1] * side
	];
	// dodged, it goes past you by a body's width
	const miss = outcome?.how === 'dodge' ? 7 : 0;
	const to: Vec3Tuple = [eyes[0] - ACROSS[0] * miss, eyes[1] - 2, eyes[2] - ACROSS[1] * miss];
	const past = outcome?.how === 'dodge' ? Math.max(0, t - end) * 30 : 0;
	const f = Math.min(1, Math.max(0, k));
	const at: Vec3Tuple = [
		from[0] + (to[0] - from[0]) * f - ACROSS[0] * past,
		from[1] + (to[1] - from[1]) * f - past,
		from[2] + (to[2] - from[2]) * f - ACROSS[1] * past
	];
	const shown =
		t >= quick.at && (outcome ? t < end + (outcome.how === 'dodge' ? 0.8 : 0.25) : t < end + 0.25);
	return { at, spin: (t - quick.at) * 3.1, shown };
};
