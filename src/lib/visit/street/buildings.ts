/**
 * The street's buildings: two rows of them, no two alike (styles drawn from a seed), each a
 * dressed front, solid sides and a crowded roof; the city behind them; the arcade's lit front at
 * one end and the shuttered building across the other. Pure.
 */
import { QUARTER } from './quarter';
import { rng } from '$lib/engine/shared/rng';
import { Blocks, Material, type MaterialId } from '$lib/engine/voxels/town';
import {
	FLOOR,
	LENGTH,
	HALF,
	FINE,
	COARSE,
	STOREY_ROWS,
	GATE,
	ARCADE,
	ROAD,
	DOME,
	putter,
	rowY,
	box,
	type Put
} from './layout';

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
		const runs: [number, number][] = [[GATE.s, LENGTH]];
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

/** One building: a dressed front on the street, solid sides, back and roof, and its rooftop. */
export const building = (blocks: Blocks, b: Building) => {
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
export const behind = (blocks: Blocks) => {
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
				const storeys = low + Math.floor(random() * (high - low));
				const [s0, s1] = [s, s + wide - 3];
				s += wide;
				// it faces the street: its near side is the one drawn; on the left, where the quarter
				// behind the street lies, only what is either side of it, facing into it too
				if (side > 0 || s1 <= QUARTER.s0 || s0 >= QUARTER.s1) {
					blockOf(span, [s0, s1], storeys, [-side, 0]);
					continue;
				}
				if (s0 < QUARTER.s0) blockOf(span, [s0, QUARTER.s0], storeys, [-side, 1]);
				if (s1 > QUARTER.s1) blockOf(span, [QUARTER.s1, s1], storeys, [-side, -1]);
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
export const arcade = (blocks: Blocks) => {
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
			// the doors: open while you might go in, shut behind you once you have left
			if (inDoor) {
				put(u, y, face, Material.Doors);
				continue;
			}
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
	domeCamera(put);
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

/**
 * A dome camera over the arcade's doors, on an arm off its front: its lens looks across the
 * street, until (on the way out) it has turned to look down the street at you.
 */
const domeCamera = (put: Put) => {
	const { u, y, s } = DOME;
	// a bracket off the wall, a pale housing, and a dark dome under it
	for (let d = 0; d < 2.25; d += FINE) put(u, y + 2.25, ARCADE.s - d, Material.Metal);
	box(put, [u - 1.5, u + 1.5], [y, y + 2.25], [s - 1.5, s + 1.5], Material.Metal);
	box(put, [u - 0.75, u + 0.75], [y - 0.75, y], [s - 0.75, s + 0.75], Material.Trim);
	// its lens: across the street (toward the far wall), or down it (toward you)
	for (const a of [-0.375, 0.375])
		for (const b of [0.375, 1.125]) {
			put(u - 1.875, y + b, s + a, Material.LensAway);
			put(u + a, y + b, s - 1.875, Material.LensToward);
		}
};

/**
 * The building across the street's mouth, closing it: a shutter rolled down in its ground
 * floor, a barrier striped across the road before it, and storeys of windows over it.
 */
export const gate = (blocks: Blocks) => {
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
