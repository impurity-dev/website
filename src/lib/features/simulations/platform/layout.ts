/** Where everything sits in the picture, as fractions of its width and height. */
import { CONTROLS, MACHINES, STORES } from './cluster';
import { wireSet } from '$lib/features/simulations/viz';
import type { NodeId } from './types';

/** Centre, and half width and height, of a node's box. */
export type Place = { x: number; y: number; w: number; h: number };

const row = (nodes: readonly NodeId[], from: number, to: number, y: number, w: number, h: number) =>
	nodes.map((id, i): [NodeId, Place] => [
		id,
		{ x: from + ((to - from) * i) / Math.max(1, nodes.length - 1), y, w, h }
	]);

/** The state store on top, the control plane under it, the machines along the bottom. */
export const LAYOUT = new Map<NodeId, Place>([
	...row(STORES, 0.34, 0.78, 0.13, 0.075, 0.065),
	...row(CONTROLS, 0.43, 0.69, 0.39, 0.1, 0.07),
	['ingress', { x: 0.1, y: 0.28, w: 0.075, h: 0.07 }],
	...row(MACHINES, 0.1, 0.9, 0.76, 0.088, 0.17)
]);

/** Every connection the cluster uses: nothing is ever sent between nodes not joined here. */
export const WIRES = wireSet([
	...STORES.flatMap((a, i) =>
		STORES.slice(i + 1).map((b, j): [string, string, number] => [a, b, j ? 0.16 : 0])
	),
	...CONTROLS.flatMap((cp) => STORES.map((s): [string, string, number] => [cp, s, 0.05])),
	...CONTROLS.flatMap((cp) => MACHINES.map((m): [string, string, number] => [cp, m, 0.04])),
	...CONTROLS.map((cp, i): [string, string, number] => ['ingress', cp, i ? 0.13 : 0]),
	...MACHINES.map((m): [string, string, number] => ['ingress', m, -0.1])
]);

/** The node whose box holds a point. */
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
