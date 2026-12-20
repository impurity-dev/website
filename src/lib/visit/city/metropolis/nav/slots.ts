/**
 * The 12 slots of keys, as lots on the shard they live on, in front of the Ledger Quarter. A
 * slot being moved rises and crosses between the shards' columns, step by step with the move
 * the control plane is driving: it freezes where it was, travels, and settles where it lands.
 * Pure: where each lot should be, and the cells of one.
 */
import { CELL, Cells, Kind, type Cell } from '#lib/engine/voxels/lattice/lattice';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { SHARDS, SLOTS } from '#lib/sims/system';
import { placeOf } from './plan';

type Move = { slot: number; from: number; to: number; step: 'freeze' | 'handoff' | 'release' };

const [cx, , cz] = placeOf('ledger-quarter').centre;
/** The columns, west of the ledger's pods, one for each shard. */
const FRONT = cx - 96;
const SPACING = 34;
const FIRST = 8;
const ROW = 9;
/** How high a lot rises while it is being moved. */
const LIFT = 16;

/** Where a lot sits in its shard's column, `row` up. */
export const lotHome = (shard: number, row: number): Vec3Tuple => [FRONT, FIRST + row * ROW, cz + (shard - (SHARDS - 1) / 2) * SPACING];

/** Where each slot should be now. */
export const lotTargets = (owners: readonly number[], move?: Move): Vec3Tuple[] => {
    const rows = new Map<number, number>();
    const targets: Vec3Tuple[] = [];
    for (let slot = 0; slot < SLOTS; slot++) {
        const shard = owners[slot];
        const row = rows.get(shard) ?? 0;
        rows.set(shard, row + 1);
        targets.push(lotHome(shard, row));
    }
    if (!move) return targets;
    const [from, to] = [targets[move.slot], lotHome(move.to, rows.get(move.to) ?? 0)];
    const at =
        move.step === 'freeze'
            ? [from[0], from[1] + LIFT, from[2]]
            : move.step === 'handoff'
              ? [from[0] - 12, Math.max(from[1], to[1]) + LIFT + 6, (from[2] + to[2]) / 2]
              : [to[0], to[1] + LIFT, to[2]];
    targets[move.slot] = at as Vec3Tuple;
    return targets;
};

/** One lot: a small hollow cube of cells, in the colour of its shard, white while it moves. */
export const lotCells = (at: Vec3Tuple, shard: number, moving: boolean): Cell[] => {
    const cells = new Cells();
    for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++)
            for (let k = -1; k <= 1; k++) {
                // a shell and not a block: the middle is left out
                if (i === 0 && j === 0 && k === 0) continue;
                cells.add(at[0] + i * CELL, at[1] + j * CELL, at[2] + k * CELL, shard / (SHARDS - 1), moving ? 1 : 0, Kind.Slot);
            }
    return cells.out;
};

/** All the lots, wherever they now are. */
export const allLotCells = (at: readonly Vec3Tuple[], owners: readonly number[], movingSlot?: number): Cell[] =>
    at.flatMap((p, slot) => lotCells(p, owners[slot], slot === movingSlot));
