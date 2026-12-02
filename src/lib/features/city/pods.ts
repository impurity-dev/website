/**
 * The machines, as pods hung on the spires: each a small seed of cells with a lit heart and a
 * stalk back to the spire it grows from. What a machine is doing shows on its pod, by a state
 * the shader reads for it (`pods.fragment.wgsl`): the pod never changes shape, only light.
 * Running, it glows in its zone's colour; slow, uneasily and amber; cordoned, shuttered; out of
 * the fleet's sight, thin; dead, dark, with the last red along its edges. A section's building
 * is a door (`portals.ts`), not a pod.
 *
 * Pure: shapes in, cells out.
 */
import { CELL, Cells, Kind, type Cell } from '$lib/engine/voxels/lattice';
import { BUILDINGS as SECTION_BUILDINGS, type Zone } from '$lib/features/topology';
import { BUILDINGS, type Building } from './plan';

/** The machines that are pods: every one but the five that are doors. */
export const PODS: readonly Building[] = (() => {
	const doors = Object.values(SECTION_BUILDINGS).map((b) => b.machine);
	return BUILDINGS.filter((b) => !doors.includes(b.machine));
})();

/** The most machines the shader's table of states holds (the seed is read as `floor(seed * 64)`). */
export const POD_SLOTS = 64;

/** A machine's slot in the table of states the shader reads: its place among all the machines. */
export const slotOfMachine = (machine: string) => BUILDINGS.findIndex((b) => b.machine === machine);

/** Machines that can lead their group, and wear a crown when they do. */
export const CROWNED: readonly string[] = ['ledger', 'log', 'control'];

/** The shader tells the zones apart by this (`along`): a, b, c, and the west region. */
export const ZONE_CODE: Record<Zone, number> = { a: 0, b: 1 / 3, c: 2 / 3, w: 1 };

/** The seed that tells the shader which machine's state to read. */
export const seedOfPod = (index: number) => (index + 0.5) / POD_SLOTS;

/** Where a pod hangs: a little in front of the face it grows from. */
export const podCentre = (b: Building): [number, number, number] => [b.at[0] - 3, b.at[1], b.at[2]];

/** One machine's pod. */
export const podCells = (b: Building): Cell[] => {
	const index = slotOfMachine(b.machine);
	if (index < 0 || !PODS.includes(b)) return [];
	const [cx, cy, cz] = podCentre(b);
	const [seed, zone] = [seedOfPod(index), ZONE_CODE[b.zone]];
	const cells = new Cells();
	const [rx, ry, rz] = [5, 6.6, 5.4];
	const reach = Math.ceil(Math.max(rx, ry, rz) / CELL) + 1;
	for (let i = -reach; i <= reach; i++)
		for (let j = -reach; j <= reach; j++)
			for (let k = -reach; k <= reach; k++) {
				const [x, y, z] = [i * CELL, j * CELL, k * CELL];
				// a seed pod: a little narrower below than above
				const drop = y < 0 ? 1 + (-y / ry) * 0.35 : 1;
				const d = Math.hypot(x / rx, (y / ry) * drop, z / rz);
				if (d > 1.02) continue;
				if (d > 1 - CELL / 5.2) cells.add(cx + x, cy + y, cz + z, zone, seed, Kind.Pod);
				else if (d < 0.38) cells.add(cx + x, cy + y, cz + z, zone, seed, Kind.PodCore);
			}
	// the stalk that holds it to the spire
	for (let d = rx; d <= rx + 18; d += CELL * 0.8) cells.add(cx + d, cy, cz, zone, seed, Kind.Pod);
	return cells.out;
};

/**
 * A crown, over the machine that leads its group: a short spire of cells the shader draws only
 * while its machine leads. A door's machine wears it above the door.
 */
export const crownCells = (b: Building): Cell[] => {
	if (!CROWNED.includes(b.service)) return [];
	const index = slotOfMachine(b.machine);
	const door = !PODS.includes(b);
	const [cx, cy, cz] = podCentre(b);
	const top = cy + (door ? 30 : 10);
	const cells = new Cells();
	for (let k = 0; k < 4; k++) {
		const width = k < 2 ? 1 : 0;
		for (let i = -width; i <= width; i++)
			for (let j = -width; j <= width; j++)
				cells.add(
					cx + i * CELL,
					top + k * CELL,
					cz + j * CELL,
					ZONE_CODE[b.zone],
					seedOfPod(index),
					Kind.Crown
				);
	}
	return cells.out;
};

/** Every pod, and every crown. */
export const allPodCells = (): Cell[] => [
	...PODS.flatMap(podCells),
	...BUILDINGS.flatMap(crownCells)
];

/** What a machine's pod is told, from what the city knows of it: power, slow, cordoned, out of sight. */
export const podWanted = (m: {
	up: boolean;
	slow: boolean;
	cordoned: boolean;
	/** Up, but no longer heard from by the control plane. */
	unheard: boolean;
	/** Lit by now (the arrival lights the city ward by ward). */
	lit: boolean;
}): [number, number, number, number] => [
	m.up && m.lit ? 1 : 0.04,
	m.up && m.slow ? 1 : 0,
	m.cordoned ? 1 : 0,
	m.up && m.unheard ? 1 : 0
];
