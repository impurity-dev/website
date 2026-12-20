/**
 * Which shard holds each slot, and the one move in progress, as the control plane keeps it
 * (replicated, so every member agrees). A move is three steps, each safe to ask again, driven
 * by whoever leads the control plane until the slot has landed:
 *
 *  1. freeze: the shard that has the slot puts "no more writes to it" in its own log, once
 *     nothing is in flight, so what it holds is final;
 *  2. handoff: it sends that to the new shard, which puts it in its own log (merging, with the
 *     ids of the writes it took, so a write retried after the move is still taken once);
 *  3. release: the old shard puts "gone to there" in its log and drops the data.
 *
 * Callers are never told ahead: asked about a slot that has gone, a shard answers "moved, try
 * there". Writes to a slot in the middle of a move are told to wait (`busy`), never lost.
 */
import { homeOf, SHARDS, SLOTS } from '#lib/sims/system/consensus/partition';
import type { MoveStep } from '#lib/sims/system/messages';

export type Move = { id: string; slot: number; from: number; to: number; step: MoveStep };

export type MapEntry =
    | { t: 'move-begin'; id: string; slot: number; from: number; to: number }
    | { t: 'move-step'; id: string; step: MoveStep }
    | { t: 'move-end'; id: string }
    | { t: 'even'; on: boolean };

const NEXT: Record<MoveStep, MoveStep | undefined> = {
    freeze: 'handoff',
    handoff: 'release',
    release: undefined
};

export class SlotMap {
    owners: number[] = [];
    version = 0;
    move: Move | undefined;
    /** The operator asked for the slots to be spread evenly: moves are chosen until they are. */
    even = false;
    moves = 0;

    constructor() {
        this.reset();
    }

    reset = () => {
        this.owners = Array.from({ length: SLOTS }, (_, slot) => homeOf(slot));
        this.version = 0;
        this.move = undefined;
        this.even = false;
        this.moves = 0;
    };

    countOf = (shard: number) => this.owners.filter((o) => o === shard).length;

    apply = (data: MapEntry) => {
        if (data.t === 'even') this.even = data.on;
        else if (data.t === 'move-begin') {
            if (this.move || this.owners[data.slot] !== data.from) return;
            this.move = {
                id: data.id,
                slot: data.slot,
                from: data.from,
                to: data.to,
                step: 'freeze'
            };
        } else if (data.t === 'move-step') {
            if (this.move?.id === data.id && NEXT[this.move.step] === data.step) this.move.step = data.step;
        } else if (this.move?.id === data.id && this.move.step === 'release') {
            this.owners[this.move.slot] = this.move.to;
            this.version++;
            this.moves++;
            this.move = undefined;
        }
    };

    /** A move that would even the slots out: from the fullest shard to the emptiest. */
    evening = (): { slot: number; from: number; to: number } | undefined => {
        const counts = Array.from({ length: SHARDS }, (_, s) => this.countOf(s));
        const most = counts.indexOf(Math.max(...counts));
        const least = counts.indexOf(Math.min(...counts));
        if (counts[most] - counts[least] < 2) return undefined;
        return { slot: this.owners.indexOf(most), from: most, to: least };
    };

    /** What the step just finished lets the move go on to (`undefined` when it is the last). */
    after = (step: MoveStep) => NEXT[step];
}
