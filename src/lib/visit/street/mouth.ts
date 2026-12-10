/**
 * The Watcher's mouths: rings of voxel teeth round a throat, set in a lip of gum, gnashing. The
 * great one lies under the end of the street, where the shutter and the city beyond it fall, and
 * what you are falling toward when the green portal catches you. Its throat is not voxels but a
 * disc drawn by the `throat` shader (`throat.ts`). The town shader moves the teeth, by the numbers
 * here (`MOUTHS` and `GNASH`, mirrored in `town.vertex.wgsl` and tested equal). Pure.
 */
import type { Vec3Tuple } from '$lib/engine/shared/math';
import { rng } from '$lib/engine/shared/rng';
import { Blocks, Material } from '$lib/engine/voxels/town';

/** A mouth: its middle on the street's grid (`[u, y, s]`), the way it faces, and how wide. */
export type Mouth = { at: Vec3Tuple; facing: Vec3Tuple; radius: number };

/** Every mouth there is: a cube's seed says which it is part of (`seedOf`). The first is the great one. */
export const MOUTHS: readonly Mouth[] = [{ at: [0, -300, -105], facing: [0, 1, 0], radius: 125 }];
export const GREAT = MOUTHS[0];

/**
 * How they bite. Each ring `rate` times a second, a third of a bite behind the one outside it:
 * open until `from` of the way round, shut by `shut`, open again from `part`. A tooth's tip comes
 * `close` of the radius inward and `lift` of it forward. The great one also takes the shutter:
 * every ring shut `chomp` seconds after it gives way, held for `held`.
 */
export const GNASH = {
	rate: 0.8,
	from: 0.55,
	shut: 0.82,
	part: 0.88,
	close: 0.2,
	lift: 0.12,
	chomp: 4.9,
	closing: 0.5,
	held: 1.1,
	/** Seconds the great mouth takes to open, as the shutter goes. */
	opens: 2.5
} as const;

/** Its rings, outermost first: where the teeth are rooted, how deep, how long, how thick, how many. */
export const RINGS = [
	{ out: 1, deep: 0, long: 0.4, thick: 0.14, teeth: 13 },
	{ out: 0.68, deep: 0.14, long: 0.28, thick: 0.11, teeth: 10 },
	{ out: 0.43, deep: 0.28, long: 0.18, thick: 0.08, teeth: 7 }
] as const;

/** The throat behind the teeth: how wide (past the gums, so nothing shows through), and how deep, as parts of the radius. */
export const THROAT = { radius: 1.15, deep: 0.4 } as const;

const smooth = (a: number, b: number, x: number) => {
	const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
	return k * k * (3 - 2 * k);
};

/** How shut ring `ring` is at `time`, 0 (gaping) to 1. */
export const gnashAt = (time: number, ring: number) => {
	const turn = time * GNASH.rate - ring / RINGS.length;
	const k = turn - Math.floor(turn);
	return smooth(GNASH.from, GNASH.shut, k) * (1 - smooth(GNASH.part, 1, k));
};

/** How shut the great mouth is on the shutter, `since` seconds after it gave way. */
export const chompAt = (since: number) =>
	smooth(GNASH.chomp - GNASH.closing, GNASH.chomp, since) *
	(1 - smooth(GNASH.chomp + GNASH.held, GNASH.chomp + GNASH.held + GNASH.closing, since));

/** How far open the great mouth is, `t` seconds after the shutter gave way (0 to 1; none: not yet). */
export const mouthOpen = (t: number | undefined) =>
	t === undefined ? 0 : Math.min(1, Math.max(0, t / GNASH.opens));

/** The seed of a cube of mouth `mouth`'s ring `ring`: both can be read back from it. */
export const seedOf = (mouth: number, ring: number, chance: number) =>
	(mouth + (ring + 0.005 + chance * 0.99) / RINGS.length) / 16;

const cross = ([ax, ay, az]: Vec3Tuple, [bx, by, bz]: Vec3Tuple): Vec3Tuple => [
	ay * bz - az * by,
	az * bx - ax * bz,
	ax * by - ay * bx
];

const unit = (v: Vec3Tuple) => v.map((k) => k / Math.hypot(...v)) as Vec3Tuple;

/** Two ways across a mouth, at right angles to where it faces and to each other. */
export const across = (facing: Vec3Tuple): [Vec3Tuple, Vec3Tuple] => {
	const n = unit(facing);
	const a = unit(cross(n, Math.abs(n[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0]));
	return [a, cross(n, a)];
};

/** The cubes of mouth `index`: each ring's gum and teeth, and the lip round it all. */
export const mouthBlocks = (blocks: Blocks, index: number) => {
	const { at, facing, radius } = MOUTHS[index];
	const n = unit(facing);
	const [a, b] = across(facing);
	const random = rng(91 + index);
	// cubes a twenty-eighth of the radius, kept to the grid's sizes
	const size = Math.max(0.75, Math.round(radius / 28 / 0.75) * 0.75);
	/** A cube `out` from the middle at bearing `turn`, `forward` along its facing. */
	const lay = (
		turn: number,
		out: number,
		forward: number,
		cube: number,
		material: typeof Material.Gum | typeof Material.Tooth,
		ring: number,
		along: number
	) => {
		const [c, s] = [Math.cos(turn) * out, Math.sin(turn) * out];
		const p = at.map((v, i) => v + a[i] * c + b[i] * s + n[i] * forward);
		blocks.add(p[0], p[1], p[2], cube, material, seedOf(index, ring, random()), along);
	};
	RINGS.forEach((ring, r) => {
		const root = ring.out * radius;
		const deep = -ring.deep * radius;
		// the gum it is rooted in: a thick band, lumpy, `along` how far out in it
		const round = Math.ceil((Math.PI * 2 * root) / size);
		for (let i = 0; i < round; i++)
			for (let k = 0; k < 4; k++) {
				const turn = ((i + random() * 0.6) / round) * Math.PI * 2;
				const swell = Math.sin(turn * 9 + r) * size * 0.7;
				lay(
					turn,
					root + k * size,
					deep - random() * size * 1.5 + swell,
					size,
					Material.Gum,
					r,
					k / 4
				);
			}
		// the teeth: solid fangs tapering from the gum in toward the middle and forward, gaps
		// between them, no two alike
		for (let i = 0; i < ring.teeth; i++) {
			const turn = ((i + (r % 2) * 0.5 + (random() - 0.5) * 0.15) / ring.teeth) * Math.PI * 2;
			const long = ring.long * radius * (i % 2 ? 0.7 : 1) * (0.9 + random() * 0.2);
			const wide = ring.thick * radius;
			const steps = Math.ceil(long / (size * 0.7));
			for (let k = 0; k <= steps; k++) {
				const along = k / steps;
				const out = root - long * along * 0.85;
				const forward = deep + long * along * 0.5;
				const half = Math.round((wide * (1 - along)) / size);
				for (let w = -half; w <= half; w++)
					for (const layer of [0, 1])
						lay(
							turn + (w * size * 0.85) / out,
							out,
							// ridged down its middle
							forward + (layer + (Math.abs(w) < half / 2 ? 1 : 0)) * size * 0.8,
							size,
							Material.Tooth,
							r,
							along
						);
			}
		}
	});
	// the lip: broken flesh out past the outer ring, thinning away
	const lumps = Math.round(radius * 5);
	for (let i = 0; i < lumps; i++) {
		const out = radius * (1.05 + random() * random() * 0.45);
		const forward = (random() - 0.5) * (out - radius) * 0.9;
		lay(random() * Math.PI * 2, out, forward, size * (random() < 0.2 ? 2 : 1), Material.Gum, 0, 1);
	}
};
