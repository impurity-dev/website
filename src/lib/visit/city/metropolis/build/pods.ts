/**
 * The machines, as pods hung on the spires: each a small seed of cells with a lit heart and a
 * stalk back to the spire it grows from. What a machine is doing shows on its pod, by a state
 * the shader reads for it (`pods.fragment.wgsl`): the pod never changes shape, only light.
 * Running, it glows in its zone's colour; slow, uneasily and amber; cordoned, shuttered; out of
 * the fleet's sight, thin; dead, dark, with the last red along its edges. A section's building
 * is a door (`portals.ts`), not a pod.
 *
 * Pure: shapes in, cells out.
 */
import { CELL, Cells, Kind, type Cell } from '#lib/engine/voxels/lattice/lattice';
import { BUILDINGS as SECTION_BUILDINGS, type Zone } from '#lib/sims/topology';
import { WORKERS } from '#lib/sims/system';
import { STOREY } from '#lib/engine/voxels/facade';
import { BUILDINGS, type Building } from '#lib/visit/city/metropolis/nav/plan';
import { TOWER, TOWER_FRAME } from '#lib/visit/city/metropolis/wards/tower-town';

/** The machines that are pods: every one but the five that are doors. */
export const PODS: readonly Building[] = (() => {
    const doors = Object.values(SECTION_BUILDINGS).map((b) => b.machine);
    return BUILDINGS.filter((b) => !doors.includes(b.machine));
})();

/** The most machines the shader's table of states holds (the seed is read as `floor(seed * 64)`). */
export const POD_SLOTS = 64;

/** The table's last slot is the city's own: the control tower's rings, not a machine. */
export const SIGN_SLOT = POD_SLOTS - 1;

/** Numbers each slot holds: three vec4s, read by the shader as `slot * 3 + n`. */
export const POD_STRIDE = 12;

/** A machine's slot in the table of states the shader reads: its place among all the machines. */
export const slotOfMachine = (machine: string) => BUILDINGS.findIndex((b) => b.machine === machine);

/** Machines that can lead their group, and wear a crown when they do. */
export const CROWNED: readonly string[] = ['ledger', 'log', 'control'];

/** The shader tells the zones apart by this (`along`): a, b, c, and the west region. */
export const ZONE_CODE: Record<Zone, number> = { a: 0, b: 1 / 3, c: 2 / 3, w: 1 };

/** The zone's mark in words, for `look` and `ls`: what to tell the reader of a pod. */
export const zoneWords = (zone: Zone): string =>
    ({
        a: 'zone a: one belt round its middle',
        b: 'zone b: two belts',
        c: 'zone c: three belts',
        w: 'the west region: ribs from pole to pole'
    })[zone];

/** Does the shell cell at (x, y, z) from the pod's centre carry its zone's mark? */
export const marked = (zone: Zone, x: number, y: number, z: number, ry = 6.6): boolean => {
    const belts = { a: [0], b: [-0.4, 0.4], c: [-0.6, 0, 0.6], w: [] as number[] }[zone];
    if (belts.some((f) => Math.abs(y - f * ry) < CELL * 0.5)) return true;
    if (zone !== 'w') return false;
    const a = Math.atan2(z, x);
    const rib = (((a / (Math.PI / 2)) % 1) + 1) % 1;
    return Math.min(rib, 1 - rib) < 0.07;
};

/** The seed that tells the shader which machine's state to read. */
export const seedOfPod = (index: number) => (index + 0.5) / POD_SLOTS;

/** Where a pod hangs: a little in front of the face it grows from. */
export const podCentre = (b: Building): [number, number, number] => [b.at[0] - 3, b.at[1], b.at[2]];

/** One machine's pod. */
export const podCells = (b: Building): Cell[] => {
    const index = slotOfMachine(b.machine);
    if (index < 0 || !PODS.includes(b)) return [];
    const [cx, cy, cz] = podCentre(b);
    const [seed, zone] = [seedOfPod(index), ZONE_CODE[b.zone]];
    const cells = new Cells();
    const [rx, ry, rz] = [5, 6.6, 5.4];
    const reach = Math.ceil(Math.max(rx, ry, rz) / CELL) + 1;
    for (let i = -reach; i <= reach; i++)
        for (let j = -reach; j <= reach; j++)
            for (let k = -reach; k <= reach; k++) {
                const [x, y, z] = [i * CELL, j * CELL, k * CELL];
                // a seed pod: a little narrower below than above
                const drop = y < 0 ? 1 + (-y / ry) * 0.35 : 1;
                const d = Math.hypot(x / rx, (y / ry) * drop, z / rz);
                if (d > 1.02) continue;
                if (d > 1 - CELL / 5.2) cells.add(cx + x, cy + y, cz + z, zone, seed, Kind.Pod);
                // the zone's mark stands proud of the shell
                else if (d > 1 - CELL / 2.2 && marked(b.zone, x, y, z, ry)) cells.add(cx + x * 1.12, cy + y, cz + z * 1.12, zone, seed, Kind.Pod);
                else if (d < 0.38) cells.add(cx + x, cy + y, cz + z, zone, seed, Kind.PodCore);
            }
    // the stalk that holds it to the spire
    for (let d = rx; d <= rx + 18; d += CELL * 0.8) cells.add(cx + d, cy, cz, zone, seed, Kind.Pod);
    return cells.out;
};

/**
 * A crown, over the machine that leads its group: a short spire of cells the shader draws only
 * while its machine leads. A door's machine wears it above the door.
 */
export const crownCells = (b: Building): Cell[] => {
    if (!CROWNED.includes(b.service)) return [];
    const index = slotOfMachine(b.machine);
    const door = !PODS.includes(b);
    const [cx, cy, cz] = podCentre(b);
    const top = cy + (door ? 30 : 10);
    const cells = new Cells();
    for (let k = 0; k < 4; k++) {
        const width = k < 2 ? 1 : 0;
        for (let i = -width; i <= width; i++)
            for (let j = -width; j <= width; j++) cells.add(cx + i * CELL, top + k * CELL, cz + j * CELL, ZONE_CODE[b.zone], seedOfPod(index), Kind.Crown);
    }
    return cells.out;
};

/**
 * The tower's two rings, set round it at the top of its first and its second tier (clear of the
 * wall by a little): the shader lights `RING` segments of the first to the control plane's term
 * and of the second to its lease epoch. `along` is how far round the ring the cell is.
 */
export const ringCells = (): Cell[] => {
    const [a, b] = [TOWER.tiers[0], TOWER.tiers[1]];
    const out: Cell[] = [];
    [
        { kind: Kind.Term, storeys: a.storeys },
        { kind: Kind.Lease, storeys: a.storeys + b.storeys }
    ].forEach(({ kind, storeys }) => {
        const y = TOWER.floor + storeys * STOREY + CELL * 2;
        const [s0, s1, u0, u1] = [-a.half - 4, a.half + 4, TOWER.front - 4, TOWER.front + a.depth + 4];
        const sides: [number, number][] = [];
        for (let s = s0; s <= s1; s += CELL) sides.push([u0, s]);
        for (let u = u0 + CELL; u <= u1; u += CELL) sides.push([u, s1]);
        for (let s = s1 - CELL; s >= s0; s -= CELL) sides.push([u1, s]);
        for (let u = u1 - CELL; u > u0; u -= CELL) sides.push([u, s0]);
        const cells = new Cells();
        sides.forEach(([u, s], i) => {
            const [x, , z] = TOWER_FRAME.at([u, y, s]);
            cells.add(x, y, z, i / sides.length, seedOfPod(SIGN_SLOT), kind);
        });
        out.push(...cells.out);
    });
    return out;
};

/** Every pod, every crown, and the tower's rings. */
export const allPodCells = (): Cell[] => [...PODS.flatMap(podCells), ...BUILDINGS.flatMap(crownCells), ...ringCells()];

/**
 * A job being made on a machine: a ring round its pod, drawn by the shader up to how far the
 * work has got. Only workers are given jobs.
 */
export const moduleCells = (b: Building): Cell[] => {
    if (!WORKERS.includes(b.service as never) || !PODS.includes(b)) return [];
    const index = slotOfMachine(b.machine);
    const [cx, cy, cz] = podCentre(b);
    const cells = new Cells();
    const steps = 36;
    for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        cells.add(cx + Math.cos(a) * 9.5, cy - 1, cz + Math.sin(a) * 9.5, i / steps, seedOfPod(index), Kind.Module);
    }
    return cells.out;
};

/** What a machine's pod is told, from what the city knows of it. */
export type PodFacts = {
    up: boolean;
    slow: boolean;
    cordoned: boolean;
    /** Up, but no longer heard from by the control plane. */
    unheard: boolean;
    /** Lit by now (the arrival lights the city ward by ward). */
    lit: boolean;
    leads: boolean;
    /** Seconds since it last told the control plane it was alive. */
    sinceBeat: number;
    /** How far along the job it is making (0 for none). */
    job: number;
    /** Messages a second it is taking, lately. */
    load: number;
    /** How hot the hottest key it serves is, 0 to 1 (a cache). */
    hot: number;
    /** 1 as it takes the lead, fading to 0. */
    crowned: number;
};

/** Messages a second at which a machine counts as at its busiest. */
export const BUSY = 14;

/**
 * The twelve numbers a pod is told: power, slow, cordoned, out of sight; then whether it leads,
 * how fresh its heartbeat is (1 as it beats, fading), the job's progress, and how busy it is;
 * then how hot its hottest key is and the flash of a new crown, and two spare.
 */
export const podWanted = (m: PodFacts): number[] => [
    m.up && m.lit ? 1 : 0.04,
    m.up && m.slow ? 1 : 0,
    m.cordoned ? 1 : 0,
    m.up && m.unheard ? 1 : 0,
    m.up && m.leads ? 1 : 0,
    m.up ? Math.max(0, 1 - m.sinceBeat / 0.9) ** 2 : 0,
    m.up ? m.job : 0,
    m.up ? Math.min(1, m.load / BUSY) : 0,
    m.up ? m.hot : 0,
    m.up && m.leads ? m.crowned : 0,
    0,
    0
];

/** Segments in each of the tower's rings; past this many terms the ring starts again. */
export const RING = 24;

/** What the tower's rings are told: terms and epochs lit (as a share of the ring), a new term's flash. */
export const ringWanted = (s: { term: number; epoch: number; flash: number; led: boolean }): number[] => {
    const lit = (n: number) => (n <= 0 ? 0 : (((n - 1) % RING) + 1) / RING);
    return [lit(s.term), s.flash, lit(s.epoch), s.led ? 1 : 0, 0, 0, 0, 0, 0, 0, 0, 0];
};
