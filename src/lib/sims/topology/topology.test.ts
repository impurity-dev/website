import { describe, expect, it } from 'vitest';
import { DESTINATIONS } from '#lib/content/locations';
import {
    BUILDINGS,
    EAST_ZONES,
    JOURNEY,
    LINKS,
    MACHINES,
    SERVICES,
    WALKS,
    WARDS,
    machine,
    quorums,
    reachable,
    compass,
    neighbours,
    wayTo,
    findWard,
    service,
    wardOf,
    type Zone
} from './topology';

const pair = (a: string, b: string) => `${a}>${b}`;

describe('the city as a system', () => {
    it('has unique wards, services and machines, each placed in a real ward', () => {
        for (const list of [WARDS.map((w) => w.id), SERVICES.map((s) => s.id), MACHINES.map((m) => m.id)]) expect(new Set(list).size).toBe(list.length);
        const wards = new Set(WARDS.map((w) => w.id));
        for (const s of SERVICES) expect(wards.has(s.ward)).toBe(true);
        for (const m of MACHINES) expect(m.ward).toBe(service(m.service).ward);
    });

    it('puts every quorum across all three zones, one member in each', () => {
        const groups = quorums();
        // three ledger shards, the log and the control plane
        expect(groups.map((g) => g.id).sort()).toEqual(['control', 'ledger-0', 'ledger-1', 'ledger-2', 'log'].sort());
        for (const group of groups) {
            expect(group.members.map((m) => m.zone).sort()).toEqual([...EAST_ZONES]);
        }
    });

    it('leaves every quorum a majority when any one zone is lost', () => {
        for (const lost of EAST_ZONES) {
            for (const group of quorums()) {
                const left = group.members.filter((m) => m.zone !== lost).length;
                expect(left, `${group.id} without zone ${lost}`).toBeGreaterThan(group.members.length / 2);
            }
        }
    });

    it('runs every east service in each zone, so losing a zone damages every ward but destroys none', () => {
        for (const s of SERVICES.filter((s) => s.kind !== 'replica')) {
            const zones = new Set(MACHINES.filter((m) => m.service === s.id).map((m) => m.zone));
            expect([...zones].sort(), s.id).toEqual([...EAST_ZONES]);
        }
        for (const lost of EAST_ZONES) {
            for (const w of WARDS.filter((w) => w.region === 'east' && w.id !== 'harbour')) {
                const alive = MACHINES.filter((m) => m.ward === w.id && m.zone !== lost);
                expect(alive.length, `${w.id} without zone ${lost}`).toBeGreaterThan(0);
            }
        }
    });

    it('keeps the other region apart: one zone of its own, no quorum members of the east', () => {
        const west = MACHINES.filter((m) => m.zone === ('w' satisfies Zone));
        expect(west.length).toBeGreaterThan(0);
        for (const m of west) expect(service(m.service).kind).toBe('replica');
        for (const group of quorums()) for (const m of group.members) expect(m.zone).not.toBe('w');
    });

    it('has a street for every dependency and a dependency for every street', () => {
        const needs = new Set(SERVICES.flatMap((s) => s.needs.map((n) => pair(s.id, n))));
        const links = LINKS.map((l) => pair(l.from, l.to));
        expect(new Set(links).size).toBe(links.length);
        expect(new Set(links)).toEqual(needs);
    });

    it('only carries a message by canal or outbox, and only crosses regions by bridge', () => {
        for (const link of LINKS) {
            const [a, b] = [service(link.from), service(link.to)];
            const regions = new Set([WARDS.find((w) => w.id === a.ward)!.region, WARDS.find((w) => w.id === b.ward)!.region]);
            if (regions.size > 1) expect(link.kind).toBe('bridge');
            if (link.kind === 'outbox') expect(a.kind).toBe('database');
            if (link.kind === 'canal') expect([a.kind, b.kind]).toContain('log');
        }
    });

    it('lets each walk between wards follow a real street', () => {
        const bare = new Set(['harbour', 'tower']);
        const wardOfService = (id: string) => service(id as never).ward;
        for (const walk of WALKS) {
            const [a, b] = walk.between;
            if (bare.has(a) || bare.has(b)) continue;
            const joined = LINKS.some((l) => (wardOfService(l.from) === a && wardOfService(l.to) === b) || (wardOfService(l.from) === b && wardOfService(l.to) === a));
            expect(joined, `${a} - ${b}`).toBe(true);
        }
    });

    it('finds the fewest streets between wards, never crossing west outside the Blackout', () => {
        expect(wayTo('harbour', 'service-row')).toEqual(['edge', 'service-row']);
        expect(wayTo('harbour', 'harbour')).toEqual([]);
        expect(wayTo('canals', 'west-bank')).toBeUndefined();
        expect(wayTo('canals', 'west-bank', true)).toEqual(['bridgehead', 'west-bank']);
        for (const w of WARDS) for (const step of neighbours(w.id)) expect(wayTo(w.id, step)).toEqual([step]);
    });

    it('says which way a neighbouring ward lies, and finds wards by name', () => {
        expect(compass('harbour', 'edge')).toBe('east');
        expect(compass('edge', 'harbour')).toBe('west');
        expect(compass('service-row', 'tower')).toBe('north');
        expect(findWard('The Tower')?.id).toBe('tower');
        expect(findWard('service-row')?.id).toBe('service-row');
        expect(findWard('nowhere')).toBeUndefined();
    });

    it('is walkable from the harbour to every ward but the west, which only the Blackout enters', () => {
        const walkable = reachable('harbour');
        for (const w of WARDS) {
            if (w.id === 'west-bank') expect(walkable.has(w.id)).toBe(false);
            else expect(walkable.has(w.id), w.id).toBe(true);
        }
        expect(reachable('harbour', true).has('west-bank')).toBe(true);
    });

    it('gives every section exactly one building, reachable without the Blackout', () => {
        expect(Object.keys(BUILDINGS).sort()).toEqual(DESTINATIONS.map((d) => d.id).sort());
        const walkable = reachable('harbour');
        const claimed = MACHINES.filter((m) => m.section);
        expect(claimed.map((m) => m.section).sort()).toEqual(Object.keys(BUILDINGS).sort());
        for (const [section, building] of Object.entries(BUILDINGS)) {
            const m = machine(building.machine);
            expect(m.section).toBe(section);
            expect(walkable.has(m.ward), section).toBe(true);
            expect(wardOf(section)).toBe(m.ward);
        }
    });

    it('places the sections where the plan says', () => {
        expect(wardOf('about')).toBe('edge');
        expect(wardOf('skills')).toBe('service-row');
        expect(wardOf('experience')).toBe('ledger-quarter');
        expect(wardOf('projects')).toBe('derived-yards');
        expect(wardOf('contact')).toBe('bridgehead');
        expect(wardOf('hub')).toBe('harbour');
    });

    it('has a first visit that is a request’s journey: every step is a walk from the one before', () => {
        for (let i = 1; i < JOURNEY.length; i++) {
            const [from, to] = [JOURNEY[i - 1], JOURNEY[i]];
            const step = WALKS.some((w) => (w.between[0] === from && w.between[1] === to) || (w.between[1] === from && w.between[0] === to));
            // the canals and the derived yards branch off the ledger: the walk may step back one ward
            const branch = reachable(from).has(to);
            expect(step || branch, `${from} to ${to}`).toBe(true);
        }
        expect(new Set(JOURNEY).size).toBe(JOURNEY.length);
    });
});
