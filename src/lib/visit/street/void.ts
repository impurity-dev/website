/**
 * The black hole under the end of the street: what the shutter and the city beyond it fall into,
 * and what you are falling toward when the green portal catches you. A rim of voxel debris wheels
 * round it (cubes of the street's own skin); inside it is not voxels but light and the lack of it,
 * a disc drawn by the `void` shader.
 */
import { rng } from '$lib/engine/shared/rng';
import { Blocks, Material } from '$lib/engine/voxels/town';

/** Where it is on the street's grid (under the fall), how wide, and how long it takes to open. */
export const VOID = { s: -105, u: 0, y: -300, radius: 75, opens: 2.5 } as const;

/** Its debris: cubes in a thick ring round it, built where they wheel. */
export const voidRim = (blocks: Blocks) => {
	const random = rng(91);
	for (let i = 0; i < 700; i++) {
		const turn = random() * Math.PI * 2;
		const out = VOID.radius * (0.55 + random() * random() * 0.75);
		const high = (random() - 0.5) * (out - VOID.radius * 0.4) * 0.5;
		const size = random() < 0.2 ? 4.5 : random() < 0.5 ? 3 : 1.5;
		blocks.add(
			VOID.u + Math.cos(turn) * out,
			VOID.y + 4 + high,
			VOID.s + Math.sin(turn) * out,
			size,
			Material.Debris,
			random(),
			out / (VOID.radius * 1.3)
		);
	}
};

/** How far open it is, `t` seconds after the shutter gave way (0 to 1; none: not yet). */
export const voidOpen = (t: number | undefined) =>
	t === undefined ? 0 : Math.min(1, Math.max(0, t / VOID.opens));
