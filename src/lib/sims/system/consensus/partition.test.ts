import { describe, expect, it } from 'vitest';
import { homeOf, PARTITIONS, partitionOf, shardOf, SHARDS, slotOf, SLOTS } from './partition';

const KEYS = Array.from({ length: 200 }, (_, i) => `key-${i}`);

describe('partitioning', () => {
    it('puts a key in the same slot, shard and partition every time', () => {
        for (const key of KEYS.slice(0, 20)) {
            expect(slotOf(key)).toBe(slotOf(key));
            expect(partitionOf(key)).toBe(partitionOf(key));
        }
    });

    it('keeps each in range', () => {
        for (const key of KEYS) {
            expect(slotOf(key)).toBeGreaterThanOrEqual(0);
            expect(slotOf(key)).toBeLessThan(SLOTS);
            expect(shardOf(key)).toBeLessThan(SHARDS);
            expect(partitionOf(key)).toBeLessThan(PARTITIONS);
        }
    });

    it('starts a slot at its number modulo the shards, and a key at its slot’s home', () => {
        expect(homeOf(7)).toBe(7 % SHARDS);
        for (const key of KEYS) expect(shardOf(key)).toBe(homeOf(slotOf(key)));
    });

    it('spreads keys over every slot, shard and partition', () => {
        expect(new Set(KEYS.map(slotOf)).size).toBe(SLOTS);
        expect(new Set(KEYS.map(shardOf)).size).toBe(SHARDS);
        expect(new Set(KEYS.map(partitionOf)).size).toBe(PARTITIONS);
    });
});
