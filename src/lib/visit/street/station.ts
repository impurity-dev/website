/**
 * The elevated line and its station: the line comes in past the calm city on its viaduct, runs
 * into a tunnel through the blocks behind the street, and out across the street a storey up,
 * where the station bridges it (IRIS-MAE: a platform on the shut end's side, a canopy, ticket
 * gates, and stairs down the left-hand pavement to the street); then on into the tunnel on the
 * far side. Pure: cubes on the street's grid.
 */
import { rng } from '$lib/engine/shared/rng';
import { Blocks, Material } from '$lib/engine/voxels/town';
import type { Vec3Tuple } from '$lib/engine/shared/math';
import { BORE, box, COARSE, FINE, FLOOR, HALF, LINE, PAVED, putter, RAIL } from './layout';
import { TRAIN, TRAIN_DECK } from './train';
import { ARCHES } from './quarter';

/** The platform: on the near side of the line, bridging the street, its top level with the train's floor. */
export const PLATFORM = {
	s0: RAIL.s - TRAIN.half - 6,
	s1: RAIL.s - TRAIN.half,
	top: TRAIN_DECK
} as const;

/** The stairs down to the street: against the left-hand wall, down toward the shut end. */
export const STAIRS = { u0: -HALF, u1: -HALF + 3.75, rise: 0.75, run: 1.125 } as const;

/** How many steps, and where the bottom one lands. */
export const STEPS = Math.ceil((PLATFORM.top - PAVED) / STAIRS.rise);
export const STAIRS_FOOT = PLATFORM.s0 - STEPS * STAIRS.run;

/** The ticket gates, on the platform before the stairs: units across it, a way between each. */
export const GATES = {
	s: PLATFORM.s0 + 2.25,
	units: [-HALF + 0.75, -HALF + 4.5, -HALF + 8.25]
} as const;

/** Where feet stand on the way down, in `[u, y, s]`: the platform, the gates, the top and foot of the stairs. */
const MIDDLE = (STAIRS.u0 + STAIRS.u1) / 2;
export const STATION_FEET: Record<'platform' | 'gates' | 'stairtop' | 'stairfoot', Vec3Tuple> = {
	platform: [-3, PLATFORM.top + 0.35, (PLATFORM.s0 + PLATFORM.s1) / 2],
	gates: [MIDDLE, PLATFORM.top + 0.35, GATES.s],
	stairtop: [MIDDLE, PLATFORM.top + 0.35, PLATFORM.s0 + 0.375],
	stairfoot: [MIDDLE, PAVED + 0.35, STAIRS_FOOT - 0.75]
};

/** Inside the line's tunnel through the buildings: nothing else may be laid there. */
export const inBore = (u: number, y: number, s: number) =>
	Math.abs(s - RAIL.s) < BORE.half && y > BORE.low && y < BORE.high && Math.abs(u) > HALF - 2;

/** The viaduct: a deck the whole way, the rails on it, and posts for the wires over it. */
const line = (blocks: Blocks) => {
	const put = putter(blocks, 0.37, RAIL.y + 4);
	const [from, to] = [-LINE.behind - 20, LINE.start + 60];
	// the deck: fine where it is seen up close, coarse out past the calm city (the same top)
	box(
		put,
		[from, LINE.near],
		[RAIL.y - 1.5, RAIL.y + FINE],
		[RAIL.s - 4.5, RAIL.s + 4.5],
		Material.Concrete
	);
	box(
		put,
		[LINE.near, to],
		[RAIL.y + FINE - 2 * COARSE, RAIL.y + FINE],
		[RAIL.s - 4.5, RAIL.s + 4.5],
		Material.Concrete,
		COARSE
	);
	for (const ds of [-2.25, 2.25])
		box(
			put,
			[from, to],
			[RAIL.y + FINE, RAIL.y + 1.5],
			[RAIL.s + ds - 0.375, RAIL.s + ds + 0.375],
			Material.Metal
		);
	// out in the open: pillars down to the ground, and posts for the wires
	for (let u = LINE.tunnel + 6; u < to; u += 18) {
		box(
			put,
			[u - 1.5, u + 1.5],
			[FLOOR, RAIL.y - 1.5],
			[RAIL.s - 1.5, RAIL.s + 1.5],
			Material.Concrete,
			COARSE
		);
		box(
			put,
			[u, u + FINE],
			[RAIL.y, RAIL.y + TRAIN.high + 4],
			[RAIL.s + 5.25, RAIL.s + 6],
			Material.Metal
		);
		box(
			put,
			[u, u + FINE],
			[RAIL.y + TRAIN.high + 3.25, RAIL.y + TRAIN.high + 4],
			[RAIL.s - 1, RAIL.s + 6],
			Material.Metal
		);
	}
	// under the station: a girder across the street
	box(put, [-HALF, HALF], [RAIL.y - 3, RAIL.y - 1.5], [RAIL.s - 4.5, RAIL.s + 4.5], Material.Trim);
};

/** The tunnels: lined, dark, a lamp every few strides along each wall. */
const tunnels = (blocks: Blocks) => {
	const put = putter(blocks, 0.29, BORE.high);
	// on the left, out of the buildings' backs onto the arches over the quarter, and into the
	// city again past it
	for (const [from, to] of [
		[HALF - 2, LINE.tunnel],
		[ARCHES.u1, -(HALF - 2)],
		[-LINE.behind - 20, ARCHES.u0]
	] as const) {
		for (let u = from + FINE / 2; u < to; u += FINE) {
			const lamp = Math.round(u / FINE) % 12 === 0;
			for (let y = BORE.low + FINE / 2; y < BORE.high; y += FINE)
				for (const s of [RAIL.s - BORE.half + FINE / 2, RAIL.s + BORE.half - FINE / 2])
					put(
						u,
						y,
						s,
						lamp && Math.abs(y - (RAIL.y + 7)) < FINE ? Material.Cool : Material.Concrete
					);
			for (let s = RAIL.s - BORE.half + FINE / 2; s < RAIL.s + BORE.half; s += FINE)
				put(u, BORE.high - FINE / 2, s, Material.Concrete);
		}
	}
	// over the open-air end of the near tunnel, a block it runs into, so it is a tunnel
	blocks.keepOut = inBore;
	box(
		putter(blocks, 0.62, RAIL.y + 40),
		[HALF + 78, LINE.tunnel],
		[FLOOR, RAIL.y + 34],
		[RAIL.s - 22, RAIL.s + 22],
		Material.Concrete,
		COARSE,
		true
	);
	blocks.keepOut = undefined;
};

/** The station: the platform, its edge, its canopy and lights, the gates, the fence and the stairs. */
const station = (blocks: Blocks) => {
	const put = putter(blocks, 0.81, PLATFORM.top + 15);
	const { s0, s1, top } = PLATFORM;
	// the platform, the yellow line along its edge
	box(put, [-HALF, HALF], [top - 1.5, top], [s0, s1], Material.Stone);
	for (let u = -HALF + FINE / 2; u < HALF; u += FINE)
		put(u, top - FINE / 2, s1 - FINE * 1.5, Material.Paint);
	// a fence along its back, open where the stairs go down
	for (let u = STAIRS.u1 + FINE / 2; u < HALF; u += FINE)
		for (let y = top + FINE / 2; y < top + 2.5; y += FINE)
			put(u, y, s0 + FINE / 2, Material.Metal, FINE / 2);
	// the canopy over the platform and the line, pillars, and its lights
	box(
		put,
		[-HALF, HALF],
		[top + 13.5, top + 14.25],
		[s0, RAIL.s + TRAIN.half + 1.5],
		Material.Metal
	);
	for (const u of [-HALF + 0.75, HALF - 0.75])
		box(put, [u - 0.375, u + 0.375], [top, top + 13.5], [s0 + 0.75, s0 + 1.5], Material.Metal);
	for (let u = -HALF + 3; u < HALF - 2; u += 6)
		box(put, [u, u + 2.25], [top + 12.75, top + 13.5], [s0 + 2.25, s0 + 3], Material.Cool);
	// the ticket gates: low units with a lit top, a way between each
	for (const u of GATES.units) {
		box(
			put,
			[u - 0.375, u + 0.375],
			[top, top + 2.25],
			[GATES.s - 1.5, GATES.s + 1.5],
			Material.Metal
		);
		put(u, top + 2.625, GATES.s - 1.125, Material.Screen);
	}
	// the stairs: treads down to the pavement, a stringer and a handrail on the street side
	const stair = putter(blocks, 0.54, top);
	for (let k = 0; k < STEPS; k++) {
		const y = top - (k + 1) * STAIRS.rise;
		const s = s0 - k * STAIRS.run;
		box(
			stair,
			[STAIRS.u0, STAIRS.u1],
			[Math.max(y, FLOOR), y + STAIRS.rise],
			[s - STAIRS.run, s],
			Material.Stone
		);
		for (let ds = 0; ds < STAIRS.run; ds += FINE / 2)
			stair(STAIRS.u1 + FINE / 4, y + 3, s - ds, Material.Metal, FINE / 2);
	}
};

/** The calm city the ride goes past: blocks either side of the line, some below it, some over it. */
const city = (blocks: Blocks) => {
	const random = rng(23);
	for (const side of [1, -1] as const)
		for (const [near, far] of [
			[9, 30],
			[36, 70]
		] as const) {
			let u = LINE.tunnel + 4;
			while (u < LINE.near + 60) {
				const wide = 12 + Math.floor(random() * 4) * 4.5;
				const deep = (far - near) * (0.6 + random() * 0.4);
				const storeys = near < 20 ? 1 + Math.floor(random() * 5) : 4 + Math.floor(random() * 10);
				const top = FLOOR + storeys * 9;
				const seed = random();
				const put = putter(blocks, seed, top);
				const face = RAIL.s + side * near;
				const back = RAIL.s + side * (near + deep);
				const [s0, s1] = side > 0 ? [face, back] : [back, face];
				// the face toward the line: bands and windows, some lit
				const sFace = side > 0 ? s0 + COARSE / 2 : s1 - COARSE / 2;
				for (let y = FLOOR + COARSE / 2, row = 0; y < top; y += COARSE, row++)
					for (let x = u + COARSE / 2, col = 0; x < u + wide - 3; x += COARSE, col++) {
						const window = row % 6 >= 2 && row % 6 <= 4 && col % 2 === 1;
						const h = Math.sin(seed * 9301 + col * 49.3 + Math.floor(row / 6) * 13.1) * 43758.5;
						const r = h - Math.floor(h);
						put(
							x,
							y,
							sFace,
							window
								? r < 0.3
									? Material.Warm
									: r < 0.4
										? Material.Cool
										: Material.Glass
								: row % 6 === 0
									? Material.Stone
									: Material.Concrete,
							COARSE
						);
					}
				box(put, [u, u + wide - 3], [top - COARSE, top], [s0, s1], Material.Roof, COARSE, true);
				// now and then a sign of neon along the roof's edge
				if (random() < 0.4)
					for (let x = u + 1.5; x < u + wide - 4.5; x += COARSE)
						put(x, top + COARSE / 2, sFace, Material.Neon, COARSE);
				u += wide;
			}
		}
};

/**
 * The outskirts the train races in past, from far off to the calm city: blocks facing the line,
 * coarser than the city's, lit windows here and there, gaps of open ground between them.
 */
const outskirts = (blocks: Blocks) => {
	const random = rng(29);
	const BIG = COARSE * 2;
	for (const side of [1, -1] as const) {
		let u = LINE.near + 64;
		while (u < LINE.start + 60) {
			const wide = 18 + random() * 24;
			// now and then open ground: it is country out here, not all city
			if (random() < 0.25) {
				u += wide;
				continue;
			}
			const near = 12 + random() * 22;
			const top = FLOOR + (2 + Math.floor(random() * 14)) * 9;
			const seed = random();
			const put = putter(blocks, seed, top);
			const face = RAIL.s + side * near;
			for (let y = FLOOR + BIG / 2, row = 0; y < top; y += BIG, row++)
				for (let x = u + BIG / 2, col = 0; x < u + wide; x += BIG, col++) {
					const lit =
						row % 3 === 1 && col % 2 === 0 && Math.sin(seed * 977 + row * 7.1 + col * 3.3) > 0.4;
					put(
						x,
						y,
						face,
						lit ? Material.Warm : row % 3 === 0 ? Material.Stone : Material.Concrete,
						BIG
					);
				}
			const back = face + side * 18;
			box(
				put,
				[u, u + wide],
				[top - BIG, top],
				side > 0 ? [face, back] : [back, face],
				Material.Roof,
				BIG,
				true
			);
			u += wide + random() * 10;
		}
	}
};

/** Everything of the line and its station. */
export const railway = (blocks: Blocks) => {
	station(blocks);
	line(blocks);
	tunnels(blocks);
	city(blocks);
	outskirts(blocks);
};
