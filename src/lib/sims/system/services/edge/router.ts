/**
 * Which shard a caller believes holds a key. It starts from where slots begin and changes
 * only when a shard says "moved, try there": nobody tells callers ahead, so a caller that
 * is behind is simply sent on, as a client of a sharded database is.
 */
import { homeOf, slotOf } from '#lib/sims/system/consensus/partition';

export class Router {
    private readonly told = new Map<number, number>();

    shardOf = (key: string) => this.told.get(slotOf(key)) ?? homeOf(slotOf(key));

    moved = (key: string, shard: number) => void this.told.set(slotOf(key), shard);

    clear = () => this.told.clear();
}
