/**
 * The wards drawn in the street's voxel look (`docs/PLAN.md` 1b), each its own cubes on a grid
 * of its own: what the city draws for them with the `town` shader, and what the walking map
 * must go round. Pure.
 */
import type { Vec3Tuple } from '$lib/engine/shared/math';
import { packBlocks, type Block, type Frame } from '$lib/engine/voxels/town';
import type { WardId } from '$lib/sims/topology';
import { BRIDGE_FRAME, bridgeBlocks } from './bridge-town';
import { CANAL_FRAME, canalBlocks } from './canal-town';
import { EDGE_FRAME, edgeBlocks } from './edge-town';
import { LEDGER_FRAME, ledgerBlocks } from './ledger-town';
import { MARKET_FRAME, marketBlocks } from './market-town';
import { QUAY_FRAME, quayBlocks } from './quay';
import { SERVICE_FRAME, serviceBlocks } from './service-town';
import { TOWER_FRAME, towerBlocks } from './tower-town';
import { WEST_FRAME, westBlocks } from './west-town';
import { YARD_FRAME, yardBlocks } from './yard-town';

export type Town = { ward: WardId; blocks: () => Block[]; frame: Frame };

/** The wards in the new look, in the order they were redone. */
export const TOWNS: readonly Town[] = [
	{ ward: 'harbour', blocks: quayBlocks, frame: QUAY_FRAME },
	{ ward: 'edge', blocks: edgeBlocks, frame: EDGE_FRAME },
	{ ward: 'service-row', blocks: serviceBlocks, frame: SERVICE_FRAME },
	{ ward: 'cache-market', blocks: marketBlocks, frame: MARKET_FRAME },
	{ ward: 'ledger-quarter', blocks: ledgerBlocks, frame: LEDGER_FRAME },
	{ ward: 'canals', blocks: canalBlocks, frame: CANAL_FRAME },
	{ ward: 'derived-yards', blocks: yardBlocks, frame: YARD_FRAME },
	{ ward: 'bridgehead', blocks: bridgeBlocks, frame: BRIDGE_FRAME },
	{ ward: 'tower', blocks: towerBlocks, frame: TOWER_FRAME },
	{ ward: 'west-bank', blocks: westBlocks, frame: WEST_FRAME }
];

/** Whether a ward is drawn in the new look. */
export const isTown = (ward: WardId) => TOWNS.some((t) => t.ward === ward);

const blocksMemo = new Map<WardId, Block[]>();
const blocksOf = (town: Town) => {
	let out = blocksMemo.get(town.ward);
	if (!out) blocksMemo.set(town.ward, (out = town.blocks()));
	return out;
};

const packedMemo = new Map<WardId, ReturnType<typeof packBlocks>>();

/** A ward's cubes, packed for the town shader, in the world. */
export const townCubes = (town: Town) => {
	let out = packedMemo.get(town.ward);
	if (!out) packedMemo.set(town.ward, (out = packBlocks(blocksOf(town), town.frame)));
	return out;
};

/** Where each of a ward's cubes is in the world (for what stands in the way). */
export const townPoints = (town: Town): Vec3Tuple[] =>
	blocksOf(town).map((b) => town.frame.at(b.at));
