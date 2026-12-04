/**
 * The people in the street: a cook at the noodle stall and two customers on its stools,
 * someone at the vending machines, passers-by under clear umbrellas, two waiting out of the
 * rain. Each idles where they are (the shader sways them, `engine/voxels/person.ts`), and none
 * stands in the way you walk. Pure.
 */
import { personBlocks, type Person } from '$lib/engine/voxels/person';
import type { Blocks } from '$lib/engine/voxels/town';
import { HALF, PAVED, ROAD, STALL, VENDING } from './layout';

/** Where they are, on the street's grid (`u` across, `s` along; every place on the people's cubes). */
export const PEOPLE: readonly Person[] = [
	// behind the stall's counter, ladle in hand, facing the street
	{ at: [HALF - 3, PAVED, STALL.s + 3.125], faces: 'x-', pose: 'work', seed: 0.311 },
	// on two of its stools, at the counter
	{ at: [4.125, ROAD, 71.25], faces: 'x+', pose: 'sit', seat: 10, seed: 0.527 },
	{ at: [4.125, ROAD, 76.125], faces: 'x+', pose: 'sit', seat: 10, seed: 0.743 },
	// choosing at the first vending machine
	{ at: [-(HALF - 3), PAVED, VENDING[0].s + 1.125], faces: 'x-', pose: 'stand', seed: 0.169 },
	// passers-by on the pavements, under clear umbrellas
	{ at: [-9.75, PAVED, 40.5], faces: 'z+', pose: 'umbrella', seed: 0.281 },
	{ at: [9.75, PAVED, 92.25], faces: 'z-', pose: 'umbrella', seed: 0.617 },
	{ at: [-9.75, PAVED, 114], faces: 'z+', pose: 'umbrella', seed: 0.853 },
	// waiting out of the rain: by the shut end, and under the arcade's canopy
	{ at: [9.75, PAVED, 14.25], faces: 'x-', pose: 'stand', seed: 0.437 },
	{ at: [5.25, ROAD, 146.25], faces: 'x-', pose: 'stand', seed: 0.959 }
];

export const people = (blocks: Blocks) => PEOPLE.forEach((p) => personBlocks(blocks, p));
