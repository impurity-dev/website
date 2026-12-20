import { describe, expect, it } from 'vitest';
import { Kind } from '#lib/engine/voxels/lattice/lattice';
import { BUILDINGS as SECTION_BUILDINGS } from '#lib/sims/topology';
import { BUILDINGS } from '#lib/visit/city/metropolis/nav/plan';
import {
    BUSY,
    CROWNED,
    crownCells,
    moduleCells,
    podCells,
    podCentre,
    PODS,
    POD_SLOTS,
    podWanted,
    POD_STRIDE,
    RING,
    ringCells,
    ringWanted,
    seedOfPod,
    SIGN_SLOT,
    slotOfMachine,
    ZONE_CODE
} from './pods';

describe('the machine pods', () => {
    it('are one for every machine that is not a door, and no more than the shader can tell apart', () => {
        const doors = Object.values(SECTION_BUILDINGS).map((b) => b.machine);
        expect(PODS.map((p) => p.machine).sort()).toEqual(
            BUILDINGS.map((b) => b.machine)
                .filter((m) => !doors.includes(m))
                .sort()
        );
        expect(PODS).toHaveLength(BUILDINGS.length - 5);
        expect(PODS.length).toBeLessThanOrEqual(POD_SLOTS);
    });

    it('each have a shell and a lit heart, and a seed that is its own slot in the table of states', () => {
        const seen = new Set<number>();
        PODS.forEach((pod) => {
            const i = slotOfMachine(pod.machine);
            const cells = podCells(pod);
            expect(
                cells.some((c) => c.kind === Kind.Pod),
                pod.machine
            ).toBe(true);
            expect(
                cells.some((c) => c.kind === Kind.PodCore),
                pod.machine
            ).toBe(true);
            expect(cells.length, pod.machine).toBeLessThan(600);
            expect(new Set(cells.map((c) => c.seed)), pod.machine).toEqual(new Set([seedOfPod(i)]));
            expect(Math.floor(seedOfPod(i) * POD_SLOTS), pod.machine).toBe(i);
            expect(new Set(cells.map((c) => c.along)), pod.machine).toEqual(new Set([ZONE_CODE[pod.zone]]));
            seen.add(Math.floor(seedOfPod(i) * POD_SLOTS));
        });
        expect(seen.size).toBe(PODS.length);
    });

    it('crown only the machines that can lead, door or pod, each with the seed of its own state', () => {
        for (const b of BUILDINGS) {
            const crown = crownCells(b);
            if (!CROWNED.includes(b.service)) {
                expect(crown, b.machine).toEqual([]);
                continue;
            }
            expect(crown.length, b.machine).toBeGreaterThan(5);
            expect(new Set(crown.map((c) => c.kind)), b.machine).toEqual(new Set([Kind.Crown]));
            expect(new Set(crown.map((c) => c.seed)), b.machine).toEqual(new Set([seedOfPod(slotOfMachine(b.machine))]));
            // above its machine
            expect(Math.min(...crown.map((c) => c.at[1])), b.machine).toBeGreaterThan(b.at[1] + 6);
        }
        expect(BUILDINGS.filter((b) => crownCells(b).length).length).toBe(BUILDINGS.filter((b) => CROWNED.includes(b.service)).length);
    });

    it('hang where their machine’s bay was, on the face they grow from, and stay inside the ward’s zone rows', () => {
        for (const pod of PODS) {
            const [cx, cy, cz] = podCentre(pod);
            for (const c of podCells(pod)) {
                expect(Math.abs(c.at[1] - cy), pod.machine).toBeLessThanOrEqual(9);
                expect(Math.abs(c.at[2] - cz), pod.machine).toBeLessThanOrEqual(9);
                expect(c.at[0], pod.machine).toBeGreaterThan(cx - 9);
                expect(c.at[0], pod.machine).toBeLessThan(cx + 26);
            }
        }
    });

    it('do not run into one another', () => {
        const held = new Map<string, string>();
        const shared: string[] = [];
        for (const pod of PODS)
            for (const c of podCells(pod)) {
                const key = c.at.join();
                const other = held.get(key);
                if (other && other !== pod.machine) shared.push(`${pod.machine} and ${other}`);
                held.set(key, pod.machine);
            }
        expect(shared).toEqual([]);
    });
});

describe('the zone a pod shows', () => {
    it('is told apart by the shader from its code: a, b, c, west, in that order of brightness bands', () => {
        // mirrors `zoneColour` in pods.fragment.wgsl
        const decode = (code: number) => (code < 0.17 ? 'a' : code < 0.5 ? 'b' : code < 0.83 ? 'c' : 'w');
        for (const zone of ['a', 'b', 'c', 'w'] as const) expect(decode(ZONE_CODE[zone])).toBe(zone);
    });
});

describe('what a pod is told', () => {
    const fine = {
        up: true,
        slow: false,
        cordoned: false,
        unheard: false,
        lit: true,
        leads: false,
        sinceBeat: 5,
        job: 0,
        load: 0,
        hot: 0,
        crowned: 0
    };
    const told = (changes: Partial<typeof fine>) => podWanted({ ...fine, ...changes });

    it('shines when its machine runs, and nearly goes out when it does not', () => {
        expect(told({})).toEqual([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
        expect(told({ up: false })[0]).toBeLessThan(0.1);
        expect(told({ lit: false })[0]).toBeLessThan(0.1);
    });

    it('shows a slow machine, a cordoned one and one the fleet has lost sight of, each its own way', () => {
        expect(told({ slow: true }).slice(0, 4)).toEqual([1, 1, 0, 0]);
        expect(told({ cordoned: true }).slice(0, 4)).toEqual([1, 0, 1, 0]);
        expect(told({ unheard: true }).slice(0, 4)).toEqual([1, 0, 0, 1]);
        // a dead machine is nothing else: it is dead
        expect(
            told({
                up: false,
                slow: true,
                unheard: true,
                leads: true,
                job: 0.5,
                load: 20,
                hot: 1,
                crowned: 1
            })
        ).toEqual([0.04, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    });

    it('flashes with each heartbeat and fades until the next, and a silent machine does not flash', () => {
        const beat = (sinceBeat: number) => told({ sinceBeat })[5];
        expect(beat(0)).toBe(1);
        expect(beat(0.3)).toBeLessThan(beat(0.1));
        expect(beat(0.95)).toBe(0);
        expect(beat(30)).toBe(0);
    });

    it('wears a crown when it leads, shows how far its job has got, and how busy it is', () => {
        expect(told({ leads: true })[4]).toBe(1);
        expect(told({ job: 0.4 })[6]).toBe(0.4);
        expect(told({ load: BUSY / 2 })[7]).toBeCloseTo(0.5);
        expect(told({ load: BUSY * 5 })[7]).toBe(1);
    });
});

describe('the signs on a pod', () => {
    const base = {
        up: true,
        slow: false,
        cordoned: false,
        unheard: false,
        lit: true,
        leads: false,
        sinceBeat: 5,
        job: 0,
        load: 0,
        hot: 0,
        crowned: 0
    };

    it('tell a hot key and a new crown, and only on a machine that is up (a crown only if it leads)', () => {
        expect(podWanted({ ...base, hot: 0.7 })[8]).toBe(0.7);
        expect(podWanted({ ...base, up: false, hot: 0.7 })[8]).toBe(0);
        expect(podWanted({ ...base, crowned: 1 })[9]).toBe(0);
        expect(podWanted({ ...base, leads: true, crowned: 1 })[9]).toBe(1);
    });

    it('keep the sign slot clear of every machine, and give each slot twelve numbers', () => {
        expect(BUILDINGS.length).toBeLessThan(SIGN_SLOT);
        expect(podWanted(base)).toHaveLength(POD_STRIDE);
        expect(ringWanted({ term: 0, epoch: 0, flash: 0, led: false })).toHaveLength(POD_STRIDE);
    });
});

describe('the tower’s rings', () => {
    it('are two rings of cells at the sign slot, each lit round by how far along it is', () => {
        const cells = ringCells();
        for (const kind of [Kind.Term, Kind.Lease]) {
            const ring = cells.filter((c) => c.kind === kind);
            expect(ring.length).toBeGreaterThan(100);
            expect(new Set(ring.map((c) => c.seed))).toEqual(new Set([seedOfPod(SIGN_SLOT)]));
            expect(Math.min(...ring.map((c) => c.along))).toBe(0);
            expect(Math.max(...ring.map((c) => c.along))).toBeGreaterThan(0.95);
        }
        const [first, second] = [Kind.Term, Kind.Lease].map((k) => cells.find((c) => c.kind === k)!.at[1]);
        expect(second).toBeGreaterThan(first);
    });

    it('light a segment for each term, and start again past the ring; none before a first term', () => {
        expect(ringWanted({ term: 0, epoch: 0, flash: 0, led: false })[0]).toBe(0);
        expect(ringWanted({ term: 1, epoch: 0, flash: 0, led: true })[0]).toBeCloseTo(1 / RING);
        expect(ringWanted({ term: 3, epoch: 5, flash: 0, led: true }).slice(0, 4)).toEqual([3 / RING, 0, 5 / RING, 1]);
        expect(ringWanted({ term: RING + 1, epoch: 0, flash: 0, led: true })[0]).toBeCloseTo(1 / RING);
        expect(ringWanted({ term: 2, epoch: 0, flash: 0.8, led: true })[1]).toBe(0.8);
    });
});

describe('the job rings', () => {
    it('are only for the workers, a ring round each, that the shader fills as the work goes', () => {
        for (const b of BUILDINGS) {
            const ring = moduleCells(b);
            if (!['consumers', 'batch'].includes(b.service)) {
                expect(ring, b.machine).toEqual([]);
                continue;
            }
            expect(ring.length, b.machine).toBeGreaterThan(20);
            expect(new Set(ring.map((c) => c.kind)), b.machine).toEqual(new Set([Kind.Module]));
            // along is how far round the ring: 0 to nearly 1, so a half-done job fills half
            expect(Math.min(...ring.map((c) => c.along))).toBe(0);
            expect(Math.max(...ring.map((c) => c.along))).toBeGreaterThan(0.9);
        }
    });
});

describe('the zone a pod shows in the shader', () => {
    it('is told apart by the shader from its code: a, b, c, west, in that order of brightness bands', () => {
        // mirrors `zoneColour` in pods.fragment.wgsl
        const decode = (code: number) => (code < 0.17 ? 'a' : code < 0.5 ? 'b' : code < 0.83 ? 'c' : 'w');
        for (const zone of ['a', 'b', 'c', 'w'] as const) expect(decode(ZONE_CODE[zone])).toBe(zone);
    });
});

describe('zone marks', () => {
    it('gives each of the four zones its own shape, and its own words', async () => {
        const { podCells, PODS, zoneWords } = await import('./pods');
        const zones = ['a', 'b', 'c', 'w'] as const;
        const counts = zones.map((z) => {
            const b = PODS.find((p) => p.zone === z);
            return b ? podCells(b).length : -1;
        });
        expect(counts.every((n) => n > 0)).toBe(true);
        expect(new Set(zones.map(zoneWords)).size).toBe(4);
        const { marked } = await import('./pods');
        const shape = (z: (typeof zones)[number]) => {
            let out = '';
            for (let y = -6; y <= 6; y += 1) for (const x of [-4, 0, 4]) out += marked(z, x, y, 0.5) ? 1 : 0;
            return out;
        };
        expect(new Set(zones.map(shape)).size).toBe(4);
    });
});
