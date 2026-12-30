import { describe, expect, it } from 'vitest';
import { CYCLES, PEERS, UNITS } from './dependency-cruiser.mjs';

const edges = Object.entries(PEERS as Record<string, string[]>);

describe('the peer edges between units', () => {
    it('name real units of one layer', () => {
        for (const [from, tos] of edges) {
            expect(UNITS).toContain(from);
            for (const to of tos) {
                expect(UNITS).toContain(to);
                expect(to.split('/').slice(0, to.startsWith('visit') ? 2 : 1)).toEqual(from.split('/').slice(0, from.startsWith('visit') ? 2 : 1));
            }
        }
    });

    it('loop only where CYCLES names it', () => {
        const reach = (from: string, to: string, seen = new Set<string>()): boolean =>
            (PEERS as Record<string, string[]>)[from]?.some((next) => next === to || (!seen.has(next) && seen.add(next) && reach(next, to, seen))) ?? false;
        const looping = Object.keys(PEERS).filter((unit) => reach(unit, unit));
        const allowed = (CYCLES as string[][]).flat();
        expect(looping.filter((unit) => !allowed.includes(unit))).toEqual([]);
        expect(looping.sort()).toEqual([...allowed].sort());
    });
});
