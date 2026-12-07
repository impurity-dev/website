import { describe, expect, it } from 'vitest';
import { Material } from '$lib/engine/voxels/town';
import { EDGE, EDGE_BUILDINGS, EDGE_FRAME, edgeBlocks, onEdge } from './edge-town';
import { blocked, landmark, plazaOf } from './nav';
import { EDGE_STAND } from './edge-town';
import {
	onService,
	SERVICE,
	SERVICE_BUILDINGS,
	SERVICE_FRAME,
	SERVICE_STAND,
	serviceBlocks
} from './service-town';
import { BUILDINGS, HEIGHTS } from './plan';
import {
	MARKET,
	MARKET_BUILDINGS,
	MARKET_FRAME,
	MARKET_STAND,
	marketBlocks,
	onMarket
} from './market-town';
import { wardCells } from './spires';
import { isTown, TOWNS, townCubes, townPoints } from './towns';

/** Points along a line, a unit or so apart. */
const along = (a: readonly number[], b: readonly number[]) => {
	const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])));
	return Array.from({ length: n + 1 }, (_, k) =>
		[0, 1, 2].map((i) => a[i] + ((b[i] - a[i]) * k) / n)
	);
};

describe('every ward in the street’s voxel look', () => {
	it('is drawn by turning its own grid into the world, never mirroring it, and packed with its data', () => {
		for (const town of TOWNS) {
			const { x, z } = town.frame;
			// x × up = z, as for the world's own axes: a turn keeps it so
			const cross = [-x[2], 0, x[0]];
			expect(
				cross.map((v) => v + 0),
				town.ward
			).toEqual(z.map((v) => v + 0));
			const { count, matrices } = townCubes(town);
			expect(count, town.ward).toBe(townPoints(town).length);
			expect(matrices.length).toBe(count * 16);
			// one mesh each, on a budget
			expect(count, town.ward).toBeLessThan(150_000);
		}
	});

	it('has given up its spires but keeps the tendrils to its neighbours; its stand is clear', () => {
		expect(isTown('edge')).toBe(true);
		expect(isTown('service-row')).toBe(true);
		expect(isTown('cache-market')).toBe(true);
		expect(isTown('ledger-quarter')).toBe(false);
		// the harbour had none to keep; the Edge's ways to its neighbours stay lattice
		expect(wardCells('edge').length).toBeGreaterThan(0);
		expect(wardCells('edge').every((c) => c.kind === 2 /* Kind.Tendril */)).toBe(true);
		for (const town of TOWNS) {
			const at = plazaOf(town.ward);
			const points = townPoints(town);
			const crowded = points.some(
				(p) =>
					Math.hypot(p[0] - at[0], p[2] - at[2]) < 4.5 && p[1] > at[1] + 0.8 && p[1] < at[1] + 8
			);
			expect(crowded, town.ward).toBe(false);
			// and it is not shut in a building: open to the sky over the head
			const roofed = points.some(
				(p) => Math.hypot(p[0] - at[0], p[2] - at[2]) < 2 && p[1] > at[1] + 8
			);
			expect(roofed, town.ward).toBe(false);
			// and what it looks at from there is not hidden by any of it
			const look = landmark(`plaza:${town.ward}`).look;
			const sight = along([at[0], at[1] + 6.4, at[2]], look).slice(4, 60);
			for (const p of sight)
				expect(
					points.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 1.5),
					town.ward
				).toBe(false);
		}
	});
});

describe('the Edge', () => {
	const blocks = edgeBlocks();
	const bays = BUILDINGS.filter((b) => b.ward === 'edge');

	it('hangs its machines’ bays on a tower’s front, on brackets, none of them hidden', () => {
		expect(bays.length).toBe(6);
		for (const bay of bays) {
			const [u, s] = onEdge(bay.at[0], bay.at[2]);
			const half = bay.size / 2;
			// nothing of the town in the bay's own box, but the brackets' last cube at its back
			const inside = blocks.filter(
				(b) =>
					b.at[0] > u - half &&
					b.at[0] < u + half - 1 &&
					Math.abs(b.at[2] - s) < half &&
					Math.abs(b.at[1] - bay.at[1]) < half
			);
			expect(inside).toEqual([]);
			// and steel from its back to the tower's front
			const arms = blocks.filter(
				(b) =>
					b.material === Material.Metal &&
					b.at[0] > u + half - 1 &&
					b.at[0] < EDGE.front &&
					Math.abs(b.at[2] - s) < half &&
					Math.abs(b.at[1] - bay.at[1]) < half
			);
			expect(arms.length).toBeGreaterThan(8);
		}
	});

	it('is stood before, out on its deck, with the bays in front of you, not over your head', () => {
		expect(plazaOf('edge')).toEqual(EDGE_STAND);
		const west = Math.min(...bays.map((b) => b.at[0] - b.size / 2));
		expect(EDGE_STAND[0]).toBeLessThan(west);
		for (const bay of bays) expect(Math.abs(bay.at[2] - EDGE_STAND[2])).toBeGreaterThan(bay.size);
	});

	it('is as solid to the walking map as a spire was: its tower stands in the way, its deck is walked on', () => {
		const wall = EDGE_FRAME.at([EDGE.front + 0.4, 30, 5]);
		expect(blocked(wall, 1)).toBe(true);
		// the deck under the stand is ground, not something in the way
		expect(blocked([EDGE_STAND[0], EDGE_STAND[1] + 1.5, EDGE_STAND[2]], 1)).toBe(false);
	});

	it('lets the Registry’s door be seen whole from where you wait for it', () => {
		const door = landmark('door:about');
		const points = townPoints(TOWNS.find((t) => t.ward === 'edge')!);
		for (const p of along([door.at[0], door.at[1] + 6.4, door.at[2]], door.look).slice(0, -12))
			expect(points.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 1.5)).toBe(
				false
			);
	});

	it('is a tower among lower offices, lived in, and well under the city’s own tower', () => {
		const [tower, ...row] = EDGE_BUILDINGS;
		expect(row.length).toBeGreaterThan(2);
		for (const b of row) expect(b.storeys).toBeLessThan(tower.storeys);
		row.forEach((b, i) => i && expect(b.storeys).not.toBe(row[i - 1].storeys));
		const top = Math.max(...blocks.map((b) => b.at[1]));
		expect(top).toBeGreaterThan(HEIGHTS.edge * 0.8);
		expect(top).toBeLessThan(HEIGHTS.tower * 0.5);
		for (const m of [Material.Warm, Material.Cool, Material.Neon, Material.Lantern, Material.Roof])
			expect(blocks.some((b) => b.material === m)).toBe(true);
	});
});

describe('Service Row', () => {
	const blocks = serviceBlocks();
	const bays = BUILDINGS.filter((b) => b.ward === 'service-row');
	const town = () => TOWNS.find((t) => t.ward === 'service-row')!;

	it('hangs its machines’ bays on a stack’s front, on brackets, none of them hidden', () => {
		expect(bays.length).toBe(6);
		for (const bay of bays) {
			const [u, s] = onService(bay.at[0], bay.at[2]);
			const half = bay.size / 2;
			const inside = blocks.filter(
				(b) =>
					b.at[0] > u - half &&
					b.at[0] < u + half - 1 &&
					Math.abs(b.at[2] - s) < half &&
					Math.abs(b.at[1] - bay.at[1]) < half
			);
			expect(inside).toEqual([]);
			const arms = blocks.filter(
				(b) =>
					b.material === Material.Metal &&
					b.at[0] > u + half - 1 &&
					b.at[0] < SERVICE.front &&
					Math.abs(b.at[2] - s) < half &&
					Math.abs(b.at[1] - bay.at[1]) < half
			);
			expect(arms.length).toBeGreaterThan(8);
		}
	});

	it('is stood before, out on its deck, with the bays in front of you', () => {
		expect(plazaOf('service-row')).toEqual(SERVICE_STAND);
		const west = Math.min(...bays.map((b) => b.at[0] - b.size / 2));
		expect(SERVICE_STAND[0]).toBeLessThan(west);
		for (const bay of bays)
			expect(Math.abs(bay.at[2] - SERVICE_STAND[2])).toBeGreaterThan(bay.size);
	});

	it('is as solid to the walking map as a spire was: its stack stands in the way, its deck is walked on', () => {
		expect(blocked(SERVICE_FRAME.at([SERVICE.front + 0.4, 30, 5]), 1)).toBe(true);
		expect(blocked([SERVICE_STAND[0], SERVICE_STAND[1] + 1.5, SERVICE_STAND[2]], 1)).toBe(false);
	});

	it('lets the Platform Works’ door be seen whole from where you wait for it', () => {
		const door = landmark('door:skills');
		const points = townPoints(town());
		for (const p of along([door.at[0], door.at[1] + 6.4, door.at[2]], door.look).slice(0, -12))
			expect(points.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 1.5)).toBe(
				false
			);
	});

	it('is a stack among lower buildings, joined by a gantry, lived in, well under the city’s tower', () => {
		const [stack, slab, ...row] = SERVICE_BUILDINGS;
		expect(row.length).toBeGreaterThan(2);
		expect(slab.storeys).toBeLessThan(stack.storeys);
		for (const b of row) expect(b.storeys).toBeLessThan(slab.storeys);
		row.forEach((b, i) => i && expect(b.storeys).not.toBe(row[i - 1].storeys));
		const top = Math.max(...blocks.map((b) => b.at[1]));
		expect(top).toBeGreaterThan(HEIGHTS['service-row'] * 0.8);
		expect(top).toBeLessThan(HEIGHTS.tower * 0.5);
		// the gantry: metal across the gap between slab and stack
		const gap = blocks.filter(
			(b) =>
				b.material === Material.Metal &&
				b.at[2] > SERVICE.slab.s1 &&
				b.at[2] < SERVICE.stack.s0 &&
				b.at[0] > SERVICE.front + 12
		);
		expect(gap.length).toBeGreaterThan(20);
		for (const m of [Material.Warm, Material.Cool, Material.Neon, Material.Lantern, Material.Roof])
			expect(blocks.some((b) => b.material === m)).toBe(true);
	});
});

describe('Cache Market', () => {
	const blocks = marketBlocks();
	const bays = BUILDINGS.filter((b) => b.ward === 'cache-market');

	it('hangs its cache’s bays on a hall’s front, on brackets, none of them hidden', () => {
		expect(bays.length).toBeGreaterThan(0);
		for (const bay of bays) {
			const [u, s] = onMarket(bay.at[0], bay.at[2]);
			const half = bay.size / 2;
			const inside = blocks.filter(
				(b) =>
					b.at[0] > u - half &&
					b.at[0] < u + half - 1 &&
					Math.abs(b.at[2] - s) < half &&
					Math.abs(b.at[1] - bay.at[1]) < half
			);
			expect(inside).toEqual([]);
			const arms = blocks.filter(
				(b) =>
					b.material === Material.Metal &&
					b.at[0] > u + half - 1 &&
					b.at[0] < MARKET.front &&
					Math.abs(b.at[2] - s) < half &&
					Math.abs(b.at[1] - bay.at[1]) < half
			);
			expect(arms.length).toBeGreaterThan(8);
		}
	});

	it('is stood before, out on its deck, with the bays in front of you', () => {
		expect(plazaOf('cache-market')).toEqual(MARKET_STAND);
		const west = Math.min(...bays.map((b) => b.at[0] - b.size / 2));
		expect(MARKET_STAND[0]).toBeLessThan(west);
		for (const bay of bays) expect(Math.abs(bay.at[2] - MARKET_STAND[2])).toBeGreaterThan(bay.size);
	});

	it('is as solid to the walking map as a spire was; its deck is walked on', () => {
		expect(blocked(MARKET_FRAME.at([MARKET.front + 0.4, 30, 5]), 1)).toBe(true);
		expect(blocked([MARKET_STAND[0], MARKET_STAND[1] + 1.5, MARKET_STAND[2]], 1)).toBe(false);
	});

	it('is a hall among lower stalls, joined by a footbridge, under the city’s tower', () => {
		const [hall, north, ...row] = MARKET_BUILDINGS;
		expect(row.length).toBeGreaterThan(2);
		expect(north.storeys).toBeLessThan(hall.storeys);
		for (const b of row) expect(b.storeys).toBeLessThan(north.storeys);
		row.forEach((b, i) => i && expect(b.storeys).not.toBe(row[i - 1].storeys));
		const top = Math.max(...blocks.map((b) => b.at[1]));
		expect(top).toBeGreaterThan(HEIGHTS['cache-market'] * 0.6);
		expect(top).toBeLessThan(HEIGHTS.tower * 0.5);
		const gap = blocks.filter(
			(b) =>
				b.material === Material.Metal &&
				b.at[2] > MARKET.slab.s1 &&
				b.at[2] < MARKET.stack.s0 &&
				b.at[0] > MARKET.front + 12
		);
		expect(gap.length).toBeGreaterThan(20);
	});
});
