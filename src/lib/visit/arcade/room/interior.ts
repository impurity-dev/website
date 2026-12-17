/**
 * FOUR NINES' room in voxels, the same kit as the street (`engine/voxels/town.ts`): a carpet that
 * glows under black light, dark walls ringed in neon, a low ceiling of light strips, the
 * glass doors with the street beyond, and everything in it: the cabinet row, more cabinets
 * round the walls, the claw machine, the photo booth, the jukebox, the change machine, the
 * prize counter, the high score wall, the staff door and the corkboard.
 *
 * Pure: cubes out, in the room's own units (the floor at 0).
 */
import { dressed, type Person } from '#lib/engine/voxels/person';
import { Blocks, Material, type Block, type MaterialId } from '#lib/engine/voxels/town';
import {
	awayFromBridge,
	nearestGround,
	BRIDGE,
	FIGURE,
	heightAt,
	MIDDLE,
	middleAt,
	SPECTATORS,
	WIDTH
} from '#lib/visit/arcade/cabinets/course';
import { box, COARSE, FINE, putter } from '#lib/visit/arcade/build';
import { GALLERY_PEOPLE, structure } from './structure';
import { CABINETS, DOORS, HALL, ROOM, ROW_Z, WINDOW } from './room';

/** The shell: carpet, walls, ceiling, the doors and the window onto the street. */
export const shell = (blocks: Blocks) => {
	const put = putter(blocks, 0.11);
	const { left, right, front, back, ceiling } = ROOM;
	// the carpet: dark, with a pattern that glows under the black light
	for (let x = left + FINE / 2; x < right; x += FINE)
		for (let z = front + FINE / 2; z < HALL.z; z += FINE) {
			const [i, j] = [Math.round(x / FINE), Math.round(z / FINE)];
			const ring = (i * i + j * j * 3) % 61 === 0 || (i + 2 * j) % 43 === 0;
			blocks.add(
				x,
				-FINE / 2,
				z,
				FINE,
				ring ? Material.Neon : Material.Trim,
				ring ? ((i + j) % 3) / 3 + 0.05 : 0.11,
				0
			);
		}
	// the walls, with a band of neon at the skirting and under the ceiling
	const wall = (x: number, z: number, y: number, dark: boolean) =>
		put(
			x,
			y,
			z,
			y < 0.5
				? Material.Neon
				: // dark panelling, a paler rail every fourth row
					dark || Math.round(y / FINE) % 4
					? Material.Trim
					: Material.Concrete,
			FINE
		);
	for (let y = FINE / 2; y < ceiling; y += FINE) {
		for (let z = front + FINE / 2; z < back; z += FINE) {
			// the hall behind is wider than the room
			const half = z > HALL.z ? HALL.half : right;
			wall(-half - FINE / 2, z, y, false);
			wall(half + FINE / 2, z, y, false);
		}
		for (let x = -HALL.half + FINE / 2; x < HALL.half; x += FINE) {
			wall(x, back + FINE / 2, y, false);
			if (x < left || x > right) continue;
			// the front: the doorway and a window, both open to the street itself, wall between
			const inDoor = Math.abs(x - DOORS.x) < DOORS.half && y < DOORS.high;
			const window = x > WINDOW.from && x < WINDOW.to && y > WINDOW.low && y < WINDOW.high;
			const frame =
				(Math.abs(Math.abs(x - DOORS.x) - DOORS.half) < FINE && y < DOORS.high + FINE) ||
				(Math.abs(x - DOORS.x) < DOORS.half && Math.abs(y - DOORS.high) < FINE / 2);
			if (frame) put(x, y, front - FINE / 2, Material.Neon);
			else if (!inDoor && !window) wall(x, front - FINE / 2, y, false);
		}
	}
	// the ceiling: dark, with strips of light across it
	for (let z = front + COARSE / 2; z < back; z += COARSE)
		for (let x = -HALL.half + COARSE / 2; x < HALL.half; x += COARSE) {
			if (z < HALL.z && (x < left || x > right)) continue;
			const strip =
				Math.round(z / COARSE) % 12 === 0 &&
				Math.round(x / COARSE) % 4 === 0 &&
				Math.abs(x) < right - 4;
			put(x, ceiling + COARSE / 2, z, strip ? Material.Cool : Material.Trim, COARSE);
		}
};

/**
 * The track hall, a pit under the arcade's floor: dark asphalt with a lit oval on it, tyre walls,
 * a deck over it at the opening in the wall (a glass rail is laid on its edge, a pane), and a stair
 * down the right wall that is chained off. The wall onto the arcade is solid but for the opening.
 */
export const hall = (blocks: Blocks) => {
	const put = putter(blocks, 0.37, 30);
	const { ceiling, back } = ROOM;
	const [left, right] = [-HALL.half, HALL.half];
	const width = WIDTH;
	const start = middleAt(0);
	const { pit, opening, deck, stair } = HALL;
	const floor = -pit - FINE / 2;
	for (let x = left + FINE / 2; x < right; x += FINE)
		for (let z = HALL.z + FINE / 2; z < back; z += FINE) {
			// the road on the ground (under the bridge there is the one road, not an X), and the rest
			const { away, sample } = nearestGround(x, z);
			const { away: d, sample: k } = { away, sample };
			const along =
				(x - start.at[0]) * start.forward[0] + (z - start.at[1]) * start.forward[1];
			const road = d < width / 2;
			const kerb = !road && d < width / 2 + 0.9;
			const line =
				road && Math.abs(along) < FINE * 1.2 && Math.abs(z - start.at[1]) < width / 2;
			let material: MaterialId = Material.Stone;
			let seed = 0.55;
			if (line) {
				// the start line, chequered
				material =
					(Math.round(x / FINE) + Math.round(z / FINE)) % 2
						? Material.Paint
						: Material.Trim;
				seed = 0.5;
			} else if (road) {
				material = Material.Asphalt;
				seed = 0.3;
				// a broken white line down the middle, and a solid one along each edge
				if (d < 0.4 && k % 36 < 18) material = Material.Paint;
				else if (d > width / 2 - 0.45) material = Material.Paint;
			} else if (kerb) {
				// rumble strips, in two colours
				material = Math.round((x + z) / 2.2) % 2 ? Material.Paint : Material.Awning;
				seed = 0.02;
			} else if ((Math.round(x / FINE) * 7 + Math.round(z / FINE) * 3) % 11 === 0) {
				// the pale ground round it, flecked and patched
				material = Material.Concrete;
			}
			blocks.add(x, floor, z, FINE, material, seed, 0);
		}
	// the pit's walls, the sides and the far end, down to the track
	for (let y = -pit + FINE / 2; y < 0; y += FINE) {
		for (let z = HALL.z + FINE / 2; z < back; z += FINE) {
			put(left - FINE / 2, y, z, Material.Trim, FINE);
			put(right + FINE / 2, y, z, Material.Trim, FINE);
		}
		for (let x = left + FINE / 2; x < right; x += FINE)
			put(x, y, back + FINE / 2, Material.Trim, FINE);
	}
	// the wall onto the arcade, from the track up, open to the deck
	for (let y = -pit + FINE / 2; y < ceiling; y += FINE)
		for (let x = left + FINE / 2; x < right; x += FINE) {
			const open = x > opening.from && x < opening.to && y > 0 && y < opening.high;
			const frame =
				!open &&
				x > opening.from - FINE &&
				x < opening.to + FINE &&
				y > -FINE &&
				y < opening.high + FINE;
			if (frame && y > 0) put(x, y, HALL.z, Material.Neon, FINE);
			else if (!open) put(x, y, HALL.z, y < 0.5 ? Material.Neon : Material.Trim, FINE);
		}
	// the deck over the pit: a slab, its face dropping to the track, posts and a rail along its edge
	for (let x = deck.from + FINE / 2; x < deck.to; x += FINE) {
		for (let z = HALL.z + FINE / 2; z < HALL.z + deck.out; z += FINE)
			put(x, -FINE / 2, z, Math.round(x / FINE) % 4 ? Material.Metal : Material.Trim, FINE);
		const edge = HALL.z + deck.out + FINE / 2;
		for (let y = -pit + FINE / 2; y < 0; y += FINE)
			put(x, y, edge, y > -1.6 ? Material.Neon : Material.Trim, FINE);
		put(x, 2.6, edge - FINE, Material.Neon, FINE / 2);
	}
	for (let x = deck.from + 0.4; x < deck.to - 2; x += 4)
		for (let y = FINE / 2; y < 2.6; y += FINE)
			put(x, y, HALL.z + deck.out - 0.2, Material.Metal, FINE / 2);
	// the stair, a mass of steps down the right wall, chained off at its head
	const steps = Math.round(pit / 0.75);
	for (let k = 0; k < steps; k++)
		box(
			put,
			[stair.x[0], stair.x[1]],
			[-pit, -(k + 1) * 0.75],
			[HALL.z + deck.out + k * stair.tread, HALL.z + deck.out + (k + 1) * stair.tread],
			k % 2 ? Material.Metal : Material.Trim
		);
	box(
		put,
		[stair.x[0], stair.x[1]],
		[-1.6, -1.4],
		[HALL.z + deck.out + 0.2, HALL.z + deck.out + 0.5],
		Material.Awning
	);
	// the bridge: its ramps solid, its level deck over the crossing, a rail down each side
	const deckAt = new Map<
		string,
		{ x: number; z: number; h: number; edge: boolean; u: number; k: number }
	>();
	MIDDLE.forEach(([mx, mz], k) => {
		const h = heightAt(k / MIDDLE.length);
		if (h < 0.3) return;
		const f = middleAt(k / MIDDLE.length).forward;
		for (let u = -width / 2; u <= width / 2; u += FINE / 2) {
			const [x, z] = [mx + f[1] * u, mz - f[0] * u];
			const key = `${Math.round(x / FINE)},${Math.round(z / FINE)}`;
			const was = deckAt.get(key);
			if (!was || was.h < h)
				deckAt.set(key, { x, z, h, edge: Math.abs(u) > width / 2 - FINE, u, k });
		}
	});
	for (const { x, z, h, edge, u, k } of deckAt.values()) {
		const top = -pit + h;
		const level = h > BRIDGE.height - 0.6;
		// a ramp is a mass of steps; the level deck is a slab, with the ground road running under it
		for (let c = top - FINE * 1.5; c > (level ? top - 1.5 : floor); c -= FINE)
			put(x, c, z, Material.Trim, FINE);
		// the road up and over: asphalt with a broken line down the middle and white at each edge
		put(
			x,
			top - FINE / 2,
			z,
			edge || Math.abs(u) > width / 2 - 1.2 || (Math.abs(u) < 0.4 && k % 36 < 18)
				? Material.Paint
				: Material.Asphalt,
			FINE
		);
		if (edge) {
			put(x, top + FINE / 2, z, Material.Trim, FINE);
			put(
				x,
				top + FINE * 1.5,
				z,
				Math.round(x + z) % 9 === 0 ? Material.Neon : Material.Trim,
				FINE
			);
		}
	}
	// tyre walls down both sides of the course, banded in light, riding the ramps
	MIDDLE.forEach(([mx, mz], k) => {
		const f = middleAt(k / MIDDLE.length).forward;
		const h = heightAt(k / MIDDLE.length);
		for (const side of [-1, 1]) {
			const off = side * (width / 2 + 1.4);
			const [x, z] = [mx + f[1] * off, mz - f[0] * off];
			if (Math.abs(x) > right - 1.5 || z > back - 1) continue;
			// the ground road under the bridge has no wall: the bridge is over it
			if (h < 0.5 && awayFromBridge(x, z) < width / 2 + 1.8) continue;
			// and the bridge's own edges are its rail
			if (h > BRIDGE.height - 0.6) continue;
			const band = Math.round(k / 2) % 7 === 0;
			put(x, -pit + h + 0.5, z, band ? Material.Neon : Material.Trim, 1);
			put(x, -pit + h + 1.5, z, Material.Trim, 1);
		}
	});
	// the scoreboard's two cables, from the ceiling over the crossing
	for (const x of [-9, 9])
		for (let y = 12; y < ceiling; y += FINE) put(x, y, FIGURE.z, Material.Trim, FINE / 2);
	// rigs of light overhead, down the length of the hall
	for (const x of [-14, 0, 14])
		for (let z = HALL.z + 10; z < back - 4; z += 12)
			put(x, ceiling - 0.4, z, Material.Cool, COARSE);
};

/**
 * What is on the walls (owner, 2026-12-14: more detail): in the front room a frieze of ribs under a
 * cornice, posters framed on the clear stretch of the left wall, pipes and a duct across the ceiling;
 * in the hall ribs and hung banners down both sides, a chequered flag across the far wall,
 * sponsor boards round the pit, trusses and a gantry over the start line. All of it dark and quiet:
 * the lamps do the lighting.
 */
export const walls = (blocks: Blocks) => {
	const put = putter(blocks, 0.31, 30);
	const { left, right, ceiling, front, back } = ROOM;
	const { pit } = HALL;
	const [w, ceil] = [HALL.half, ceiling];
	// the front room: ribs up the side walls under a cornice, only above the cabinets
	for (const side of [-1, 1] as const)
		for (let z = front + 4; z < HALL.z - 2; z += 3) {
			const x = side * (right - FINE);
			for (let y = 10; y < ceil - 1; y += FINE) put(x, y, z, Material.Concrete, FINE);
			put(x, ceil - 0.6, z, Material.Stone, FINE);
		}
	for (const side of [-1, 1] as const)
		for (let z = front + 1; z < HALL.z - 1; z += FINE) {
			put(side * (right - FINE / 2), ceil - 0.4, z, Material.Stone, FINE);
			put(side * (right - FINE / 2), 9.6, z, Material.Trim, FINE / 2);
		}
	// posters on the clear stretch of the left wall, each framed, in its own colour
	[3.5, 8.5, 13.5].forEach((z, i) => {
		const poster = putter(blocks, 0.12 + i * 0.3, 30);
		const x = left + FINE;
		box(poster, [x - FINE / 2, x + FINE / 2], [3.6, 8.4], [z - 1.9, z + 1.9], Material.Trim);
		box(poster, [x, x + FINE], [3.9, 8.1], [z - 1.6, z + 1.6], Material.Awning);
		box(poster, [x, x + FINE * 1.5], [5.4, 6.3], [z - 1.2, z + 1.2], Material.Paint);
	});
	// pipes and a duct across the ceiling, hung on brackets
	for (const x of [-21, 21])
		for (let z = front + 1; z < HALL.z - 1; z += FINE / 2)
			put(x, ceil - 1.0, z, Material.Metal, FINE);
	for (let z = 6; z < HALL.z - 6; z += FINE) {
		for (let a = -2.2; a <= 2.2; a += FINE) {
			put(a, ceil - 2.3, z, Material.Metal, FINE);
			put(a, ceil - 3.0, z, Math.round(z / 3) % 4 ? Material.Metal : Material.Trim, FINE);
		}
	}
	// the hall: ribs down both sides and banners between them, above and below the deck
	for (const side of [-1, 1] as const)
		for (let z = HALL.z + 6; z < back - 2; z += 6) {
			const x = side * (w - FINE);
			for (let y = 0; y < ceil - 0.8; y += FINE)
				put(x, y + FINE / 2, z, Material.Concrete, FINE);
			// a banner hung between this rib and the next, in a colour of its own
			const banner = putter(blocks, ((z * 0.0737) % 1) + (side > 0 ? 0.5 : 0), 30);
			box(
				banner,
				[x - FINE / 2, x + FINE / 2],
				[5, 11.6],
				[z + 1.1, z + 4.9],
				Material.Awning
			);
			box(banner, [x - FINE, x], [5, 11.6], [z + 1.1, z + 1.4], Material.Trim);
			box(banner, [x - FINE, x], [6.3, 7.2], [z + 1.5, z + 4.5], Material.Paint);
		}
	// the far wall: a chequered flag the width of the hall, above a band of sponsor boards
	for (let x = -w + 2; x < w - 2; x += FINE)
		for (let y = 4; y < 8; y += FINE)
			put(
				x,
				y,
				back - FINE,
				(Math.round(x / FINE) + Math.round(y / FINE)) % 2 ? Material.Paint : Material.Trim,
				FINE
			);
	// sponsor boards round the pit, above the tyres: panels of colour in turn
	const boards = (alongX: boolean, at: number, from: number, to: number) => {
		for (let t = from; t < to; t += 4) {
			const sponsor = putter(blocks, ((t * 0.113) % 1) + 0.05, 30);
			const kind = [Material.Awning, Material.Stone, Material.Awning, Material.Trim][
				Math.round((t - from) / 4) % 4
			];
			if (alongX)
				box(sponsor, [t + 0.2, t + 3.8], [-pit + 2.6, -pit + 4.4], [at - FINE, at], kind);
			else box(sponsor, [at - FINE, at], [-pit + 2.6, -pit + 4.4], [t + 0.2, t + 3.8], kind);
		}
	};
	boards(false, -w + FINE * 2, HALL.z + 6, back - 4);
	boards(false, w - FINE, HALL.z + 22, back - 4);
	boards(true, back - FINE * 2, -w + 4, w - 4);
	// trusses across the hall's roof, and a duct down its length
	for (let z = HALL.z + 12; z < back - 4; z += 12)
		for (let x = -w + 1; x < w - 1; x += FINE) put(x, ceil - 1.2, z, Material.Metal, FINE);
	for (const x of [-24, 24])
		for (let z = HALL.z + 2; z < back - 2; z += FINE / 2)
			put(x, ceil - 2.0, z, Material.Metal, FINE);
	// the start gantry: two posts at the road's edges and a chequered beam across it
	const { at, forward } = middleAt(0);
	const across: [number, number] = [forward[1], -forward[0]];
	for (const side of [-1, 1]) {
		const off = side * (WIDTH / 2 + 1.4);
		for (let y = -pit; y < -pit + 8.5; y += FINE)
			put(
				at[0] + across[0] * off,
				y + FINE / 2,
				at[1] + across[1] * off,
				Material.Metal,
				FINE
			);
	}
	for (let off = -(WIDTH / 2 + 1.4); off <= WIDTH / 2 + 1.4; off += FINE)
		for (let y = -pit + 8; y < -pit + 9.3; y += FINE)
			put(
				at[0] + across[0] * off,
				y,
				at[1] + across[1] * off,
				(Math.round(off / FINE) + Math.round(y / FINE)) % 2
					? Material.Paint
					: Material.Trim,
				FINE
			);
};

/**
 * Light overhead and underfoot in the front room: neon trusses across the ceiling, hung with
 * lamps, and a lit strip in the carpet that leads from the booth to the gokarts spot's glass.
 */
export const rigs = (blocks: Blocks) => {
	const put = putter(blocks, 0.83);
	const { left, right, ceiling } = ROOM;
	for (const z of [14, 28, 42]) {
		for (let x = left + 2; x < right - 2; x += FINE)
			put(x, ceiling - 1.4, z, Material.Metal, FINE);
		for (let x = left + 6; x < right - 4; x += 18)
			box(put, [x, x + 1.5], [ceiling - 3, ceiling - 1.6], [z - 0.4, z + 0.4], Material.Neon);
	}
};

/** How one kind of upright differs from the next: the wings, the art, the marquee, the controls, the crown. */
export type Style = {
	/** Half its width: the screen is the same, the cabinet round it is not. */
	half: number;
	art: 'stripes' | 'checks' | 'glow';
	marquee: 'flat' | 'arch' | 'step';
	controls: 'stick' | 'wheel' | 'ball' | 'guns';
	crown: 'bar' | 'dome' | 'none';
	bezel: MaterialId;
	/** What makes it a machine of its own: a silhouette no other has. */
	shape: 'tower' | 'racer' | 'stack' | 'gunner' | 'pad';
};

export const STYLES: readonly Style[] = [
	{
		half: 1.5,
		art: 'stripes',
		marquee: 'flat',
		controls: 'stick',
		crown: 'none',
		bezel: Material.Trim,
		shape: 'tower'
	},
	{
		half: 1.8,
		art: 'checks',
		marquee: 'arch',
		controls: 'wheel',
		crown: 'bar',
		bezel: Material.Metal,
		shape: 'racer'
	},
	{
		half: 1.5,
		art: 'glow',
		marquee: 'step',
		controls: 'ball',
		crown: 'dome',
		bezel: Material.Trim,
		shape: 'stack'
	},
	{
		half: 1.8,
		art: 'stripes',
		marquee: 'arch',
		controls: 'guns',
		crown: 'dome',
		bezel: Material.Stone,
		shape: 'gunner'
	},
	{
		half: 1.5,
		art: 'checks',
		marquee: 'step',
		controls: 'stick',
		crown: 'bar',
		bezel: Material.Metal,
		shape: 'pad'
	}
];

/** What a cabinet's shape adds to the box (in its own terms: `a` across, `d` back from the face). */
const extras = (
	place: (a: number, y: number, d: number, m: MaterialId, size?: number) => void,
	{ shape }: Style,
	half: number
) => {
	if (shape === 'tower') {
		// a lit spine and a stepped crest climbing well over the others
		for (let y = 8.6; y < 11; y += FINE) place(0, y, 0.6, Material.Neon, FINE / 2);
		for (let k = 0; k < 3; k++)
			for (const a of [-1, 1] as const)
				place(a * (0.9 - k * 0.3), 8.6 + k * FINE, 0.6, Material.Trim, FINE);
		place(0, 11.3, 0.6, Material.Cool, FINE);
	} else if (shape === 'racer') {
		// the hood's flares, a wing on posts over the top, pedals on the floor
		for (const a of [-1, 1] as const)
			for (let y = 3; y < 5.6; y += FINE)
				place(a * (half + 0.2), y, -0.4, Material.Metal, FINE);
		for (const a of [-1, 1] as const)
			for (let y = 8; y < 9.4; y += FINE)
				place(a * (half - 0.4), y, 2.4, Material.Metal, FINE / 2);
		for (let a = -half; a < half; a += FINE / 2) place(a, 9.5, 2.4, Material.Neon, FINE / 2);
		for (const a of [-0.4, 0.4]) place(a, 0.4, -1.1, Material.Metal, FINE / 2);
	} else if (shape === 'stack') {
		// a speaker each side, ringed in light, and a second small screen over the marquee
		for (const a of [-1, 1] as const) {
			for (let y = 4.4; y < 7.4; y += FINE)
				for (let d = 0.5; d < 1.7; d += FINE)
					place(a * (half + 0.4), y, d, Material.Metal, FINE);
			place(a * (half + 0.4), 5.9, 0.2, Material.Neon, FINE / 2);
		}
		for (let a = -0.75; a <= 0.75; a += FINE)
			for (let y = 8.5; y < 9.8; y += FINE / 2) place(a, y, 0.5, Material.Cool, FINE / 2);
	} else if (shape === 'gunner') {
		// a ring of light round the sight, and a lamp on each shoulder
		for (let t = 0; t < Math.PI * 2; t += Math.PI / 5)
			place(Math.cos(t) * 1.1, 9.4 + Math.sin(t) * 1.1, 0.4, Material.Neon, FINE / 2);
		for (const a of [-1, 1] as const) place(a * half, 8.4, 0.1, Material.Cool, FINE / 2);
	} else {
		// a dance pad laid out before it, its tiles lit in turn
		for (let a = -1.5; a < 1.5; a += FINE)
			for (let d = -3.5; d < -0.5; d += FINE)
				place(
					a + FINE / 2,
					FINE / 2,
					d + FINE / 2,
					(Math.round(a / FINE) + Math.round(d / FINE)) % 2
						? Material.Neon
						: Material.Trim,
					FINE
				);
	}
};

/** A cabinet: a tall dark box, art down its sides, a screen, a marquee, controls and a crown, each style its own. */
export const cabinet = (
	blocks: Blocks,
	at: [number, number],
	facing: 'front' | 'left' | 'right',
	hue: number,
	dead = false,
	style: Style = STYLES[0]
) => {
	const put = putter(blocks, hue, 10);
	const [cx, cz] = at;
	// in its own terms: `a` across its face, `d` back from it
	const place = (a: number, y: number, d: number, m: MaterialId, size = FINE) => {
		if (facing === 'front') put(cx + a, y, cz + d, m, size);
		else if (facing === 'left') put(cx + d, y, cz - a, m, size);
		else put(cx - d, y, cz + a, m, size);
	};
	const { half } = style;
	for (let a = -half + FINE / 2; a < half; a += FINE)
		for (let y = FINE / 2; y < 8; y += FINE)
			for (let d = FINE / 2; d < 3; d += FINE) {
				const side = Math.abs(a) > 1.1;
				const face = d < FINE;
				const screen = face && y > 3.8 && y < 6.2 && Math.abs(a) < 1.1;
				const lit = marqueeLit(style, a, y);
				const panel = y > 3 && y < 3.8 && d < 2;
				const art =
					style.art === 'stripes'
						? Math.round(y / FINE) % 6 === 0
							? Material.Neon
							: Material.Awning
						: style.art === 'checks'
							? (Math.round(y / FINE) + Math.round(d / FINE)) % 4
								? Material.Awning
								: Material.Neon
							: Material.Trim;
				if (screen) place(a, y, d + FINE, dead ? Material.Glass : Material.Screen);
				else if (face && y > 6.8 && lit)
					place(a, y, d, dead ? Material.Trim : Material.Neon);
				else if (panel && face) place(a, y, d - FINE, Material.Stone);
				else if (side && y > 1 && y < 7)
					place(
						a,
						y,
						d,
						style.art === 'glow' && d > 0.5 && d < 2.2 ? Material.Trim : art
					);
				else if (face || side || y > 7.5)
					place(a, y, d, y > 3.8 && y < 6.2 && face ? style.bezel : Material.Trim);
			}
	if (dead) return;
	extras(place, style, half);
	// the marquee's extra: an arch rising in the middle, steps down each side
	if (style.marquee === 'arch')
		for (let a = -0.6; a <= 0.6; a += FINE)
			for (let y = 8; y < 8.9 - Math.abs(a) * 0.9; y += FINE) place(a, y, 0.3, Material.Neon);
	// the controls on the panel
	const buttons = [-0.6, 0, 0.6];
	if (style.controls === 'stick') {
		for (let y = 4; y < 5; y += FINE / 2) place(-0.45, y, 0.9, Material.Metal, FINE / 2);
		place(-0.45, 5.15, 0.9, Material.Neon, FINE);
		for (const a of [0.2, 0.7]) place(a, 3.95, 0.1, Material.Neon, FINE / 2);
	} else if (style.controls === 'wheel') {
		for (let t = 0; t < Math.PI * 2; t += Math.PI / 4)
			place(Math.cos(t) * 0.75, 4.7 + Math.sin(t) * 0.75, -0.55, Material.Neon, FINE / 2);
		place(0, 4.7, -0.55, Material.Metal, FINE / 2);
	} else if (style.controls === 'ball') {
		place(0, 4.1, 0.6, Material.Neon, FINE * 1.2);
		for (const a of [-0.9, 0.9]) place(a, 3.95, 0.1, Material.Neon, FINE / 2);
	} else {
		// a gun to each hand, on its cord
		for (const a of [-0.85, 0.85]) {
			place(a, 4.2, 0.1, Material.Metal, FINE / 2);
			place(a, 3.9, 0.55, Material.Metal, FINE / 2);
			place(a + Math.sign(a) * 0.3, 3.6, 0.2, Material.Neon, FINE / 2);
		}
	}
	void buttons;
	// the crown: a bar of light across the top, or a dome of it
	if (style.crown === 'bar')
		for (let a = -half; a < half; a += FINE / 2) place(a, 8.3, 0.3, Material.Cool, FINE / 2);
	else if (style.crown === 'dome')
		for (const [a, y, s] of [
			[0, 8.4, 1.1],
			[0, 9.1, 0.7]
		] as const)
			place(a, y, 1.3, Material.Cool, s);
};

/** Where a style's marquee is lit: all of it, or only the middle, or a stepped crest. */
const marqueeLit = (style: Style, a: number, y: number) =>
	style.marquee === 'flat'
		? true
		: style.marquee === 'arch'
			? Math.abs(a) < 1.1 || y < 7.4
			: Math.abs(a) < 0.9 || y < 7.4;

/**
 * A pinball machine, seen from its player's end: legs, a sloped playfield with bumpers and a pair of
 * flippers, a glass top (a pane, laid on by the page: `panes.ts`), and a tall backbox with its
 * own lit screen. Its front is toward `facing`; the back stands against the wall.
 */
export const pinball = (
	blocks: Blocks,
	at: [number, number],
	facing: 'left' | 'right',
	hue: number,
	variant = 0
) => {
	const put = putter(blocks, hue, 11);
	const [cx, cz] = at;
	// `a` across it, `d` back from the player's end
	const place = (a: number, y: number, d: number, m: MaterialId, size = FINE) =>
		facing === 'left' ? put(cx + d, y, cz - a, m, size) : put(cx - d, y, cz + a, m, size);
	const { width, length } = PINBALL;
	// the legs, and the apron under the playfield
	for (const a of [-width / 2 + 0.2, width / 2 - 0.2])
		for (const d of [0.4, length - 1.2])
			for (let y = FINE / 2; y < 2.6; y += FINE) place(a, y, d, Material.Metal);
	for (let a = -width / 2; a < width / 2; a += FINE)
		for (let d = 0; d < length; d += FINE) {
			// the playfield climbs from the player's end to the backbox
			const y = 2.6 + (d / length) * 1.6;
			const edge = Math.abs(a) > width / 2 - FINE || d < FINE;
			place(a + FINE / 2, y, d + FINE / 2, edge && d < FINE ? Material.Neon : Material.Trim);
			if (edge && d > FINE) place(a + FINE / 2, y + FINE, d + FINE / 2, Material.Awning);
		}
	// bumpers, lit, and the pair of flippers near the player
	for (const [a, d] of [
		[-0.6, 3.2],
		[0.5, 3.6],
		[0, 2.5]
	])
		place(a, 2.6 + (d / length) * 1.6 + 0.6, d, Material.Neon, FINE);
	for (const a of [-0.55, 0.55]) place(a, 3.0, 0.7, Material.Cool, FINE / 2);
	// the backbox: a tall lit head with a screen and a crest of light
	for (let a = -width / 2; a < width / 2; a += FINE)
		for (let y = 4.2; y < 9.6; y += FINE) {
			const screen = y > 5.4 && y < 8.4 && Math.abs(a) < width / 2 - FINE;
			for (let d = length - 1.2; d < length; d += FINE)
				place(
					a + FINE / 2,
					y,
					d,
					screen && d < length - 0.5 ? Material.Screen : Material.Trim
				);
		}
	for (let a = -width / 2; a < width / 2; a += FINE / 2)
		place(a, 9.8, length - 0.9, Material.Neon, FINE / 2);
	// each table its own: a wire ramp arching over the field, a star on the backbox, or twin spinners
	if (variant === 1)
		for (let t = 0; t <= Math.PI; t += Math.PI / 8)
			place(
				Math.cos(t) * (width / 2 - 0.3),
				3.6 + Math.sin(t) * 1.3,
				2.3,
				Material.Neon,
				FINE / 2
			);
	else if (variant === 2) {
		for (const [a, y] of [
			[0, 11],
			[-0.7, 10.4],
			[0.7, 10.4],
			[0, 10.4]
		])
			place(a, y, length - 0.9, Material.Cool, FINE / 2);
	} else
		for (const a of [-0.8, 0.8])
			for (let y = 3.5; y < 4.5; y += FINE / 2) place(a, y, 4.6, Material.Awning, FINE / 2);
};

/** What a pinball machine measures: across, and from the player's end to the backbox. */
export const PINBALL = { width: 2.8, length: 6 } as const;
/** Where the pinball machines stand along the right wall: the player's end toward the room. */
export const PINBALLS: readonly { at: [number, number]; hue: number }[] = [
	{ at: [17.4, 12.5], hue: 0.05 },
	{ at: [17.4, 16.5], hue: 0.55 },
	{ at: [17.4, 20.5], hue: 0.8 }
];

/** GRAB.EXE: a glass case full of prizes on a lit base, the claw hanging inside. */
export const claw = (blocks: Blocks) => {
	const put = putter(blocks, 0.27, 10);
	const [x0, x1, z0, z1] = [17, 22, 25.5, 30.5];
	box(put, [x0, x1], [0, 3], [z0, z1], Material.Metal);
	box(put, [x0, x1], [2.25, 3], [z0, z1], Material.Neon);
	// the case: glass you see straight through, so only its frame is drawn, edged in light
	for (const x of [x0 + FINE / 2, x1 - FINE / 2])
		for (const z of [z0 + FINE / 2, z1 - FINE / 2])
			for (let y = 3 + FINE / 2; y < 9; y += FINE) put(x, y, z, Material.Neon);
	box(put, [x0, x1], [9, 10.5], [z0, z1], Material.Neon);
	// prizes heaped in the bottom of the case
	for (let x = x0 + 1; x < x1 - 0.5; x += FINE)
		for (let z = z0 + 1; z < z1 - 0.5; z += FINE)
			if (Math.round(x * 4 + z * 7) % 3 !== 0)
				put(
					x,
					3.4 + ((Math.round(x * 5 + z) % 3) * FINE) / 2,
					z,
					Math.round(x + z) % 2 ? Material.Awning : Material.Warm,
					FINE
				);
};

/** The photo booth, its curtain, and the jukebox beside it. */
export const booth = (blocks: Blocks) => {
	const put = putter(blocks, 0.58, 10);
	box(put, [7, 13], [0, 10], [50, 55.5], Material.Concrete, FINE, true);
	box(put, [7.5, 12.5], [9, 10], [49.25, 50], Material.Neon);
	// a stepped, arched crest over it, and a strip of photo frames down its flank
	for (let a = 0; a <= Math.PI; a += 0.25)
		put(10 + Math.cos(a) * 3.2, 10.2 + Math.sin(a) * 1.6, 52, Material.Neon, FINE / 2);
	for (let x = 8; x < 12.5; x += FINE) put(x, 10.6, 52.2, Material.Metal);
	for (let y = 2; y < 8; y += 1.9) box(put, [13, 13.4], [y, y + 1.3], [51, 52.6], Material.Cool);
	// the curtain, half drawn, and light inside
	for (let x = 7.5; x < 10.5; x += FINE)
		for (let y = 1; y < 8.5; y += FINE) put(x, y, 49.6, Material.Awning);
	box(put, [10.5, 12.5], [1, 8.5], [50.75, 51.5], Material.Warm);
	// the jukebox: an arch of neon over a lit face
	const juke = putter(blocks, 0.33, 7);
	box(juke, [-0.5, 3.5], [0, 5.25], [53, 55.5], Material.Metal);
	box(juke, [0, 3], [1.5, 4.5], [52.25, 53], Material.Warm);
	for (let a = 0; a <= Math.PI; a += 0.2)
		juke(1.5 + Math.cos(a) * 2, 5.25 + Math.sin(a) * 1.6, 53.5, Material.Neon);
};

/** The change machine and the bench by the window. */
export const change = (blocks: Blocks) => {
	const put = putter(blocks, 0.75, 7);
	box(put, [-19, -16], [0, 6.75], [0.75, 2.25], Material.Metal);
	box(put, [-18.5, -16.5], [3.75, 5.25], [2.25, 3], Material.Screen);
	box(put, [-18, -17], [1.5, 2.25], [2.25, 3], Material.Neon);
	box(put, [-15, -8], [0, 1.5], [0.75, 2.25], Material.Stone);
	// a hopper over it, ringed in light, and a tray of coins below
	box(put, [-18.5, -16.5], [6.75, 8.25], [1.1, 2.25], Material.Trim);
	for (let t = 0; t < Math.PI * 2; t += Math.PI / 3)
		put(-17.5 + Math.cos(t) * 0.9, 7.5 + Math.sin(t) * 0.5, 1, Material.Neon, FINE / 2);
	for (let x = -17.9; x < -17; x += FINE / 2) put(x, 1.3, 3.2, Material.Warm, FINE / 2);
};

/** The prize counter along the front, shelves of prizes behind it, a bell. */
export const counter = (blocks: Blocks) => {
	const put = putter(blocks, 0.19, 9);
	box(put, [11, 22.5], [0, 3], [3.75, 5.25], Material.Trim);
	box(put, [11, 22.5], [0.75, 1.5], [5.25, 6], Material.Neon);
	box(put, [11, 22.5], [3, 3.75], [3.75, 5.25], Material.Stone);
	// glass on top of the counter, prizes under it
	box(put, [11, 22.5], [3.75, 5.25], [4.5, 5.25], Material.Glass);
	// shelves on the wall behind
	for (let y = 2; y < 10; y += 2.5) {
		box(put, [11, 22.5], [y, y + FINE], [0, 1.5], Material.Metal);
		for (let x = 11.5; x < 22; x += 1.5)
			put(x, y + FINE * 1.5, 0.75, Math.round(x + y) % 3 ? Material.Awning : Material.Warm);
	}
	// the rack of power gloves: dark plates, fingers, a lit lens in the palm
	for (const x of [18.4, 19.5, 20.6]) {
		for (const [dx, dy] of [
			[0, 0],
			[0, 1],
			[-1, 1],
			[1, 1],
			[-1, 2],
			[0, 2],
			[1, 2]
		])
			put(x + (dx * FINE) / 2, 5.4 + (dy * FINE) / 2, 4.9, Material.Metal, FINE / 2);
		put(x, 5.4 + FINE / 2, 5.3, Material.Cool, FINE / 2);
	}
	// a scalloped canopy over the whole counter, high above the eyes, its edge lit
	for (let x = 11; x < 22.5; x += FINE) {
		const dip = Math.round(x / FINE) % 2 ? 0 : FINE;
		put(x, 8.6, 5.6 + dip, Material.Awning, FINE);
		put(x, 8.6, 4.6, Material.Awning, FINE);
		if (!dip) put(x, 8.0, 6.2, Material.Neon, FINE / 2);
	}
	// the bell
	put(13, 4.1, 4.5, Material.Metal, FINE / 2);
	put(13, 4.4, 4.5, Material.Metal, FINE / 2);
};

/** The high score wall on the left, lit from behind. */
export const scores = (blocks: Blocks) => {
	const put = putter(blocks, 0.44, 13);
	const x = ROOM.left + FINE / 2;
	// the wall: a lit frame, a dark glass ground, and ten ranked rows (rank, a name, a score)
	for (let z = 20; z < 34; z += FINE)
		for (let y = 2; y < 12; y += FINE) {
			const edge = z < 20.8 || z > 33.2 || y < 2.8 || y > 11.2;
			put(x, y, z, edge ? Material.Neon : Material.Glass);
		}
	for (let row = 0; row < 10; row++) {
		const y = 10.4 - row * 0.78;
		const rows = putter(blocks, row / 10, 13);
		// the rank
		rows(x + FINE, y, 21.6, Material.Cool);
		// the name: three letters of lit cubes, each a little different
		for (let k = 0; k < 3; k++)
			if ((row * 3 + k) % 4 !== 3) rows(x + FINE, y, 22.8 + k * 1.1, Material.Neon);
		// the score: a bar that shortens down the board
		for (let z = 27; z < 32.6 - row * 0.45; z += FINE)
			rows(x + FINE, y, z, row === 0 ? Material.Cool : Material.Neon);
	}
};

/** The back: a staff door with no handle, a corkboard of notices. */
export const back = (blocks: Blocks) => {
	const put = putter(blocks, 0.66, 13);
	box(put, [-18, -14], [0, 8], [55.25, 56], Material.Metal);
	box(put, [-18.75, -13.25], [8, 8.75], [55.25, 56], Material.Trim);
	box(put, [-12, -6], [3, 9], [55.25, 56], Material.Awning);
	for (const [x, y] of [
		[-11, 7.5],
		[-9, 6],
		[-8, 8],
		[-10.5, 4.5],
		[-7.5, 4.8]
	])
		box(put, [x, x + 1.5], [y, y + 1.5], [54.75, 55.25], Material.Stone);
};

/** The crowd on the pit's floor, watching the loop, and the referee at the line with the flag up. */
const CROWD: readonly Person[] = [
	...SPECTATORS.map(({ at, faces }, i): Person => ({
		at: [at[0], -HALL.pit, at[1]],
		faces,
		pose: i % 3 === 0 ? 'phone' : 'stand',
		look: dressed(0.07 + i * 0.083, {
			head: (['hair', 'long', 'hood', 'cap'] as const)[i % 4],
			height: 0.9 + (i % 3) * 0.06,
			carries: i % 4 === 1 ? 'bag' : undefined
		})
	})),
	// the referee, at the line, inside the course, the flag up
	{
		at: [middleAt(0).at[0], -HALL.pit, middleAt(0).at[1] + 7],
		faces: [0, -1],
		pose: 'strap',
		look: dressed(0.97, { head: 'cap', lit: true })
	}
];

/**
 * The people in the arcade: the attendant behind the prize counter, one playing in the row and
 * one at a machine along the wall, one waiting for the photo booth, one reading the scores. The
 * city's jointed people, each held in a pose.
 */
export const PEOPLE: readonly Person[] = [
	...CROWD,
	{ at: [17.25, 0, 2.25], faces: [0, 1], pose: 'work', look: dressed(0.173, { head: 'cap' }) },
	// up on the gallery, behind the glass, where no one goes
	{
		at: GALLERY_PEOPLE[0],
		faces: [0, -1],
		pose: 'stand',
		look: dressed(0.311, { head: 'long' })
	},
	{
		at: GALLERY_PEOPLE[1],
		faces: [-1, 0],
		pose: 'phone',
		look: dressed(0.719, { height: 1.04 })
	},
	{ at: [-6, 0, 27.75], faces: [0, 1], pose: 'play', look: dressed(0.389, { head: 'hood' }) },
	// along the right wall, out of the row's sight lines, so every live screen can be seen
	{
		at: [19.5, 0, 40.125],
		faces: [1, 0],
		pose: 'play',
		look: dressed(0.661, { head: 'long', height: 0.94 })
	},
	{
		at: [13.5, 0, 46.5],
		faces: [0, 1],
		pose: 'phone',
		look: dressed(0.827, { height: 1.05, carries: 'pack' })
	},
	{
		at: [-20.25, 0, 23.25],
		faces: [-1, 0],
		pose: 'stand',
		look: dressed(0.547, { head: 'long', carries: 'bag' })
	}
];

/** Every cube of the room (not its people, who are drawn on joints). */
export const arcadeBlocks = (): Block[] => {
	const blocks = new Blocks();
	// the row: four cabinets toward the door
	CABINETS.forEach((c, i) =>
		cabinet(
			blocks,
			[c.x, ROW_Z],
			'front',
			c.hue,
			'dead' in c,
			STYLES[(i * 2 + 1) % STYLES.length]
		)
	);
	PINBALLS.forEach((p, i) => pinball(blocks, p.at, 'left', p.hue, i));
	// more along the right wall and the back, for the look of a busy room
	for (let z = 36; z < 50; z += 4)
		cabinet(
			blocks,
			[ROOM.right - 3, z],
			'left',
			0.15 + z / 97,
			false,
			STYLES[(z / 4) % STYLES.length]
		);
	for (let z = 36; z < 44; z += 4)
		cabinet(
			blocks,
			[ROOM.left + 3, z],
			'right',
			0.7 + z / 101,
			false,
			STYLES[(z / 4 + 2) % STYLES.length]
		);
	claw(blocks);
	booth(blocks);
	change(blocks);
	counter(blocks);
	scores(blocks);
	back(blocks);
	hall(blocks);
	walls(blocks);
	rigs(blocks);
	structure(blocks);
	shell(blocks);
	return blocks.out;
};
