/** Where everything sits in the picture, as fractions of its width and height. */
import { wireSet } from '$lib/features/simulations/viz';
import { other, REGIONS, type Region } from './model';
import { brokersOf, consumersOf, graphOf, mirrorOf, producersOf } from './system';

/** Centre, and half width and height, of a node's box. */
export type Place = { x: number; y: number; w: number; h: number };

/** How far down the west region sits below the east one. */
export const WEST_OFFSET = 0.535;

const place = (region: Region, x: number, y: number, w: number, h: number): Place => ({
	x,
	y: region === 'east' ? y : y + WEST_OFFSET,
	w,
	h
});

export const LAYOUT = new Map<string, Place>(
	REGIONS.flatMap((region): [string, Place][] => {
		// brokers stand in a triangle, so the replication between them can be seen
		const brokers = [
			[0.36, 0.095],
			[0.52, 0.225],
			[0.36, 0.355]
		];
		return [
			...producersOf(region).map((id, i): [string, Place] => [
				id,
				place(region, 0.095, 0.13 + i * 0.17, 0.072, 0.043)
			]),
			...brokersOf(region).map((id, i): [string, Place] => [
				id,
				place(region, brokers[i][0], brokers[i][1], 0.078, 0.056)
			]),
			...consumersOf(region).map((id, i): [string, Place] => [
				id,
				place(region, 0.72, 0.12 + i * 0.2, 0.082, 0.052)
			]),
			// the mirrors sit on either side of the wide-area link
			[
				mirrorOf(region),
				{
					x: region === 'east' ? 0.17 : 0.6,
					y: region === 'east' ? 0.436 : 0.564,
					w: 0.082,
					h: 0.03
				}
			],
			[graphOf(region), place(region, 0.915, 0.22, 0.068, 0.06)]
		];
	})
);

/** Every connection the pipeline uses: nothing is ever sent between nodes not joined here. */
export const WIRES = wireSet(
	REGIONS.flatMap((region) => {
		const brokers = brokersOf(region);
		const pairs: [string, string, number?][] = [];
		for (const broker of brokers) {
			for (const producer of producersOf(region)) pairs.push([producer, broker, 0.04]);
			for (const consumer of consumersOf(region)) pairs.push([broker, consumer, 0.05]);
			pairs.push([mirrorOf(region), broker, 0.05]);
			// across the wide-area link, to read the other side's log
			pairs.push([mirrorOf(other(region)), broker, region === 'east' ? 0.07 : -0.07]);
		}
		brokers.forEach((a, i) => brokers.slice(i + 1).forEach((b) => pairs.push([a, b, 0.1])));
		for (const consumer of consumersOf(region)) pairs.push([consumer, graphOf(region), 0.06]);
		return pairs;
	})
);

export const nodeAt = (x: number, y: number, width: number, height: number) => {
	for (const [id, p] of LAYOUT) {
		if (
			Math.abs(x - p.x * width) <= p.w * width + 4 &&
			Math.abs(y - p.y * height) <= p.h * height + 4
		)
			return id;
	}
	return undefined;
};
