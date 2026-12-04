/**
 * A person, as cubes of the town kit: small cubes (a person is sixteen of them tall), a coat,
 * trousers, a face and hair (each tinted by the person's seed in the `town` shader), in one of
 * a few poses for what they are doing. They idle in the shader: the whole figure sways a
 * little from its feet in its own time, never cube by cube (`town.vertex.wgsl`).
 *
 * Pure: a person in, their cubes added to the blocks.
 */
import type { Vec3Tuple } from '../shared/math';
import { Material, type Blocks, type MaterialId } from './town';

/** The side of a person's cubes, and how many of them tall a person stands. */
export const PERSON_CUBE = 0.375;
export const PERSON_HEIGHT = 16;

/** Which way they face, on the grid's own axes (x across, z along). */
export type Facing = 'x+' | 'x-' | 'z+' | 'z-';

/**
 * What they are doing: standing about, standing under an umbrella, sitting (on a stool `seat`
 * cubes high), working at a counter (arms out to it, a ladle), or playing a cabinet.
 */
export type Pose = 'stand' | 'umbrella' | 'sit' | 'work' | 'play';

export type Person = {
	/** Where their feet are, on the grid's own axes. */
	at: Vec3Tuple;
	faces: Facing;
	pose: Pose;
	/** Their own: tone, clothes, hair, and when they sway. */
	seed: number;
	/** For sitting: how many cubes high the seat is. */
	seat?: number;
};

/** The grid directions of ahead and across (to the right) for each way of facing. */
const AXES: Record<Facing, { ahead: [number, number]; across: [number, number] }> = {
	'z+': { ahead: [0, 1], across: [1, 0] },
	'z-': { ahead: [0, -1], across: [-1, 0] },
	'x+': { ahead: [1, 0], across: [0, -1] },
	'x-': { ahead: [-1, 0], across: [0, 1] }
};

/** Add a person's cubes: `a` across, `j` up from the feet, `d` ahead, in cubes. */
export const personBlocks = (blocks: Blocks, person: Person) => {
	const { at, faces, pose, seed } = person;
	const { ahead, across } = AXES[faces];
	const c = PERSON_CUBE;
	const put = (a: number, j: number, d: number, material: MaterialId) => {
		const [u, w] = [(a + 0.5) * c, (d + 0.5) * c];
		blocks.add(
			at[0] + across[0] * u + ahead[0] * w,
			at[1] + (j + 0.5) * c,
			at[2] + across[1] * u + ahead[1] * w,
			c,
			material,
			seed,
			j / PERSON_HEIGHT
		);
	};
	const box = (
		[a0, a1]: [number, number],
		[j0, j1]: [number, number],
		[d0, d1]: [number, number],
		material: MaterialId
	) => {
		for (let a = a0; a <= a1; a++)
			for (let j = j0; j <= j1; j++) for (let d = d0; d <= d1; d++) put(a, j, d, material);
	};

	// sitting lowers everything above the hips to the seat
	const sitting = pose === 'sit';
	const hips = sitting ? (person.seat ?? 8) : 7;
	if (sitting) {
		// shins down to the floor in front of the seat, thighs along it
		box([-2, 1], [0, hips - 2], [2, 2], Material.Trim);
		box([-2, 1], [0, 0], [3, 3], Material.Trim);
		box([-2, 1], [hips - 1, hips - 1], [-1, 2], Material.Trim);
	} else {
		// shoes, and trousers up to the coat
		box([-2, 1], [0, 0], [-1, 1], Material.Trim);
		box([-2, -1], [1, hips - 1], [-1, 0], Material.Trim);
		box([0, 1], [1, hips - 1], [-1, 0], Material.Trim);
	}
	// the coat
	box([-2, 1], [hips, hips + 5], [-1, 0], Material.Cloth);
	// the head: a face, hair on top and at the back
	const head = hips + 6;
	box([-1, 0], [head, head + 1], [0, 0], Material.Skin);
	box([-1, 0], [head, head + 2], [-1, -1], Material.Hair);
	box([-1, 0], [head + 2, head + 2], [0, 0], Material.Hair);

	const reaching = pose === 'work' || pose === 'play' || pose === 'sit';
	if (reaching) {
		// both arms out to what is in front of them, hands at the end
		for (const a of [-3, 2]) {
			box([a, a], [hips + 2, hips + 5], [0, 0], Material.Cloth);
			box([a, a], [hips + 2, hips + 2], [1, 2], Material.Cloth);
			put(a, hips + 2, 3, Material.Skin);
		}
		// at a stove, a ladle in the pot
		if (pose === 'work') box([2, 2], [hips, hips + 1], [4, 4], Material.Metal);
	} else {
		// the left arm hanging, a hand at its end
		box([-3, -3], [hips + 1, hips + 5], [0, 0], Material.Cloth);
		put(-3, hips, 0, Material.Skin);
		if (pose === 'umbrella') {
			// the right arm up to the handle, the shaft, and a clear canopy with a lit rim
			box([2, 2], [hips + 3, hips + 5], [0, 0], Material.Cloth);
			box([2, 2], [hips + 3, hips + 3], [1, 1], Material.Skin);
			box([2, 2], [hips + 3, head + 5], [2, 2], Material.Metal);
			for (let a = -4; a <= 7; a++)
				for (let d = -3; d <= 7; d++) {
					const r = Math.hypot(a - 2, d - 2);
					if (r <= 5.2) put(a, head + 5 - (r > 4.2 ? 1 : 0), d, Material.Brolly);
				}
		} else {
			box([2, 2], [hips + 1, hips + 5], [0, 0], Material.Cloth);
			put(2, hips, 0, Material.Skin);
		}
	}
};
