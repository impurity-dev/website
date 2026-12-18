/**
 * Which slot a key belongs to, which shard holds each slot, and which of the log's
 * partitions a key goes to. Keys never move between slots; slots move between shards
 * (rebalancing), and the shard a slot starts in is just its number modulo the shards.
 */
export const SHARDS = 3;
export const SLOTS = 12;
export const PARTITIONS = 3;

const hash = (text: string) => {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return h >>> 0;
};

export const slotOf = (key: string) => hash(key) % SLOTS;
/** Where a slot starts out; a moved slot is somewhere else. */
export const homeOf = (slot: number) => slot % SHARDS;
export const shardOf = (key: string) => homeOf(slotOf(key));
export const partitionOf = (key: string) => hash(`p:${key}`) % PARTITIONS;
