import { describe, expect, it } from 'vitest';
import { MACHINES } from '#lib/sims/topology';
import { idsOf, ledgerMembers, nearestFirst, zoneOf } from './directory';

describe('directory', () => {
    it('lists the machines of a service', () => {
        const ids = idsOf('ledger');

        expect(ids.length).toBeGreaterThan(0);
        expect(ids.every((id) => MACHINES.find((m) => m.id === id)!.service === 'ledger')).toBe(true);
    });

    it('splits the ledger machines by shard with none left over', () => {
        const shards = [...new Set(MACHINES.filter((m) => m.service === 'ledger').map((m) => m.shard))];
        const members = shards.flatMap((s) => ledgerMembers(s as number));

        expect([...members].sort()).toEqual([...idsOf('ledger')].sort());
    });

    it('puts the nearest first, and keeps all the rest after them', () => {
        const zone = zoneOf(idsOf('ledger')[0]);
        const ordered = nearestFirst('ledger', zone);
        const near = ordered.filter((id) => zoneOf(id) === zone).length;

        expect(ordered.slice(0, near).every((id) => zoneOf(id) === zone)).toBe(true);
        expect([...ordered].sort()).toEqual([...idsOf('ledger')].sort());
    });
});
