import { describe, expect, it } from 'vitest';
import { Kind } from '$lib/engine/voxels/lattice';
import { BUILDINGS as SECTION_BUILDINGS } from '$lib/features/topology';
import { BUILDINGS } from './plan';
import {
	CROWNED,
	crownCells,
	podCells,
	podCentre,
	PODS,
	POD_SLOTS,
	podWanted,
	seedOfPod,
	slotOfMachine,
	ZONE_CODE
} from './pods';

describe('the machine pods', () => {
	it('are one for every machine that is not a door, and no more than the shader can tell apart', () => {
		const doors = Object.values(SECTION_BUILDINGS).map((b) => b.machine);
		expect(PODS.map((p) => p.machine).sort()).toEqual(
			BUILDINGS.map((b) => b.machine)
				.filter((m) => !doors.includes(m))
				.sort()
		);
		expect(PODS).toHaveLength(BUILDINGS.length - 5);
		expect(PODS.length).toBeLessThanOrEqual(POD_SLOTS);
	});

	it('each have a shell and a lit heart, and a seed that is its own slot in the table of states', () => {
		const seen = new Set<number>();
		PODS.forEach((pod) => {
			const i = slotOfMachine(pod.machine);
			const cells = podCells(pod);
			expect(
				cells.some((c) => c.kind === Kind.Pod),
				pod.machine
			).toBe(true);
			expect(
				cells.some((c) => c.kind === Kind.PodCore),
				pod.machine
			).toBe(true);
			expect(cells.length, pod.machine).toBeLessThan(600);
			expect(new Set(cells.map((c) => c.seed)), pod.machine).toEqual(new Set([seedOfPod(i)]));
			expect(Math.floor(seedOfPod(i) * POD_SLOTS), pod.machine).toBe(i);
			expect(new Set(cells.map((c) => c.along)), pod.machine).toEqual(
				new Set([ZONE_CODE[pod.zone]])
			);
			seen.add(Math.floor(seedOfPod(i) * POD_SLOTS));
		});
		expect(seen.size).toBe(PODS.length);
	});

	it('crown only the machines that can lead, door or pod, each with the seed of its own state', () => {
		for (const b of BUILDINGS) {
			const crown = crownCells(b);
			if (!CROWNED.includes(b.service)) {
				expect(crown, b.machine).toEqual([]);
				continue;
			}
			expect(crown.length, b.machine).toBeGreaterThan(5);
			expect(new Set(crown.map((c) => c.kind)), b.machine).toEqual(new Set([Kind.Crown]));
			expect(new Set(crown.map((c) => c.seed)), b.machine).toEqual(
				new Set([seedOfPod(slotOfMachine(b.machine))])
			);
			// above its machine
			expect(Math.min(...crown.map((c) => c.at[1])), b.machine).toBeGreaterThan(b.at[1] + 6);
		}
		expect(BUILDINGS.filter((b) => crownCells(b).length).length).toBe(
			BUILDINGS.filter((b) => CROWNED.includes(b.service)).length
		);
	});

	it('hang where their machine’s bay was, on the face they grow from, and stay inside the ward’s zone rows', () => {
		for (const pod of PODS) {
			const [cx, cy, cz] = podCentre(pod);
			for (const c of podCells(pod)) {
				expect(Math.abs(c.at[1] - cy), pod.machine).toBeLessThanOrEqual(9);
				expect(Math.abs(c.at[2] - cz), pod.machine).toBeLessThanOrEqual(9);
				expect(c.at[0], pod.machine).toBeGreaterThan(cx - 9);
				expect(c.at[0], pod.machine).toBeLessThan(cx + 26);
			}
		}
	});

	it('do not run into one another', () => {
		const held = new Map<string, string>();
		const shared: string[] = [];
		for (const pod of PODS)
			for (const c of podCells(pod)) {
				const key = c.at.join();
				const other = held.get(key);
				if (other && other !== pod.machine) shared.push(`${pod.machine} and ${other}`);
				held.set(key, pod.machine);
			}
		expect(shared).toEqual([]);
	});
});

describe('the zone a pod shows', () => {
	it('is told apart by the shader from its code: a, b, c, west, in that order of brightness bands', () => {
		// mirrors `zoneColour` in pods.fragment.wgsl
		const decode = (code: number) =>
			code < 0.17 ? 'a' : code < 0.5 ? 'b' : code < 0.83 ? 'c' : 'w';
		for (const zone of ['a', 'b', 'c', 'w'] as const) expect(decode(ZONE_CODE[zone])).toBe(zone);
	});
});

describe('what a pod is told', () => {
	const fine = { up: true, slow: false, cordoned: false, unheard: false, lit: true };

	it('shines when its machine runs, and nearly goes out when it does not', () => {
		expect(podWanted(fine)).toEqual([1, 0, 0, 0]);
		expect(podWanted({ ...fine, up: false })[0]).toBeLessThan(0.1);
		expect(podWanted({ ...fine, lit: false })[0]).toBeLessThan(0.1);
	});

	it('shows a slow machine, a cordoned one and one the fleet has lost sight of, each its own way', () => {
		expect(podWanted({ ...fine, slow: true })).toEqual([1, 1, 0, 0]);
		expect(podWanted({ ...fine, cordoned: true })).toEqual([1, 0, 1, 0]);
		expect(podWanted({ ...fine, unheard: true })).toEqual([1, 0, 0, 1]);
		// a dead machine is not also slow or lost: it is dead
		expect(podWanted({ ...fine, up: false, slow: true, unheard: true })).toEqual([0.04, 0, 0, 0]);
	});
});
