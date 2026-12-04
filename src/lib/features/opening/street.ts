/**
 * The street you land in: a narrow, calm street on the edge of the grid, west of the harbour,
 * running away from the city to the arcade at its end. A proper voxel city (the owner,
 * 2026-12-04): solid buildings, no two alike, with recessed windows (some lit), sills,
 * balconies, air conditioners, pipes, fire escapes, shopfronts under awnings or shutters,
 * parapets and rooftops crowded with tanks, antennas and dishes; more city behind them; a noodle
 * stall, vending machines, lanterns and wires across; an elevated rail over an alley near the
 * far end; and the arcade's lit front closing it off.
 *
 * Its cubes are laid on the street's own grid (`STREET_FRAME` turns them into the world), fine
 * where they are seen up close and coarse where only their bulk matters, each of a material
 * (`engine/voxels/town.ts`). Its floor is the sea's own floor (still while calm), so no ground
 * is drawn for it but the pavements. The turn reaches it like everything else: calm it is
 * cool and still; angry it is red, it sways, its lanterns go out one by one and tentacles grow
 * out of its walls.
 *
 * Pure: the layout, its cubes, and where its signs hang. The signs are words, so they are
 * drawn as text over the world (never voxel text).
 */
import { rng } from '$lib/engine/shared/rng';
import type { Vec3Tuple } from '$lib/engine/shared/math';
import { tendril } from '$lib/engine/voxels/lattice';
import { Blocks, Material, type Block, type Frame, type MaterialId } from '$lib/engine/voxels/town';

/** Where the street starts, measured from: the platform you arrive on (its middle). */
export const LANDING: Vec3Tuple = [-1085, 5.6, 300];
/** The top of the sea's floor while it is calm: what the street's feet stand on. */
export const FLOOR = 0.5;
/** The feet over the floor (as on the causeway, feet stand a little over what is under them). */
export const STREET_FEET = FLOOR + 1.1;

/** Which way the street runs: from the landing, straight away from the harbour. */
const HARBOUR_XZ = [-624, -8] as const;
export const AXIS: [number, number] = (() => {
	const [dx, dz] = [LANDING[0] - HARBOUR_XZ[0], LANDING[2] - HARBOUR_XZ[1]];
	const n = Math.hypot(dx, dz);
	return [dx / n, dz / n];
})();
/** Across the street, to its right as you walk in. */
export const ACROSS: [number, number] = [-AXIS[1], AXIS[0]];

/** Where the street begins, past the platform's rim, and how long it runs to the arcade's front. */
export const MOUTH = 30;
export const LENGTH = 150;
/** Half the street's width, wall to wall: narrow, as these streets are (on the cubes' grid). */
export const HALF = 11.25;
/** Where the elevated rail crosses, over an alley between the buildings, and how high. */
export const RAIL = { s: LENGTH - 24, y: 30, gap: 4.5 } as const;

/**
 * The train over the rail: three cars, how fast it crosses, and how long between one and the
 * next (40 to 60 seconds, never the same twice). Where it is, is worked out here and the
 * shader moves its cubes there (`trainAt`).
 */
export const TRAIN = {
	cars: 3,
	car: 16.5,
	gap: 1.5,
	speed: 48,
	every: [40, 60],
	first: 14
} as const;
/** The train's length, end to end. */
const TRAIN_LENGTH = TRAIN.cars * TRAIN.car + (TRAIN.cars - 1) * TRAIN.gap;
/** How far it is carried either side of the street: out past the city that hides it. */
const TRAIN_REACH = HALF + 40;

/**
 * Where the train is `t` seconds into the visit, as how far it is moved across the street from
 * where it was built (centred over the street), or nothing between trains. Each pass is seeded
 * by its number, so it is the same for the same moment.
 */
export const trainAt = (t: number): number | undefined => {
	const span = 2 * (TRAIN_REACH + TRAIN_LENGTH / 2);
	const crossing = span / TRAIN.speed;
	let start = TRAIN.first;
	for (let n = 0; start <= t; n++) {
		if (t < start + crossing) {
			const way = n % 2 ? -1 : 1;
			return way * ((t - start) * TRAIN.speed - span / 2);
		}
		const h = Math.sin(n * 91.7 + 3.1) * 43758.5;
		start += crossing + TRAIN.every[0] + (h - Math.floor(h)) * (TRAIN.every[1] - TRAIN.every[0]);
	}
	return undefined;
};

/** The fine cube, seen up close (a person is about eight of them tall), and the coarse one. */
export const FINE = 0.75;
export const COARSE = 1.5;
/** A storey, in fine rows (9.75 units: a door is a little taller than a person). */
const STOREY_ROWS = 13;
export const STOREY = STOREY_ROWS * FINE;

/**
 * A point of the street: `s` along it from its mouth, `u` across it (right is positive), `y`
 * up. Everything in the street is placed with this.
 */
export const streetPoint = (s: number, u: number, y: number): Vec3Tuple => {
	const along = MOUTH + s;
	return [
		LANDING[0] + AXIS[0] * along + ACROSS[0] * u,
		y,
		LANDING[2] + AXIS[1] * along + ACROSS[1] * u
	];
};

/**
 * The street's own grid: cubes are laid out in `[u, y, s]` and carried into the world here. The
 * cube's x axis is turned the other way from `u` (a cube is the same either way round), so
 * that it keeps the world's handedness and its faces stay outward.
 */
export const STREET_FRAME: Frame = {
	at: ([u, y, s]) => streetPoint(s, u, y),
	x: [-ACROSS[0], 0, -ACROSS[1]],
	z: [AXIS[0], 0, AXIS[1]]
};

/**
 * The ground the street takes, platform to the city behind the arcade: nothing of the country
 * round the city may stand in it.
 */
export const STREET_CLEARING = (() => {
	const [x, , z] = streetPoint(LENGTH / 2, 0, 0);
	return { x, z, radius: LENGTH / 2 + 160 };
})();

/** How far a point is from the street's ground (0 or less inside it). */
export const fromStreet = (x: number, z: number) =>
	Math.hypot(x - STREET_CLEARING.x, z - STREET_CLEARING.z) - STREET_CLEARING.radius;

/**
 * The street's other end: a building across it, a shutter rolled down in its ground floor and
 * a barrier before it. The street is closed: the arcade at one end, this at the other.
 */
export const GATE = { s: -18, deep: 15, storeys: 7, shutter: { half: 7.5, high: 10.5 } } as const;

/** The places you stand in the street, as distances along it from its mouth. */
export const STANDS = { mouth: 0, stall: 58, door: LENGTH - 12 } as const;
export type StreetStand = keyof typeof STANDS;

/** Where the feet stand at a place in the street. */
export const feetAt = (stand: StreetStand): Vec3Tuple => streetPoint(STANDS[stand], 0, STREET_FEET);

/** How a building's front is dressed. */
export type Style = {
	/** Windows in a bay, in fine cubes, and the pier between bays. */
	window: number;
	pier: number;
	/** Paler bands at each floor. */
	bands: boolean;
	balconies: boolean;
	fireEscape: boolean;
	/** A drainpipe down one edge. */
	pipe: boolean;
	/** The storey from which the front steps back, if it does. */
	setback?: number;
	shop: 'glass' | 'shutter';
	/** Neon tubes up an edge and along the first floor. */
	neon: boolean;
	/** On the roof. */
	tank: boolean;
	antenna: boolean;
	dish: boolean;
};

/** A building of the street's two rows. */
export type Building = {
	side: 1 | -1;
	/** From and to, along the street. */
	s0: number;
	s1: number;
	storeys: number;
	/** How deep it is, back from its front. */
	depth: number;
	seed: number;
	style: Style;
};

const styleOf = (random: () => number, storeys: number): Style => {
	const balconies = random() < 0.35;
	return {
		window: 3 + Math.floor(random() * 3),
		pier: 2 + Math.floor(random() * 2),
		bands: random() < 0.6,
		balconies,
		fireEscape: !balconies && random() < 0.45,
		pipe: random() < 0.6,
		setback: random() < 0.35 ? Math.max(3, storeys - 2 - Math.floor(random() * 2)) : undefined,
		shop: random() < 0.55 ? 'glass' : 'shutter',
		neon: random() < 0.6,
		tank: random() < 0.55,
		antenna: random() < 0.6,
		dish: random() < 0.35
	};
};

/** The two rows of buildings, mouth to arcade, with the alley the rail crosses left open. */
export const BUILDINGS: readonly Building[] = (() => {
	const random = rng(7);
	const out: Building[] = [];
	for (const side of [1, -1] as const) {
		const runs: [number, number][] = [
			[GATE.s, RAIL.s - RAIL.gap],
			[RAIL.s + RAIL.gap, LENGTH]
		];
		for (const [from, to] of runs) {
			let s = from;
			let last = 0;
			while (s < to - 6) {
				const width = Math.min(to - s, 12 + Math.floor(random() * 4) * 3);
				// never the same height as the one before it
				let storeys = 6 + Math.floor(random() * 7);
				if (storeys === last) storeys = storeys === 12 ? 7 : storeys + 1;
				last = storeys;
				out.push({
					side,
					s0: s,
					s1: s + width,
					storeys,
					depth: 13.5 + Math.floor(random() * 3) * 3,
					seed: random(),
					style: styleOf(random, storeys)
				});
				s += width;
			}
		}
	}
	return out;
})();

/** The arcade's front, closing the street: wide, ten storeys, a lit entrance in its middle. */
export const ARCADE = { s: LENGTH, half: HALF + 16, storeys: 10, door: { half: 7, high: 12 } };

/** Vending machines on the pavement: tall boxes with a lit face. */
export const VENDING: readonly { s: number; side: 1 | -1 }[] = [
	{ s: 18, side: -1 },
	{ s: 21, side: -1 },
	{ s: 46, side: 1 },
	{ s: 104, side: -1 }
];

/** The noodle stall, against the right-hand wall a little way down. */
export const STALL = { s: 70, side: 1 as const, long: 9 };

/**
 * Steam off the stall's pot: where it rises from, and the way it drifts, out from under the
 * awning into the street.
 */
export const STALL_STEAM = (() => {
	const at = streetPoint(STALL.s + 3, STALL.side * (HALF - 1.9), FLOOR + 2 * FINE + 5.4);
	const out = streetPoint(STALL.s + 3, STALL.side * (HALF - 2.9), 0);
	return { at, drift: [(out[0] - at[0]) * 1.1, (out[2] - at[2]) * 1.1] as [number, number] };
})();

/** The pavement either side: how wide, and how high its top stands over the floor. */
const PAVEMENT = { wide: 3, high: 2 * FINE } as const;

/** The top of the pavement: what the things on it stand on. */
const PAVED = FLOOR + PAVEMENT.high;
/** The top of the road, a cube over the floor (the sea's floor stays under it). */
export const ROAD = FLOOR + FINE;

/** A cube on the street's grid: `u` across, `y` up, `s` along. */
type Put = (u: number, y: number, s: number, material: MaterialId, size?: number) => void;

const putter =
	(blocks: Blocks, seed: number, top: number): Put =>
	(u, y, s, material, size = FINE) =>
		blocks.add(u, y, s, size, material, seed, (y - FLOOR) / Math.max(1, top - FLOOR));

/** The centre of row `r` of fine cubes from the floor up. */
const rowY = (r: number) => FLOOR + (r + 0.5) * FINE;

/** Fill a box of cubes, every slot or (`hollow`) only its outside. */
const box = (
	put: Put,
	[u0, u1]: [number, number],
	[y0, y1]: [number, number],
	[s0, s1]: [number, number],
	material: MaterialId,
	size = FINE,
	hollow = false
) => {
	const steps = (a: number, b: number) => {
		const out: number[] = [];
		const [lo, hi] = a < b ? [a, b] : [b, a];
		for (let v = lo + size / 2; v < hi + 1e-6; v += size) out.push(v);
		return out;
	};
	const us = steps(u0, u1);
	const ys = steps(y0, y1);
	const ss = steps(s0, s1);
	us.forEach((u, i) =>
		ys.forEach((y, j) =>
			ss.forEach((s, k) => {
				const edge =
					i === 0 ||
					i === us.length - 1 ||
					j === 0 ||
					j === ys.length - 1 ||
					k === 0 ||
					k === ss.length - 1;
				if (!hollow || edge) put(u, y, s, material, size);
			})
		)
	);
};

/** One building: a dressed front on the street, solid sides, back and roof, and its rooftop. */
const building = (blocks: Blocks, b: Building) => {
	const { side, style } = b;
	const random = rng(Math.floor(b.seed * 1e9));
	const rows = b.storeys * STOREY_ROWS;
	const top = FLOOR + rows * FINE;
	const put = putter(blocks, b.seed, top);
	const cols = Math.floor((b.s1 - b.s0) / FINE);
	const colS = (c: number) => b.s0 + (c + 0.5) * FINE;
	// how far the front stands back from the street's wall line at storey `k`
	const inset = (k: number) => (style.setback !== undefined && k >= style.setback ? 3 * FINE : 0);
	const faceU = (k: number, out = 0) => side * (HALF + inset(k) + FINE / 2 - out * FINE);

	// the bays: a margin of pier at each end, then windows and piers in turn, centred
	const bay = style.window + style.pier;
	const inner = cols - 2 * 2;
	const bays = Math.max(1, Math.floor((inner + style.pier) / bay));
	const used = bays * bay - style.pier;
	const first = 2 + Math.floor((inner - used) / 2);
	const windowAt = (c: number) => {
		const i = c - first;
		if (i < 0 || i >= used) return -1;
		return i % bay < style.window ? Math.floor(i / bay) : -1;
	};
	// what each window shows: most dark, some lit warm, a few lit cool
	const lights = new Map<string, MaterialId>();
	const lightOf = (k: number, w: number) => {
		const key = `${k}:${w}`;
		if (!lights.has(key)) {
			const r = random();
			lights.set(key, r < 0.26 ? Material.Warm : r < 0.36 ? Material.Cool : Material.Glass);
		}
		return lights.get(key)!;
	};

	for (let c = 0; c < cols; c++) {
		const s = colS(c);
		const w = windowAt(c);
		const windowEdge = w >= 0 && (windowAt(c - 1) !== w || windowAt(c + 1) !== w);
		const pilaster = c < 2 || c >= cols - 2;
		for (let r = 0; r < rows; r++) {
			const k = Math.floor(r / STOREY_ROWS);
			const rr = r % STOREY_ROWS;
			const y = rowY(r);
			const u = faceU(k);
			if (k === 0) {
				// the ground storey: a shopfront between pilasters, a lintel over it
				if (pilaster || rr >= 10) {
					put(u, y, s, rr === 10 || pilaster ? Material.Stone : Material.Concrete);
					continue;
				}
				if (style.shop === 'shutter') {
					put(u + side * FINE, y, s, rr % 2 ? Material.Awning : Material.Trim);
				} else {
					const mullion = (c - 2) % 5 === 0 || rr === 0 || rr === 9;
					if (mullion) put(u, y, s, Material.Trim);
					else put(u + side * FINE, y, s, (c + b.storeys) % 3 ? Material.Warm : Material.Cool);
				}
				continue;
			}
			// a floor's band, the sill row, the windows, and the wall over them
			if (w < 0 || rr < 3 || rr > 9) {
				const band = style.bands && rr === 0;
				put(u, y, s, pilaster || band ? Material.Stone : Material.Concrete);
				// the sill stands out under each window
				if (rr === 2 && w >= 0) put(faceU(k, 1), y, s, Material.Stone);
				continue;
			}
			if (windowEdge || rr === 3 || rr === 9) {
				put(u, y, s, Material.Trim);
				continue;
			}
			// the glass sits one cube in from the face
			put(u + side * FINE, y, s, lightOf(k, w));
		}
	}

	// neon: a tube up one edge, and one along the first floor, standing off the wall
	if (style.neon) {
		const c = random() < 0.5 ? 0 : cols - 1;
		for (let r = STOREY_ROWS; r < rows; r++)
			put(faceU(Math.floor(r / STOREY_ROWS), 1), rowY(r), colS(c), Material.Neon);
		for (let c2 = 1; c2 < cols - 1; c2++)
			put(faceU(1, 1), rowY(STOREY_ROWS), colS(c2), Material.Neon);
	}

	// over the shopfront, an awning sloping out
	if (style.shop === 'glass')
		for (let c = 2; c < cols - 2; c++)
			for (let d = 1; d <= 3; d++)
				put(faceU(0, d), rowY(10) + 0.5 - d * 0.35, colS(c), Material.Awning);

	// where the front steps back: a ledge with a rail
	if (style.setback !== undefined && style.setback < b.storeys) {
		const y = rowY(style.setback * STOREY_ROWS) - FINE;
		for (let c = 0; c < cols; c++) {
			for (let d = 0; d < 3; d++)
				put(side * (HALF + FINE / 2 + d * FINE), y, colS(c), Material.Stone);
			if (c % 2 === 0) put(side * (HALF + FINE / 2), y + FINE, colS(c), Material.Metal);
			put(side * (HALF + FINE / 2), y + 2 * FINE, colS(c), Material.Metal);
		}
	}

	// balconies on every other bay, a slab and a rail
	if (style.balconies)
		for (let k = 1; k < b.storeys; k++)
			for (let w = 0; w < bays; w += 2) {
				const c0 = first + w * bay - 1;
				const c1 = c0 + style.window + 1;
				const base = k * STOREY_ROWS;
				for (let c = c0; c <= c1; c++) {
					const s = colS(c);
					for (let d = 1; d <= 2; d++) put(faceU(k, d), rowY(base), s, Material.Stone);
					put(faceU(k, 2), rowY(base + 2), s, Material.Metal);
					if (c === c0 || c === c1 || c % 2 === 0)
						put(faceU(k, 2), rowY(base + 1), s, Material.Metal);
				}
			}

	// a fire escape: a landing at each floor over two bays, a rail, and a ladder down
	if (style.fireEscape && bays >= 2)
		for (let k = 1; k < b.storeys; k++) {
			const c0 = first - 1;
			const c1 = Math.min(cols - 3, first + 2 * bay);
			const base = k * STOREY_ROWS;
			for (let c = c0; c <= c1; c++) {
				const s = colS(c);
				for (let d = 1; d <= 3; d++) put(faceU(k, d), rowY(base), s, Material.Metal);
				put(faceU(k, 3), rowY(base + 3), s, Material.Metal);
				if (c % 3 === 0) {
					put(faceU(k, 3), rowY(base + 1), s, Material.Metal);
					put(faceU(k, 3), rowY(base + 2), s, Material.Metal);
				}
			}
			// the ladder runs down to the landing below, a rung a row
			for (let i = 1; i < STOREY_ROWS; i++)
				put(faceU(k, 2), rowY(base - i), colS(c1 - 1 - Math.floor(i / 2)), Material.Trim);
		}

	// air conditioners under some windows, hung off the wall
	for (let k = 1; k < b.storeys; k++)
		for (let w = 0; w < bays; w++) {
			if (style.balconies && w % 2 === 0) continue;
			if (random() > 0.3) continue;
			const c = first + w * bay + (random() < 0.5 ? 0 : style.window - 2);
			const base = k * STOREY_ROWS;
			for (let dc = 0; dc < 2; dc++)
				for (let dr = 0; dr < 2; dr++)
					for (let d = 1; d <= 2; d++)
						put(
							faceU(k, d),
							rowY(base + dr),
							colS(c + dc),
							d === 2 && dr === 0 ? Material.Trim : Material.Metal
						);
		}

	// a drainpipe down the edge, out from the wall
	if (style.pipe) {
		const c = random() < 0.5 ? 1 : cols - 2;
		for (let r = 0; r < rows; r++)
			put(faceU(Math.floor(r / STOREY_ROWS), 1), rowY(r), colS(c), Material.Metal);
	}

	// sides, back and roof: solid, so nothing is seen through; coarse, since only their bulk shows.
	// Windows first (the first cube in a slot keeps it), in rows a storey apart, so a side seen
	// over a lower neighbour, or from the street's mouth, is a building's and not a blank wall
	const back = side * (HALF + b.depth);
	const sides: [number, number] = [side * HALF, back];
	for (let k = 1; k < b.storeys; k++)
		for (let d = 3; d < b.depth - 2; d += 3)
			for (const s of [b.s0 + COARSE / 2, b.s1 - COARSE / 2]) {
				const r = random();
				const glass = r < 0.25 ? Material.Warm : r < 0.32 ? Material.Cool : Material.Glass;
				for (const dy of [3.75, 5.25])
					put(side * (HALF + d), rowY(k * STOREY_ROWS) + dy, s, glass, COARSE);
			}
	box(put, sides, [FLOOR, top], [b.s0, b.s0 + COARSE], Material.Concrete, COARSE);
	box(put, sides, [FLOOR, top], [b.s1 - COARSE, b.s1], Material.Concrete, COARSE);
	box(put, [back - side * COARSE, back], [FLOOR, top], [b.s0, b.s1], Material.Concrete, COARSE);
	box(put, sides, [top - COARSE, top], [b.s0, b.s1], Material.Roof, COARSE);

	// the parapet along the front, capped
	const roofU = side * (HALF + inset(b.storeys - 1));
	for (let c = 0; c < cols; c++) {
		put(roofU + side * (FINE / 2), top + FINE / 2, colS(c), Material.Stone);
		put(
			roofU + side * (FINE / 2),
			top + FINE * 1.5,
			colS(c),
			c % 4 ? Material.Stone : Material.Trim
		);
	}

	// the rooftop: a water tank on legs, an antenna, a dish, a little plant
	const roofAt = (du: number, ds: number): [number, number] => [side * (HALF + du), b.s0 + ds];
	if (style.tank) {
		const [u, s] = roofAt(b.depth * 0.6, (b.s1 - b.s0) * (0.3 + random() * 0.4));
		const radius = 2.2;
		for (let y = top + 3; y < top + 8; y += FINE)
			for (let a = 0; a < Math.PI * 2; a += FINE / radius) {
				const ring = y < top + 3 + FINE || y > top + 7.5 - FINE;
				put(
					u + Math.cos(a) * radius,
					y,
					s + Math.sin(a) * radius,
					ring ? Material.Trim : Material.Metal
				);
			}
		box(
			put,
			[u - radius, u + radius],
			[top + 7.5, top + 8.25],
			[s - radius, s + radius],
			Material.Metal
		);
		for (const [du, ds] of [
			[-1.5, -1.5],
			[1.5, -1.5],
			[-1.5, 1.5],
			[1.5, 1.5]
		])
			for (let y = top; y < top + 3; y += FINE) put(u + du, y, s + ds, Material.Trim);
	}
	if (style.antenna) {
		const [u, s] = roofAt(b.depth * 0.3, (b.s1 - b.s0) * 0.8);
		const high = 8 + random() * 10;
		for (let y = top; y < top + high; y += FINE / 2) put(u, y, s, Material.Metal, FINE / 2);
		for (let y = top + high * 0.5; y < top + high; y += 2.5)
			for (let d = -1.5; d <= 1.5; d += FINE / 2) put(u, y, s + d, Material.Metal, FINE / 2);
		put(u, top + high, s, Material.Neon, FINE / 2);
	}
	if (style.dish) {
		const [u, s] = roofAt(b.depth * 0.75, (b.s1 - b.s0) * 0.15 + 2);
		for (let a = 0; a < Math.PI * 2; a += 0.35)
			for (let r = 0; r <= 1.6; r += FINE / 2)
				put(
					u + Math.cos(a) * r * 0.5 - side * r * 0.4,
					top + 2.5 + Math.sin(a) * r,
					s + Math.cos(a) * r,
					Material.Stone,
					FINE / 2
				);
		for (let y = top; y < top + 2.5; y += FINE / 2) put(u, y, s, Material.Metal, FINE / 2);
	}
	// boxes of plant on the roof
	for (let i = 0; i < 2; i++) {
		if (random() < 0.4) continue;
		const [u, s] = roofAt(2 + random() * (b.depth - 6), 2 + random() * (b.s1 - b.s0 - 6));
		box(put, [u, u + side * 2.25], [top, top + 1.5], [s, s + 3], Material.Metal);
	}
};

/** The city behind the street: taller blocks, seen over its roofs, so the view never ends in nothing. */
const behind = (blocks: Blocks) => {
	const random = rng(11);
	const blockOf = (
		[u0, u1]: [number, number],
		[s0, s1]: [number, number],
		storeys: number,
		[fu, fs]: [number, number]
	) => {
		const seed = random();
		const top = FLOOR + storeys * 9;
		const put = putter(blocks, seed, top);
		const lit = (col: number, row: number) => {
			const h = Math.sin(seed * 9301 + col * 49.3 + Math.floor(row / 6) * 13.1) * 43758.5;
			const r = h - Math.floor(h);
			return r < 0.22 ? Material.Warm : r < 0.3 ? Material.Cool : Material.Glass;
		};
		// the face toward the street, a storey being six coarse rows: a band, wall, windows, wall
		for (let y = FLOOR + COARSE / 2, row = 0; y < top; y += COARSE, row++) {
			const floor = row % 6;
			const window = floor >= 2 && floor <= 4;
			const material = (col: number) =>
				window && col % 2 === 1 ? lit(col, row) : floor === 0 ? Material.Stone : Material.Concrete;
			if (fu) {
				let col = 0;
				const u = fu > 0 ? u1 - COARSE / 2 : u0 + COARSE / 2;
				for (let s = s0 + COARSE / 2; s < s1; s += COARSE, col++)
					put(u, y, s, material(col), COARSE);
			}
			if (fs) {
				let col = 0;
				const s = fs > 0 ? s1 - COARSE / 2 : s0 + COARSE / 2;
				for (let u = u0 + COARSE / 2; u < u1; u += COARSE, col++)
					put(u, y, s, material(col), COARSE);
			}
		}
		box(put, [u0, u1], [top - COARSE, top], [s0, s1], Material.Roof, COARSE, true);
		// something on every roof: a mast with a light
		const [mu, ms] = [u0 + (u1 - u0) * random(), s0 + (s1 - s0) * random()];
		const high = 6 + random() * 14;
		for (let y = top; y < top + high; y += COARSE) put(mu, y, ms, Material.Metal, COARSE);
		put(mu, top + high, ms, Material.Neon, COARSE);
	};
	for (const side of [1, -1] as const) {
		// two bands of taller city behind each row, the far one taller
		for (const [near, far, low, high] of [
			[HALF + 22, HALF + 44, 12, 22],
			[HALF + 50, HALF + 78, 18, 32]
		] as const) {
			let s = GATE.s - GATE.deep - 60;
			while (s < LENGTH + 60) {
				const wide = 18 + Math.floor(random() * 4) * 6;
				const span: [number, number] = side > 0 ? [near, far] : [-far, -near];
				// it faces the street: its near side is the one drawn
				blockOf(span, [s, s + wide - 3], low + Math.floor(random() * (high - low)), [-side, 0]);
				s += wide;
			}
		}
	}
	// behind the arcade, facing back down the street, and behind the gate, facing up it: wide
	// enough to meet both bands at the sides, so nowhere is there a way out for the eye
	for (let u = -(HALF + 80); u < HALF + 80; u += 24)
		blockOf([u, u + 24], [LENGTH + 34, LENGTH + 56], 16 + Math.floor(random() * 14), [0, -1]);
	for (let u = -(HALF + 80); u < HALF + 80; u += 24) {
		const s = GATE.s - GATE.deep - 40;
		blockOf([u, u + 24], [s - 22, s], 14 + Math.floor(random() * 14), [0, 1]);
	}
};

/** The arcade's front: lit glass, neon at every floor, a wide way in under a canopy. */
const arcade = (blocks: Blocks) => {
	const seed = 0.91;
	const rows = ARCADE.storeys * STOREY_ROWS;
	const top = FLOOR + rows * FINE;
	const put = putter(blocks, seed, top);
	const { door } = ARCADE;
	const face = ARCADE.s + FINE / 2;
	for (let u = -ARCADE.half + FINE / 2; u < ARCADE.half; u += FINE) {
		const edge = Math.abs(u) > ARCADE.half - 1.5;
		for (let r = 0; r < rows; r++) {
			const y = rowY(r);
			const inDoor = Math.abs(u) < door.half && y < FLOOR + door.high;
			const frame =
				(Math.abs(Math.abs(u) - door.half) < FINE && y < FLOOR + door.high + FINE) ||
				(Math.abs(u) <= door.half && Math.abs(y - FLOOR - door.high) < FINE / 2);
			if (frame) {
				put(u, y, face - FINE, Material.Neon);
				continue;
			}
			if (inDoor) continue;
			const rr = r % STOREY_ROWS;
			if (edge) put(u, y, face, Material.Neon);
			else if (rr === 0) put(u, y, face - FINE, Material.Neon);
			else if (rr <= 2 || rr >= 11) put(u, y, face, Material.Concrete);
			else {
				// tall glass, lit from inside in bands, with a dark mullion every so often
				const mullion = Math.round(u / FINE) % 6 === 0;
				const glow =
					(Math.floor(r / STOREY_ROWS) + Math.round(u / 4.5)) % 3 ? Material.Cool : Material.Warm;
				put(u, y, face + (mullion ? 0 : FINE), mullion ? Material.Trim : glow);
			}
		}
		// the canopy over the way in, edged in neon
		if (Math.abs(u) <= door.half + 4)
			for (let d = 0; d <= 6; d += FINE)
				put(
					u,
					FLOOR + door.high + 3,
					ARCADE.s - d,
					d > 5.5 || Math.abs(u) > door.half + 3.5 ? Material.Neon : Material.Metal
				);
	}
	// inside the door: a lit room, cabinets glowing at its back
	box(
		put,
		[-door.half, door.half],
		[FLOOR, FLOOR + FINE],
		[ARCADE.s, ARCADE.s + 14],
		Material.Trim
	);
	for (let u = -door.half + 1; u < door.half - 1; u += 3) {
		box(put, [u, u + 2.25], [FLOOR, FLOOR + 6], [ARCADE.s + 11, ARCADE.s + 13], Material.Trim);
		box(
			put,
			[u + 0.375, u + 1.875],
			[FLOOR + 3.5, FLOOR + 5.5],
			[ARCADE.s + 10.25, ARCADE.s + 11],
			Material.Screen
		);
	}
	box(
		put,
		[-door.half, door.half],
		[FLOOR, FLOOR + door.high + 2],
		[ARCADE.s + 13, ARCADE.s + 14],
		Material.Glass
	);
	// its body: solid sides and roof
	box(
		put,
		[-ARCADE.half, ARCADE.half],
		[FLOOR, top],
		[ARCADE.s + 1, ARCADE.s + 30],
		Material.Concrete,
		COARSE,
		true
	);
	// a frame on the roof for the big sign
	for (let u = -12; u <= 12; u += FINE) {
		put(u, top + 1, face, Material.Metal);
		put(u, top + 9, face, Material.Metal);
	}
	for (let y = top; y < top + 9; y += FINE)
		for (const u of [-12, -4, 4, 12]) put(u, y, face, Material.Metal);
};

/** The rail on its pillars, crossing over the alley near the far end. */
const rail = (blocks: Blocks) => {
	const put = putter(blocks, 0.37, RAIL.y + 4);
	const reach = HALF + 90;
	box(
		put,
		[-reach, reach],
		[RAIL.y, RAIL.y + FINE],
		[RAIL.s - 2.25, RAIL.s + 2.25],
		Material.Concrete
	);
	box(put, [-reach, reach], [RAIL.y - 1.5, RAIL.y], [RAIL.s - 1.5, RAIL.s + 1.5], Material.Trim);
	// the rails, and posts for the wires over them
	for (const ds of [-1.5, 1.5])
		box(
			put,
			[-reach, reach],
			[RAIL.y + FINE, RAIL.y + 1.5],
			[RAIL.s + ds - 0.375, RAIL.s + ds + 0.375],
			Material.Metal
		);
	for (let u = -reach; u <= reach; u += 9)
		box(put, [u, u + FINE], [RAIL.y, RAIL.y + 5], [RAIL.s - 2.25, RAIL.s - 1.5], Material.Metal);
	for (const u of [-(HALF + 24), HALF + 24, -(HALF + 60), HALF + 60])
		box(
			put,
			[u - 1.5, u + 1.5],
			[FLOOR, RAIL.y - 1.5],
			[RAIL.s - 1.5, RAIL.s + 1.5],
			Material.Concrete,
			COARSE
		);
};

/** The train, built centred over the street; the shader carries it along the rail. */
const train = (blocks: Blocks) => {
	const put = putter(blocks, 0.43, RAIL.y + 8);
	const bottom = RAIL.y + 1.5;
	for (let c = 0; c < TRAIN.cars; c++) {
		const u0 = -TRAIN_LENGTH / 2 + c * (TRAIN.car + TRAIN.gap);
		const u1 = u0 + TRAIN.car;
		// a lit band of windows down each side (first, so they keep their slots), then the body
		for (let u = u0 + 1.5; u < u1 - 1.5; u += FINE)
			for (const s of [RAIL.s - 1.5 + FINE / 2, RAIL.s + 2.25 - FINE / 2])
				for (const y of [bottom + 2.25, bottom + 3])
					if (Math.floor((u - u0) / 1.5) % 3 !== 2)
						blocks.add(u, y, s, FINE, Material.TrainLit, 0.43, 0.5);
		// a lit stripe along each side under the windows, and a lamp at each end of the train
		for (let u = u0 + FINE / 2; u < u1; u += FINE)
			for (const s of [RAIL.s - 1.5 + FINE / 2, RAIL.s + 2.25 - FINE / 2])
				blocks.add(u, bottom + 0.75, s, FINE, Material.TrainLit, 0.43, 0.5);
		for (const u of [-TRAIN_LENGTH / 2 + FINE / 2, TRAIN_LENGTH / 2 - FINE / 2])
			if (u > u0 && u < u1)
				for (const s of [RAIL.s - 0.375, RAIL.s + 1.125])
					blocks.add(u, bottom + 1.5, s, FINE, Material.TrainLit, 0.43, 0.5);
		box(
			put,
			[u0, u1],
			[bottom, bottom + 5.25],
			// clear of the posts for the wires, on the rail's near edge
			[RAIL.s - 1.5, RAIL.s + 2.25],
			Material.Train,
			FINE,
			true
		);
	}
};

/**
 * The building across the street's mouth, closing it: a shutter rolled down in its ground
 * floor, a barrier striped across the road before it, and storeys of windows over it.
 */
const gate = (blocks: Blocks) => {
	const { shutter } = GATE;
	const seed = 0.17;
	const rows = GATE.storeys * STOREY_ROWS;
	const top = FLOOR + rows * FINE;
	const put = putter(blocks, seed, top);
	const face = GATE.s - FINE / 2;
	const wide = HALF + 3;
	const lit = (col: number, k: number) => {
		const h = Math.sin(col * 12.9 + k * 78.2) * 43758.5;
		const r = h - Math.floor(h);
		return r < 0.25 ? Material.Warm : r < 0.33 ? Material.Cool : Material.Glass;
	};
	for (let r = 0; r < rows; r++) {
		const y = rowY(r);
		const k = Math.floor(r / STOREY_ROWS);
		const rr = r % STOREY_ROWS;
		for (let u = -wide + FINE / 2, col = 0; u < wide; u += FINE, col++) {
			if (k === 0 && Math.abs(u) < shutter.half && y < FLOOR + shutter.high) {
				// the shutter: painted slats, each with a dark seam under it, and a striped foot
				const foot = r === 0;
				const stripe = Math.floor((u + wide) / 1.5) % 2 === 0;
				put(
					u,
					y,
					face,
					foot ? (stripe ? Material.Paint : Material.Trim) : r % 2 ? Material.Trim : Material.Awning
				);
				continue;
			}
			const window = k > 0 && rr >= 4 && rr <= 10 && col % 4 !== 0 && col % 4 !== 3;
			if (window) put(u, y, face - FINE, lit(Math.floor(col / 4), k));
			else put(u, y, face, rr === 0 ? Material.Stone : Material.Concrete);
		}
	}
	// the shutter's box over it, and its frame, standing a cube out
	box(
		put,
		[-shutter.half - FINE, shutter.half + FINE],
		[FLOOR + shutter.high, FLOOR + shutter.high + 1.5],
		[GATE.s, GATE.s + FINE],
		Material.Metal
	);
	for (const side of [1, -1])
		box(
			put,
			[side * shutter.half, side * (shutter.half + FINE)],
			[FLOOR, FLOOR + shutter.high],
			[GATE.s, GATE.s + FINE],
			Material.Trim
		);
	// a strip of neon along the top of the box
	box(
		put,
		[-shutter.half, shutter.half],
		[FLOOR + shutter.high + 1.5, FLOOR + shutter.high + 2.25],
		[GATE.s, GATE.s + FINE / 2],
		Material.Neon
	);
	// its body: solid, coarse, wider than the street so the rows either side meet it
	box(
		put,
		[-(HALF + 21), HALF + 21],
		[FLOOR, top],
		[GATE.s - GATE.deep, GATE.s - FINE],
		Material.Concrete,
		COARSE,
		true
	);
	// the parapet, and a mast on the roof
	box(put, [-wide, wide], [top, top + 1.5], [GATE.s - FINE, GATE.s], Material.Stone);
	for (let y = top; y < top + 12; y += FINE) put(-6, y, GATE.s - 6, Material.Metal);
	put(-6, top + 12, GATE.s - 6, Material.Neon);
	// the barrier across the road: two posts and a bar striped in paint
	const at = GATE.s + 3;
	for (const u of [-(HALF - 4.5), HALF - 4.5])
		box(put, [u - FINE, u], [ROAD, ROAD + 3], [at, at + FINE], Material.Metal);
	for (let u = -(HALF - 4.5); u < HALF - 4.5; u += FINE) {
		const stripe = Math.floor((u + HALF) / 1.5) % 2 === 0;
		put(u, ROAD + 2.6, at + FINE / 2, stripe ? Material.Paint : Material.Trim);
	}
};

/**
 * The road between the kerbs: wet asphalt, a broken line down its middle, a crossing, the odd
 * drain cover; and the alley floor under the rail.
 */
const road = (blocks: Blocks) => {
	const put = putter(blocks, 0.61, 1);
	const edge = HALF - PAVEMENT.wide - FINE;
	const y = rowY(0);
	const crossing = (s: number) => s > 96 && s < 102;
	const covers = [
		[-6, 3],
		[20, -4],
		[61, 5],
		[110, -6]
	];
	for (let s = GATE.s + FINE / 2; s < LENGTH; s += FINE) {
		const alley = Math.abs(s - RAIL.s) < RAIL.gap;
		const reach = alley ? HALF + 30 : edge;
		for (let u = -reach + FINE / 2; u < reach; u += FINE) {
			const middle = Math.abs(u) < FINE / 2 + 1e-6 && Math.floor((s - GATE.s) / 3) % 2 === 0;
			const zebra =
				crossing(s) && Math.abs(u) < edge - 1.5 && Math.floor((u + edge) / 1.5) % 2 === 0;
			const cover = covers.some(([cs, cu]) => Math.abs(s - cs) < 1.5 && Math.abs(u - cu) < 1.5);
			put(u, y, s, cover ? Material.Trim : middle || zebra ? Material.Paint : Material.Asphalt);
		}
	}
};

/** The pavements either side, kerbed. */
const pavements = (blocks: Blocks) => {
	const put = putter(blocks, 0.13, 1);
	for (const side of [1, -1] as const)
		for (const [s0, s1] of [
			[GATE.s, RAIL.s - RAIL.gap],
			[RAIL.s + RAIL.gap, LENGTH]
		] as const) {
			const [u0, u1] = side > 0 ? [HALF - PAVEMENT.wide, HALF] : [-HALF, -HALF + PAVEMENT.wide];
			box(put, [u0, u1], [FLOOR, PAVED], [s0, s1], Material.Stone);
			const kerb = side > 0 ? u0 : u1 + FINE;
			box(put, [kerb - FINE, kerb], [FLOOR, PAVED], [s0, s1], Material.Trim);
		}
};

const vending = (blocks: Blocks) =>
	VENDING.forEach(({ s, side }, i) => {
		const put = putter(blocks, 0.5 + i * 0.03, 6);
		const u = side * (HALF - 0.375);
		box(put, [u, u - side * 1.5], [PAVED, PAVED + 6], [s, s + 2.25], Material.Metal);
		// the lit face, the buttons and the slot
		box(
			put,
			[u - side * 1.5, u - side * 2.25],
			[PAVED + 2.25, PAVED + 5.25],
			[s + 0.375, s + 1.875],
			Material.Screen
		);
		box(
			put,
			[u - side * 1.5, u - side * 2.25],
			[PAVED + 0.75, PAVED + 1.5],
			[s + 0.375, s + 1.875],
			Material.Trim
		);
	});

const stall = (blocks: Blocks) => {
	const put = putter(blocks, 0.62, 10);
	const wall = STALL.side * HALF;
	const at = (d: number) => wall - STALL.side * d;
	const [s0, s1] = [STALL.s, STALL.s + STALL.long];
	// the counter, lit warm under its top
	box(put, [at(4.5), at(5.25)], [PAVED, PAVED + 3], [s0, s1], Material.Trim);
	box(put, [at(4.5), at(5.25)], [PAVED + 2.25, PAVED + 3], [s0, s1], Material.Warm);
	box(put, [at(3.75), at(6)], [PAVED + 3, PAVED + 3.75], [s0, s1], Material.Stone);
	// the back: shelves and a pot, dark under the awning
	box(put, [at(0), at(1.5)], [PAVED, PAVED + 7], [s0, s1], Material.Metal);
	box(put, [at(1.5), at(2.25)], [PAVED + 3.75, PAVED + 5.25], [s0 + 2, s0 + 4], Material.Metal);
	// the awning, sloping out over the street, and the curtain hanging from its edge
	for (let d = 0; d <= 7; d += FINE)
		for (let s = s0 - 0.75; s <= s1 + 0.75; s += FINE)
			put(at(d), PAVED + 10 - d * 0.35, s, Material.Awning);
	for (let s = s0; s <= s1; s += FINE * 2)
		for (let y = PAVED + 6.5; y < PAVED + 7.6; y += FINE) put(at(7), y, s, Material.Awning);
	// its poles, and stools along the counter
	for (const s of [s0 - 0.5, s1 + 0.5])
		box(put, [at(7), at(7.75)], [PAVED, PAVED + 7.6], [s, s + FINE], Material.Metal);
	for (let s = s0 + 1; s < s1; s += 2.5) {
		box(put, [at(6.75), at(7.5)], [PAVED, PAVED + 2.25], [s, s + FINE], Material.Metal);
		box(put, [at(6.4), at(7.9)], [PAVED + 2.25, PAVED + 3], [s - 0.375, s + 1.125], Material.Trim);
	}
	// lanterns under the awning
	for (let s = s0 + 1; s < s1; s += 3) {
		put(at(6), PAVED + 7.5, s, Material.Lantern);
		put(at(6), PAVED + 8.25, s, Material.Lantern);
	}
};

/** Wires slung roof to roof, and strings of lanterns across the street. */
const overhead = (blocks: Blocks) => {
	const thin = FINE / 2;
	const sling = (s: number, y0: number, sag: number, skew: number, seed: number) => {
		const put = putter(blocks, seed, 40);
		for (let u = -HALF; u <= HALF; u += thin * 0.8) {
			const t = (u + HALF) / (2 * HALF);
			put(u, y0 - sag * Math.sin(t * Math.PI), s + skew * t, Material.Trim, thin);
		}
	};
	for (let s = 8, i = 0; s < LENGTH - 4; s += 13, i++)
		sling(s, 22 + (i % 3) * 6, 2 + (i % 2), i % 2 ? 3 : 0, 0.2 + i * 0.01);
	for (let s = 12, i = 0; s < LENGTH - 16; s += 14, i++) {
		const y0 = 16 + (i % 2) * 2;
		sling(s, y0 + 0.6, 1.5, 0, 0.3);
		for (let u = -HALF + 3; u <= HALF - 3; u += 4) {
			const t = (u + HALF) / (2 * HALF);
			const y = y0 - 1.5 * Math.sin(t * Math.PI);
			// each its own seed, so each goes out in its own time
			const put = putter(blocks, (i * 7 + Math.round(u) + 20) / 97, 40);
			// a paper lantern of small cubes, two by two and three tall, capped dark at each end
			for (let dy = 0; dy < 3; dy++)
				for (const du of [0, thin])
					for (const ds of [0, thin]) put(u + du, y - dy * thin, s + ds, Material.Lantern, thin);
			for (const du of [0, thin])
				for (const ds of [0, thin]) {
					put(u + du, y + thin, s + ds, Material.Trim, thin);
					put(u + du, y - 3 * thin, s + ds, Material.Trim, thin);
				}
		}
	}
};

/**
 * Tentacles, grown only once the world has turned: out of the buildings' fronts, reaching
 * across and down into the street. Calm, they are not drawn at all (the shader hides them).
 */
const tentacles = (blocks: Blocks) =>
	BUILDINGS.filter((_, i) => i % 2 === 0).forEach((b) => {
		const random = rng(Math.floor(b.seed * 1e6));
		const s = (b.s0 + b.s1) / 2;
		const y = FLOOR + b.storeys * STOREY * (0.4 + random() * 0.4);
		const cells = tendril({
			from: [b.side * HALF, y, s],
			to: [-b.side * (HALF - 3), FLOOR + 4 + random() * 8, s + (random() - 0.5) * 30],
			sag: 6,
			thickness: 1,
			seed: b.seed
		});
		for (const c of cells)
			blocks.add(c.at[0], c.at[1], c.at[2], COARSE, Material.Tendril, b.seed, c.along);
	});

/** Metal arms holding each hung sign out from its wall. */
const brackets = (blocks: Blocks) => {
	const put = putter(blocks, 0.7, 40);
	for (const sign of SIGNS) {
		if (!sign.hung) continue;
		const { s, side, y } = sign.hung;
		const reach = sign.vertical ? ([...sign.text].length * sign.size) / 2 : sign.size / 2;
		for (const dy of [reach, -reach])
			for (let d = 0; d <= 2; d += FINE / 2)
				put(side * (HALF - d), y + dy, s, Material.Metal, FINE / 2);
	}
};

/** The whole street as cubes on its own grid (see `STREET_FRAME`). */
export const streetBlocks = (): Block[] => {
	// the grid stands on the floor, so every row of cubes does too
	const blocks = new Blocks([0, FLOOR, 0]);
	BUILDINGS.forEach((b) => building(blocks, b));
	arcade(blocks);
	// the train first, so its lit windows keep their slots in its hollow body
	train(blocks);
	rail(blocks);
	pavements(blocks);
	vending(blocks);
	stall(blocks);
	overhead(blocks);
	brackets(blocks);
	tentacles(blocks);
	gate(blocks);
	behind(blocks);
	// last, so whatever stands in the road keeps its place
	road(blocks);
	return blocks.out;
};

/** A sign's colour while calm (the turn makes them all red). */
export type SignTone = 'cyan' | 'magenta' | 'amber' | 'white' | 'blue';

export type Sign = {
	id: string;
	text: string;
	/** Read top to bottom. */
	vertical: boolean;
	/** Where its middle hangs. */
	at: Vec3Tuple;
	/** The height of one character, in world units. */
	size: number;
	tone: SignTone;
	/** Flickers now and then; `odd` flickers out of step with every other. */
	flicker?: 'now-and-then' | 'odd';
	/** Hung off a wall: where, so that arms can hold it. */
	hung?: { s: number; side: 1 | -1; y: number };
};

/** A sign hung off a wall, standing out into the street, at `s` along it and `y` up. */
const hung = (
	id: string,
	text: string,
	s: number,
	side: 1 | -1,
	y: number,
	tone: SignTone,
	more: Partial<Sign> = {}
): Sign => ({
	id,
	text,
	vertical: true,
	at: streetPoint(s, side * (HALF - 2), y),
	size: 2.6,
	tone,
	hung: { s, side, y },
	...more
});

/**
 * The street's signs: Japanese and English stacked together. Fiction about the street, never
 * about the owner. Every character here must be in the font subset (a test checks).
 */
export const SIGNS: readonly Sign[] = [
	hung('karaoke', 'カラオケ', 30, -1, 24, 'magenta', { flicker: 'now-and-then' }),
	hung('allnight', '24時間', 50, 1, 20, 'cyan'),
	hung('ramen', 'ラーメン', STALL.s - 2, 1, 18, 'amber'),
	{
		id: 'noodles',
		text: 'NOODLES',
		vertical: false,
		at: streetPoint(STALL.s + STALL.long / 2, HALF - 7.2, PAVED + 7.2),
		size: 0.8,
		tone: 'white'
	},
	hung('cyber', '電脳', 95, 1, 30, 'blue'),
	hung('see', '見', 112, -1, 42, 'cyan', { flicker: 'odd', size: 4 }),
	hung('pharmacy', '薬', 124, 1, 22, 'white'),
	hung('izakaya', '居酒屋', 12, 1, 14, 'amber', { flicker: 'now-and-then' }),
	hung('hotel', 'HOTEL', 38, 1, 34, 'magenta', { size: 2.2 }),
	hung('club', 'クラブ', 64, -1, 20, 'blue'),
	hung('fortune', '占い', 84, -1, 15, 'magenta'),
	hung('bar', 'BAR', 102, 1, 13, 'cyan', { size: 2.2, flicker: 'now-and-then' }),
	hung('noodles-jp', '麺', 136, -1, 26, 'amber', { size: 3.4 }),
	{
		id: 'drinks',
		text: 'DRINKS',
		vertical: false,
		at: streetPoint(VENDING[0].s + 2.5, -(HALF - 2.5), PAVED + 7),
		size: 0.6,
		tone: 'white'
	},
	{
		id: 'iris',
		text: 'IRIS',
		vertical: false,
		at: streetPoint(ARCADE.s - 0.5, 0, FLOOR + ARCADE.door.high + 9),
		size: 7,
		tone: 'cyan'
	},
	{
		id: 'open',
		text: 'ALWAYS OPEN',
		vertical: false,
		at: streetPoint(ARCADE.s - 6.8, 0, FLOOR + ARCADE.door.high + 4.4),
		size: 1.1,
		tone: 'amber'
	},
	{
		id: 'closed',
		text: '通行止',
		vertical: false,
		at: streetPoint(GATE.s + 1, 0, FLOOR + GATE.shutter.high + 4),
		size: 1.8,
		tone: 'amber'
	},
	{
		id: 'no-exit',
		text: 'NO EXIT',
		vertical: false,
		at: streetPoint(GATE.s + 1, 0, FLOOR + GATE.shutter.high - 2.5),
		size: 1,
		tone: 'white',
		flicker: 'now-and-then'
	},
	{
		id: 'iris-jp',
		text: 'アイリス',
		vertical: true,
		at: streetPoint(ARCADE.s - 1, -(ARCADE.door.half + 8), FLOOR + 40),
		size: 5,
		tone: 'magenta',
		flicker: 'now-and-then'
	}
];

/** Every character the signs use, once each, in order: what the Japanese font is cut down to. */
export const signCharacters = (): string =>
	[...new Set(SIGNS.flatMap((sign) => [...sign.text]))].sort().join('');
