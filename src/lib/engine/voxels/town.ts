/**
 * The voxel city's cubes: unlike the lattice's one size and one light, each cube here has its
 * own size (fine where it is seen up close, coarse where only its bulk matters) and a
 * material, so a building reads as concrete, glass, metal and trim. The materials are chosen
 * surfaces, never random noise; the `town` shader gives each its colour and light.
 *
 * Pure: cubes in, thin-instance matrices out.
 */
import type { Vec3Tuple } from '$lib/engine/shared/math';

/** What a cube is made of. Mirrored in `town.fragment.wgsl` (a test checks the numbers). */
export const Material = {
	Concrete: 0,
	/** Paler concrete: bands, lintels, the edges of slabs. */
	Stone: 1,
	/** A window with nobody home. */
	Glass: 2,
	/** A window lit warm, and one lit cool. */
	Warm: 3,
	Cool: 4,
	Metal: 5,
	/** Frames, sills, rails: the dark lines that make a facade read. */
	Trim: 6,
	/** An awning or a shutter, in its building's colour. */
	Awning: 7,
	/** A paper lantern: warm, and out once the change has passed it. */
	Lantern: 8,
	/** A lit strip of neon in the calm colour. */
	Neon: 9,
	/** Tar and gravel on a roof. */
	Roof: 10,
	/** A tentacle: drawn only once the world has turned, grown root first. */
	Tendril: 11,
	/** A vending machine's lit face. */
	Screen: 12,
	/** The road: dark, wet, the signs' light smeared across it. */
	Asphalt: 13,
	/** Paint on the road: a lane line, a crossing, a hazard stripe. */
	Paint: 14,
	/** The elevated train's body, and its lit windows: moved along the rail by the shader. */
	Train: 15,
	TrainLit: 16,
	/** People: skin (a tone by the person's seed), clothes, hair, and a neon-rimmed umbrella. */
	Skin: 17,
	Cloth: 18,
	Hair: 19,
	Brolly: 20,
	/** The arcade's doors: drawn only once they have shut (`marks.x`), sliding in from the sides. */
	Doors: 21,
	/** A dome camera's lens, looking one way until it turns to you (`marks.y`), then the other. */
	LensAway: 22,
	LensToward: 23,
	/** Our ground, green and steady (laid by nothing yet: the green portal of the fall, T7e, will). */
	Ours: 24,
	/** The green portal's ring of voxels, coming together under you in the fall (`rift`); its inside is the `rift` shader. */
	Portal: 25,
	Veil: 26,
	/** The city's tentacle that lashes at you when it catches you (`strike.x`, carried by `lashAt`). */
	Lash: 27,
	/** The train's doors (slid open by `strike.y`), its seats, and its straps and poles: all carried with it. */
	TrainDoor: 28,
	TrainSeat: 29,
	TrainTrim: 30,
	/** What the city throws at you in the fall: a slab of it, flung end over end (`hurl`). */
	Hurl: 31
} as const;
export type MaterialId = (typeof Material)[keyof typeof Material];

export type Block = {
	/** Centre of the cube. */
	at: Vec3Tuple;
	/** Its side. */
	size: number;
	material: MaterialId;
	/** 0 at the root of its structure, 1 at the top: for the light that swells up it. */
	along: number;
	/** The same for every cube of one building, so it keeps its own tone and time. */
	seed: number;
};

/** A cube is drawn a little smaller than its slot, so the grid shows. */
export const BLOCK_FILL = 0.94;

/** Collects cubes, one to a slot of their own size's grid (the first to claim one keeps it). */
export class Blocks {
	private readonly seen = new Set<string>();
	readonly out: Block[] = [];
	/** While set, where nothing may be laid (a tunnel's bore through the buildings, say). */
	keepOut: ((x: number, y: number, z: number) => boolean) | undefined;

	/** `origin` is a corner of the grid: a street's floor, say, so its rows stand on it. */
	constructor(private readonly origin: Vec3Tuple = [0, 0, 0]) {}

	/** A cube of side `size` filling the slot of that size's grid that `x, y, z` falls in. */
	add(
		x: number,
		y: number,
		z: number,
		size: number,
		material: MaterialId,
		seed: number,
		along = 0.5
	) {
		// a cube fills a slot of its own size's grid, so its centre is half a step in: a fine
		// cube's faces then fall on a coarse one's, and cubes laid at half steps land exactly
		if (this.keepOut?.(x, y, z)) return;
		const snap = (v: number, o: number) => (Math.floor((v - o) / size + 1e-6) + 0.5) * size + o;
		const [ox, oy, oz] = this.origin;
		const [sx, sy, sz] = [snap(x, ox), snap(y, oy), snap(z, oz)];
		const key = `${size}:${sx},${sy},${sz}`;
		if (this.seen.has(key)) return;
		this.seen.add(key);
		this.out.push({
			at: [sx, sy, sz],
			size,
			material,
			along: Math.min(1, Math.max(0, along)),
			seed
		});
	}
}

/**
 * Where a set of cubes stands: cubes are laid on their own grid (a street's, say) and the frame
 * carries them into the world, turned with it. `x` and `z` are the world directions of the
 * grid's own x and z, at right angles, and must keep the world's handedness (`x × y = z` in
 * the left-handed sense: a test checks the street's).
 */
export type Frame = {
	at: (local: Vec3Tuple) => Vec3Tuple;
	x: Vec3Tuple;
	z: Vec3Tuple;
};

/** The world's own axes. */
export const WORLD_FRAME: Frame = { at: (p) => p, x: [1, 0, 0], z: [0, 0, 1] };

/**
 * Thin-instance matrices: the columns are the frame's axes times the cube's size, and `w` of
 * the first three carries its data (along, seed, material).
 */
export const packBlocks = (blocks: readonly Block[], frame: Frame = WORLD_FRAME) => {
	const matrices = new Float32Array(blocks.length * 16);
	blocks.forEach((b, i) => {
		const o = i * 16;
		const size = b.size * BLOCK_FILL;
		const at = frame.at(b.at);
		matrices.set([frame.x[0] * size, frame.x[1] * size, frame.x[2] * size, b.along], o);
		matrices.set([0, size, 0, b.seed], o + 4);
		matrices.set([frame.z[0] * size, frame.z[1] * size, frame.z[2] * size, b.material], o + 8);
		matrices.set([at[0], at[1], at[2], 1], o + 12);
	});
	return { matrices, count: blocks.length };
};
