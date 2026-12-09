/**
 * Pieces of a computer hidden in the town on the way in (the owner, 2026-12-07: not obvious,
 * for a keen eye): a clock tree, a register file whose first register is always zero, a
 * five-stage pipeline, a systolic array, three caches each bigger and further than the last, a
 * disk with its arm, logic gates, and lamps along the quay that spell in ASCII. Nothing names
 * them. Pure.
 */
import { Blocks, Material, type MaterialId } from '$lib/engine/voxels/town';
import { box, COARSE, FINE, FLOOR, putter, RAIL, type Put } from './layout';

/** A piece of ground kept for one: along the line, and how far out from it toward the city. */
export type Keep = { u: [number, number]; d: [number, number] };

/** Between the streets that cross the town, which come every 72. */
const along = (block: number, long: number): [number, number] => [
	block * 72 + 9,
	block * 72 + 9 + long
];

export const LANDMARKS = {
	gates: { u: along(7, 60), d: [13, 28] },
	disk: { u: along(9, 36), d: [62, 96] },
	l1: { u: along(11, 9), d: [14, 23] },
	l2: { u: along(11, 18), d: [38, 53] },
	l3: { u: along(11, 36), d: [62, 98] },
	systolic: { u: along(13, 33), d: [62, 95] },
	pipeline: { u: along(15, 57), d: [14, 27] },
	registers: { u: along(18, 48), d: [38, 52] },
	clocktree: { u: along(21, 48), d: [62, 100] }
} satisfies Record<string, Keep>;

/** Whether a plot from `u0` to `u1`, `near` to `far` out, would stand on one of them. */
export const taken = (u0: number, u1: number, near: number, far: number) =>
	Object.values(LANDMARKS).some(
		({ u, d }: Keep) => u0 < u[1] && u1 > u[0] && near < d[1] && far > d[0]
	);

/** The register file: two banks, eight bits to a register, register zero first. */
export const REGISTERS = { count: 32, bits: 8, apart: 3 } as const;

/** What the register numbered `n` holds. */
export const held = (n: number) => (n === 0 ? 0 : (n * 73 + 43) % 256);

/** What the quay's lamps say, eight bits a letter, and how far apart the bits stand. */
export const MESSAGE = 'HELLO, WORLD';
export const BIT = { apart: 4, gap: 6 } as const;

/** Every lamp of the message from the first: how far on from its start, and whether it is lit. */
export const messageBits = () =>
	[...MESSAGE].flatMap((letter, i) =>
		Array.from({ length: 8 }, (_, bit) => ({
			at: i * (8 * BIT.apart + BIT.gap) + bit * BIT.apart,
			on: ((letter.charCodeAt(0) >> (7 - bit)) & 1) === 1
		}))
	);

/** A slab from `u0` to `u1` along, `d0` to `d1` out, and from `y0` to `y1` up. */
const slab = (
	put: Put,
	[u0, u1]: [number, number],
	[d0, d1]: [number, number],
	[y0, y1]: [number, number],
	material: MaterialId,
	size: number = COARSE
) => box(put, [u0, u1], [FLOOR + y0, FLOOR + y1], [RAIL.s - d1, RAIL.s - d0], material, size);

/** The clock's tree: an H, and an H at each of its four ends, and again; a latch at each tip. */
const clocktree = (put: Put) => {
	const { u, d } = LANDMARKS.clocktree;
	const arm = (cu: number, cd: number, half: number, deep: number) => {
		slab(put, [cu - half, cu + half], [cd, cd + COARSE], [0, 3], Material.Gold);
		for (const x of [cu - half, cu + half]) {
			slab(put, [x, x + COARSE], [cd - half, cd + half + COARSE], [0, 3], Material.Gold);
			for (const y of [cd - half, cd + half])
				if (deep > 1) arm(x, y, half / 2, deep - 1);
				else slab(put, [x, x + COARSE], [y, y + COARSE], [3, 4.5], Material.Cool);
		}
	};
	arm((u[0] + u[1]) / 2, (d[0] + d[1]) / 2, 12, 3);
};

const registers = (blocks: Blocks) => {
	const { u, d } = LANDMARKS.registers;
	const put = putter(blocks, 0.19, FLOOR + 14);
	const half = REGISTERS.count / 2;
	for (let n = 0; n < REGISTERS.count; n++) {
		const x = u[0] + (n % half) * REGISTERS.apart;
		const out = d[0] + (n < half ? 0 : 9);
		for (let bit = 0; bit < REGISTERS.bits; bit++) {
			const on = (held(n) >> bit) & 1;
			slab(
				put,
				[x, x + COARSE],
				[out, out + COARSE],
				[bit * COARSE, (bit + 1) * COARSE],
				on ? Material.Warm : Material.Chip
			);
		}
	}
};

/** Five halls alike, one after another, a pipe through them; each lights in its turn. */
const pipeline = (blocks: Blocks) => {
	const { u, d } = LANDMARKS.pipeline;
	for (let stage = 0; stage < 5; stage++) {
		const x = u[0] + stage * 12;
		const put = putter(blocks, stage / 5, FLOOR + 9);
		slab(put, [x, x + 9], [d[0], d[1]], [0, 6], Material.Chip);
		slab(put, [x + 1.5, x + 7.5], [d[0] + 1.5, d[1] - 1.5], [6, 7.5], Material.Clock);
		if (stage < 4) slab(put, [x + 9, x + 12], [d[0] + 6, d[0] + 7.5], [1.5, 3], Material.Gold);
	}
};

/** Six by six cells all alike, the beat crossing them corner to corner. */
const systolic = (blocks: Blocks) => {
	const { u, d } = LANDMARKS.systolic;
	for (let i = 0; i < 6; i++)
		for (let j = 0; j < 6; j++) {
			const put = putter(blocks, (i + j) / 11, FLOOR + 6);
			const x = u[0] + i * 6;
			const out = d[0] + j * 6;
			slab(put, [x, x + 3], [out, out + 3], [0, 3], Material.Metal);
			slab(put, [x, x + 3], [out, out + 3], [3, 4.5], Material.Clock);
			if (i < 5) slab(put, [x + 3, x + 6], [out + 1.5, out + 3], [0, 1.5], Material.Gold);
			if (j < 5) slab(put, [x + 1.5, x + 3], [out + 3, out + 6], [0, 1.5], Material.Gold);
		}
};

/** Three caches: a small bright one by the line, a bigger further out, a great dim one behind. */
const caches = (put: Put) => {
	for (const [{ u, d }, high, lit] of [
		[LANDMARKS.l1, 12, Material.Warm],
		[LANDMARKS.l2, 9, Material.Cool],
		[LANDMARKS.l3, 6, Material.Metal]
	] as const) {
		slab(put, u, d, [0, high - COARSE], Material.Chip);
		// its lines, ruled across the top
		for (let out = d[0]; out < d[1]; out += COARSE * 2)
			slab(put, u, [out, out + COARSE], [high - COARSE, high], lit);
	}
};

/** A platter on its spindle, and the arm reaching in over it. */
const disk = (put: Put) => {
	const { u, d } = LANDMARKS.disk;
	const [cu, cd] = [(u[0] + u[1]) / 2, (d[0] + d[1]) / 2];
	for (let x = -15; x <= 15; x += COARSE)
		for (let y = -15; y <= 15; y += COARSE) {
			const r = Math.hypot(x, y);
			if (r > 15) continue;
			const groove = Math.floor(r / 3) % 2 === 0 ? Material.Metal : Material.Trim;
			slab(put, [cu + x, cu + x + COARSE], [cd + y, cd + y + COARSE], [0, 3], groove);
		}
	slab(put, [cu - 1.5, cu + 1.5], [cd - 1.5, cd + 1.5], [3, 7.5], Material.Stone);
	for (let t = 0; t <= 14; t += COARSE)
		slab(
			put,
			[cu + 16 - t, cu + 16 - t + COARSE],
			[cd - 15 + t * 0.7, cd - 13.5 + t * 0.7],
			[4.5, 6],
			Material.Gold
		);
};

/** Roofs the shapes of gates, read from above: AND, OR and NOT, with their wires. */
const gates = (put: Put) => {
	const { u, d } = LANDMARKS.gates;
	const mid = (d[0] + d[1]) / 2;
	const gate = (x0: number, inside: (x: number, y: number) => boolean) => {
		for (let x = 0; x <= 15; x += FINE * 2)
			for (let y = -6; y <= 6; y += FINE * 2)
				if (inside(x, y))
					slab(
						put,
						[x0 + x, x0 + x + COARSE],
						[mid + y, mid + y + COARSE],
						[0, 4.5],
						Material.Stone
					);
		// two wires in and one out (a gate NOT has one in)
		slab(put, [x0 - 4.5, x0], [mid - 3, mid - 1.5], [0, 1.5], Material.Neon);
		slab(put, [x0 - 4.5, x0], [mid + 3, mid + 4.5], [0, 1.5], Material.Neon);
		slab(put, [x0 + 15, x0 + 19.5], [mid, mid + 1.5], [0, 1.5], Material.Neon);
	};
	// AND: square back, round front
	gate(u[0] + 4.5, (x, y) => (x < 9 ? true : Math.hypot(x - 9, y) <= 6));
	// OR: hollow back, pointed front
	gate(u[0] + 25.5, (x, y) => x >= 3 - (y * y) / 12 && x <= 15 - (y * y) / 4);
	// NOT: a triangle with its bubble
	gate(u[0] + 46.5, (x, y) =>
		x <= 10.5 ? Math.abs(y) <= 6 * (1 - x / 12) : Math.hypot(x - 13, y) <= 2.2
	);
};

/** Lamps along the water's edge, `coast` out: lit and dark, over and over, saying one thing. */
export const quayLamps = (put: Put, coast: number, from: number, to: number) => {
	const bits = messageBits();
	const long = bits.at(-1)!.at + 24;
	for (let start = from; start < to; start += long)
		for (const { at, on } of bits) {
			const u = start + at;
			if (u >= to) return;
			put(u, FLOOR + 4.5, RAIL.s - coast, on ? Material.Warm : Material.Trim, COARSE * 2);
		}
};

export const landmarks = (blocks: Blocks) => {
	const put = putter(blocks, 0.53, FLOOR + 12);
	clocktree(put);
	registers(blocks);
	pipeline(blocks);
	systolic(blocks);
	caches(put);
	disk(put);
	gates(put);
};
