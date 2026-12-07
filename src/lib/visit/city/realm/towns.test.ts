import { describe, expect, it } from 'vitest';
import { Material } from '$lib/engine/voxels/town';
import type { Building } from '$lib/engine/voxels/facade';
import type { WardId } from '$lib/sims/topology';
import { CANAL, CANAL_BUILDINGS, CANAL_STAND } from './canal-town';
import { EDGE, EDGE_BUILDINGS, EDGE_STAND } from './edge-town';
import { LEDGER, LEDGER_BUILDINGS, LEDGER_STAND } from './ledger-town';
import { MARKET, MARKET_BUILDINGS, MARKET_STAND } from './market-town';
import { blocked, landmark, plazaOf } from './nav';
import { BUILDINGS, HEIGHTS } from './plan';
import { SERVICE, SERVICE_BUILDINGS, SERVICE_STAND } from './service-town';
import { wardCells } from './spires';
import { isTown, TOWNS, townCubes, townPoints } from './towns';
import { wardGrid } from './ward-kit';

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
		expect(isTown('ledger-quarter')).toBe(true);
		expect(isTown('canals')).toBe(true);
		expect(isTown('derived-yards')).toBe(false);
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

type Spec = {
	ward: WardId;
	/** The one the bays hang on first, then any slab, then the row. */
	buildings: readonly Building[];
	/** How many of them stand before the row. */
	halls: number;
	front: number;
	stand: readonly number[];
	/** The section whose door hangs here, if one does. */
	door?: string;
	/** How many bays, and how near the ward's old height its roof comes. */
	bays: number;
	tall: number;
};

const SPECS: Spec[] = [
	{
		ward: 'edge',
		buildings: EDGE_BUILDINGS,
		halls: 1,
		front: EDGE.front,
		stand: EDGE_STAND,
		door: 'about',
		bays: 6,
		tall: 0.8
	},
	{
		ward: 'service-row',
		buildings: SERVICE_BUILDINGS,
		halls: 2,
		front: SERVICE.front,
		stand: SERVICE_STAND,
		door: 'skills',
		bays: 6,
		tall: 0.8
	},
	{
		ward: 'cache-market',
		buildings: MARKET_BUILDINGS,
		halls: 2,
		front: MARKET.front,
		stand: MARKET_STAND,
		bays: 3,
		tall: 0.6
	},
	{
		ward: 'ledger-quarter',
		buildings: LEDGER_BUILDINGS,
		halls: 1,
		front: LEDGER.front,
		stand: LEDGER_STAND,
		door: 'experience',
		bays: 9,
		tall: 0.8
	},
	{
		ward: 'canals',
		buildings: CANAL_BUILDINGS,
		halls: 1,
		front: CANAL.front,
		stand: CANAL_STAND,
		bays: 6,
		tall: 0.6
	}
];

describe.each(SPECS)('$ward', ({ ward, buildings, halls, front, stand, door, bays, tall }) => {
	const town = TOWNS.find((t) => t.ward === ward)!;
	const blocks = town.blocks();
	const { on } = wardGrid(ward);
	const mine = BUILDINGS.filter((b) => b.ward === ward);

	it('hangs its machines’ bays on a front, on brackets, none of them hidden', () => {
		expect(mine.length).toBe(bays);
		for (const bay of mine) {
			const [u, s] = on(bay.at[0], bay.at[2]);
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
			// and steel from its back to the front
			const arms = blocks.filter(
				(b) =>
					b.material === Material.Metal &&
					b.at[0] > u + half - 1 &&
					b.at[0] < front &&
					Math.abs(b.at[2] - s) < half &&
					Math.abs(b.at[1] - bay.at[1]) < half
			);
			expect(arms.length).toBeGreaterThan(8);
		}
	});

	it('is stood before, out on its deck, with the bays in front of you, not over your head', () => {
		expect(plazaOf(ward)).toEqual(stand);
		const west = Math.min(...mine.map((b) => b.at[0] - b.size / 2));
		expect(stand[0]).toBeLessThan(west);
		for (const bay of mine) expect(Math.abs(bay.at[2] - stand[2])).toBeGreaterThan(bay.size);
	});

	it('is as solid to the walking map as a spire was; its deck is walked on', () => {
		expect(blocked(town.frame.at([front + 0.4, 30, 5]), 1)).toBe(true);
		expect(blocked([stand[0], stand[1] + 1.5, stand[2]], 1)).toBe(false);
	});

	it.runIf(door)('lets its door be seen whole from where you wait for it', () => {
		const at = landmark(`door:${door}`);
		const points = townPoints(town);
		for (const p of along([at.at[0], at.at[1] + 6.4, at.at[2]], at.look).slice(0, -12))
			expect(points.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 1.5)).toBe(
				false
			);
	});

	it('is one great building among lower ones, lived in, and well under the city’s own tower', () => {
		const [great] = buildings;
		const row = buildings.slice(halls);
		expect(row.length).toBeGreaterThan(2);
		for (const b of buildings.slice(1)) expect(b.storeys).toBeLessThan(great.storeys);
		row.forEach((b, i) => i && expect(b.storeys).not.toBe(row[i - 1].storeys));
		const top = Math.max(...blocks.map((b) => b.at[1]));
		expect(top).toBeGreaterThan(HEIGHTS[ward] * tall);
		expect(top).toBeLessThan(HEIGHTS.tower * 0.5);
		for (const m of [Material.Warm, Material.Cool, Material.Neon, Material.Lantern, Material.Roof])
			expect(blocks.some((b) => b.material === m)).toBe(true);
	});
});

describe.each([
	['service-row', SERVICE],
	['cache-market', MARKET]
] as const)('%s’s footbridge', (ward, m) => {
	it('crosses the gap between the slab and the great building', () => {
		const gap = TOWNS.find((t) => t.ward === ward)!
			.blocks()
			.filter(
				(b) =>
					b.material === Material.Metal &&
					b.at[2] > m.slab.s1 &&
					b.at[2] < m.stack.s0 &&
					b.at[0] > m.front + 12
			);
		expect(gap.length).toBeGreaterThan(20);
	});
});

describe('the archive', () => {
	it('is laid course on course: a ledge stands out from its front, again and again', () => {
		const blocks = TOWNS.find((t) => t.ward === 'ledger-quarter')!.blocks();
		const ledges = new Set(
			blocks
				.filter(
					(b) =>
						b.material === Material.Stone &&
						b.at[0] < LEDGER.front - 1 &&
						b.at[0] > LEDGER.front - 2 &&
						b.at[2] > LEDGER.stack.s0 &&
						b.at[2] < LEDGER.stack.s1
				)
				.map((b) => b.at[1])
		);
		expect(ledges.size).toBeGreaterThan(6);
	});
});

describe('the wharves', () => {
	it('have open water between them, each channel crossed by a footbridge', () => {
		const blocks = TOWNS.find((t) => t.ward === 'canals')!.blocks();
		for (let i = 1; i < CANAL.wharves.length; i++) {
			const [lo, hi] = [CANAL.wharves[i].s1 + 4, CANAL.wharves[i - 1].s0 - 1];
			const across = blocks.filter((b) => b.at[2] > lo && b.at[2] < hi);
			expect(across.filter((b) => b.at[1] < CANAL.floor)).toEqual([]);
			expect(across.filter((b) => b.material === Material.Metal).length).toBeGreaterThan(20);
		}
	});
});
