import { describe, expect, it } from 'vitest';
import { Blocks } from '#lib/engine/voxels/town';
import { approachBlocks } from './approach';
import { entrance, HOUSE, towered, TOWERS } from './entrance';
import { FLOOR, RAIL } from './layout';
import { inBore } from './station';
import { ROADS } from './traffic';

const built = () => {
	const blocks = new Blocks([0, FLOOR, 0]);
	blocks.keepOut = inBore;
	entrance(blocks);
	return blocks.out;
};

describe('the building the line runs into', () => {
	it('stands out of its own face: ribs, a portal and setbacks, not a flat wall', () => {
		const proud = built().filter(
			(b) => b.at[0] > HOUSE.face && Math.abs(b.at[2] - RAIL.s) < 22
		);
		expect(new Set(proud.map((b) => b.at[0])).size).toBeGreaterThan(3);
		expect(Math.max(...built().map((b) => b.at[1]))).toBeGreaterThan(HOUSE.top + 30);
		expect(built().filter((b) => inBore(...b.at))).toEqual([]);
	});

	it('has towers beside it, off the roads, with the town’s ground left to them', () => {
		expect(TOWERS.filter((t) => t.high > 40).length).toBeGreaterThan(4);
		for (const road of ROADS.from)
			expect(towered(HOUSE.face, 220, -road - ROADS.lane, -road + ROADS.lane)).toBe(false);
		const through = approachBlocks().filter(
			(b) =>
				b.at[1] > FLOOR + 3 &&
				b.at[1] < RAIL.y &&
				TOWERS.some(
					({ u, d }) =>
						b.at[0] > u[0] + 1.5 &&
						b.at[0] < u[1] - 1.5 &&
						b.at[2] - RAIL.s > d[0] + 1.5 &&
						b.at[2] - RAIL.s < d[1] - 1.5
				)
		);
		expect(through).toEqual([]);
	});
});
