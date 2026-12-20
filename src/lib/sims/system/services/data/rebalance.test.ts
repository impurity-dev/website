import { describe, expect, it } from 'vitest';
import { SHARDS, SLOTS, homeOf } from '#lib/sims/system/consensus/partition';
import { SlotMap } from './rebalance';

const begin = (slot: number, from: number, to: number, id = 'm1') => ({ t: 'move-begin', id, slot, from, to }) as const;

describe('SlotMap', () => {
    it('starts every slot at its home', () => {
        const map = new SlotMap();

        expect(map.owners).toEqual(Array.from({ length: SLOTS }, (_, s) => homeOf(s)));
        expect(Array.from({ length: SHARDS }, (_, s) => map.countOf(s)).reduce((a, b) => a + b)).toBe(SLOTS);
    });

    it('takes a move through freeze, handoff and release in order, and the slot lands', () => {
        const map = new SlotMap();
        const from = map.owners[0];
        const to = (from + 1) % SHARDS;
        map.apply(begin(0, from, to));
        expect(map.move?.step).toBe('freeze');
        map.apply({ t: 'move-step', id: 'm1', step: 'handoff' });
        map.apply({ t: 'move-step', id: 'm1', step: 'release' });
        map.apply({ t: 'move-end', id: 'm1' });

        expect(map.owners[0]).toBe(to);
        expect(map.version).toBe(1);
        expect(map.moves).toBe(1);
        expect(map.move).toBeUndefined();
    });

    it('does not skip a step, nor finish before the release', () => {
        const map = new SlotMap();
        map.apply(begin(0, map.owners[0], 2));
        map.apply({ t: 'move-step', id: 'm1', step: 'release' });
        expect(map.move?.step).toBe('freeze');
        map.apply({ t: 'move-end', id: 'm1' });

        expect(map.move).toBeDefined();
        expect(map.version).toBe(0);
    });

    it('takes one move at a time, and only of a slot from where it is', () => {
        const map = new SlotMap();
        map.apply(begin(0, map.owners[0], 2, 'a'));
        map.apply(begin(1, map.owners[1], 2, 'b'));
        expect(map.move?.id).toBe('a');
        const other = new SlotMap();
        other.apply(begin(0, (other.owners[0] + 1) % SHARDS, 2));

        expect(other.move).toBeUndefined();
    });

    it('is told the same thing twice without harm', () => {
        const map = new SlotMap();
        map.apply(begin(0, map.owners[0], 2));
        map.apply({ t: 'move-step', id: 'm1', step: 'handoff' });
        map.apply({ t: 'move-step', id: 'm1', step: 'handoff' });

        expect(map.move?.step).toBe('handoff');
    });

    it('finds a move from the fullest shard to the emptiest, none once even', () => {
        const map = new SlotMap();
        expect(map.evening()).toBeUndefined();
        map.owners = map.owners.map(() => 0);
        const move = map.evening()!;

        expect(move.from).toBe(0);
        expect(move.to).not.toBe(0);
        expect(map.owners[move.slot]).toBe(0);
    });

    it('remembers a wish to be spread evenly, and forgets it on reset', () => {
        const map = new SlotMap();
        map.apply({ t: 'even', on: true });
        expect(map.even).toBe(true);
        map.reset();

        expect(map.even).toBe(false);
    });

    it('names the step after each', () => {
        const map = new SlotMap();

        expect([map.after('freeze'), map.after('handoff'), map.after('release')]).toEqual(['handoff', 'release', undefined]);
    });
});
