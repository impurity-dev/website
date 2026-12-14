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
import { CABINETS, DOORS, ROOM, ROW_Z, WINDOW } from './room';

const FINE = 0.75;
const COARSE = 1.5;

type Put = (x: number, y: number, z: number, material: MaterialId, size?: number) => void;

const putter =
	(blocks: Blocks, seed: number, top: number = ROOM.ceiling): Put =>
	(x, y, z, material, size = FINE) =>
		blocks.add(x, y, z, size, material, seed, y / top);

/** Fill a box of cubes (or, `hollow`, only its outside). */
const box = (
	put: Put,
	[x0, x1]: [number, number],
	[y0, y1]: [number, number],
	[z0, z1]: [number, number],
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
	const xs = steps(x0, x1);
	const ys = steps(y0, y1);
	const zs = steps(z0, z1);
	xs.forEach((x, i) =>
		ys.forEach((y, j) =>
			zs.forEach((z, k) => {
				const edge =
					i === 0 ||
					i === xs.length - 1 ||
					j === 0 ||
					j === ys.length - 1 ||
					k === 0 ||
					k === zs.length - 1;
				if (!hollow || edge) put(x, y, z, material, size);
			})
		)
	);
};

/** The shell: carpet, walls, ceiling, the doors and the window onto the street. */
export const shell = (blocks: Blocks) => {
	const put = putter(blocks, 0.11);
	const { left, right, front, back, ceiling } = ROOM;
	// the carpet: dark, with a pattern that glows under the black light
	for (let x = left + FINE / 2; x < right; x += FINE)
		for (let z = front + FINE / 2; z < back; z += FINE) {
			const [i, j] = [Math.round(x / FINE), Math.round(z / FINE)];
			const ring = (i * i + j * j * 3) % 23 === 0 || (i + 2 * j) % 17 === 0;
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
			y < 0.8 || Math.abs(y - (ceiling - 1.2)) < 0.4
				? Material.Neon
				: // dark panelling, a paler rail every fourth row
					dark || Math.round(y / FINE) % 4
					? Material.Trim
					: Material.Concrete,
			FINE
		);
	for (let y = FINE / 2; y < ceiling; y += FINE) {
		for (let z = front + FINE / 2; z < back; z += FINE) {
			wall(left - FINE / 2, z, y, false);
			wall(right + FINE / 2, z, y, false);
		}
		for (let x = left + FINE / 2; x < right; x += FINE) {
			wall(x, back + FINE / 2, y, false);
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
	for (let x = left + COARSE / 2; x < right; x += COARSE)
		for (let z = front + COARSE / 2; z < back; z += COARSE) {
			const strip = Math.round(z / COARSE) % 6 === 0 && Math.abs(x) < right - 4;
			put(x, ceiling + COARSE / 2, z, strip ? Material.Cool : Material.Trim, COARSE);
		}
};

/** A cabinet: a tall dark box, art down its sides, a screen, a lit marquee, a control panel. */
export const cabinet = (
	blocks: Blocks,
	at: [number, number],
	facing: 'front' | 'left' | 'right',
	hue: number,
	dead = false
) => {
	const put = putter(blocks, hue, 8);
	const [cx, cz] = at;
	// in its own terms: `a` across its face, `d` back from it
	const place = (a: number, y: number, d: number, m: MaterialId, size = FINE) => {
		if (facing === 'front') put(cx + a, y, cz + d, m, size);
		else if (facing === 'left') put(cx + d, y, cz - a, m, size);
		else put(cx - d, y, cz + a, m, size);
	};
	for (let a = -1.5 + FINE / 2; a < 1.5; a += FINE)
		for (let y = FINE / 2; y < 8; y += FINE)
			for (let d = FINE / 2; d < 3; d += FINE) {
				const side = Math.abs(a) > 1.1;
				const face = d < FINE;
				const screen = face && y > 3.8 && y < 6.2 && Math.abs(a) < 1.1;
				const marquee = face && y > 6.8;
				const panel = y > 3 && y < 3.8 && d < 2;
				if (screen) place(a, y, d + FINE, dead ? Material.Glass : Material.Screen);
				else if (marquee) place(a, y, d, dead ? Material.Trim : Material.Neon);
				else if (panel && face) place(a, y, d - FINE, Material.Stone);
				else if (side && y > 1 && y < 7) place(a, y, d, Material.Awning);
				else if (face || side || y > 7.5) place(a, y, d, Material.Trim);
			}
	// buttons on the panel
	if (!dead) for (const a of [-0.6, 0, 0.6]) place(a, 3.9, -0.4, Material.Neon, FINE / 2);
};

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
	// the claw, hanging still
	for (let y = 6; y < 9; y += FINE / 2) put(19.5, y, 28, Material.Metal, FINE / 2);
	for (const [dx, dz] of [
		[-0.6, 0],
		[0.6, 0],
		[0, -0.6],
		[0, 0.6]
	])
		put(19.5 + dx, 5.7, 28 + dz, Material.Metal, FINE / 2);
};

/** The photo booth, its curtain, and the jukebox beside it. */
export const booth = (blocks: Blocks) => {
	const put = putter(blocks, 0.58, 10);
	box(put, [7, 13], [0, 10], [50, 55.5], Material.Concrete, FINE, true);
	box(put, [7.5, 12.5], [9, 10], [49.25, 50], Material.Neon);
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
	// the bell
	put(13, 4.1, 4.5, Material.Metal, FINE / 2);
	put(13, 4.4, 4.5, Material.Metal, FINE / 2);
};

/** The high score wall on the left, lit from behind. */
export const scores = (blocks: Blocks) => {
	const put = putter(blocks, 0.44, 13);
	for (let z = 20; z < 34; z += FINE)
		for (let y = 2; y < 12; y += FINE) {
			const edge = z < 20.8 || z > 33.2 || y < 2.8 || y > 11.2;
			const row = Math.round(y / FINE) % 2 === 0;
			put(
				ROOM.left + FINE / 2,
				y,
				z,
				edge ? Material.Neon : row ? Material.Cool : Material.Glass
			);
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

/**
 * The people in the arcade: the attendant behind the prize counter, one playing in the row and
 * one at a machine along the wall, one waiting for the photo booth, one reading the scores. The
 * city's jointed people, each held in a pose.
 */
export const PEOPLE: readonly Person[] = [
	{ at: [17.25, 0, 2.25], faces: [0, 1], pose: 'work', look: dressed(0.173, { head: 'cap' }) },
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
	for (const c of CABINETS) cabinet(blocks, [c.x, ROW_Z], 'front', c.hue, 'dead' in c);
	// more along the right wall and the back, for the look of a busy room
	for (let z = 36; z < 50; z += 4) cabinet(blocks, [ROOM.right - 3, z], 'left', 0.15 + z / 97);
	for (let x = -4; x < 4; x += 3.75) cabinet(blocks, [x, ROOM.back - 3], 'front', 0.3 + x / 37);
	for (let z = 36; z < 44; z += 4) cabinet(blocks, [ROOM.left + 3, z], 'right', 0.7 + z / 101);
	claw(blocks);
	booth(blocks);
	change(blocks);
	counter(blocks);
	scores(blocks);
	back(blocks);
	shell(blocks);
	return blocks.out;
};
