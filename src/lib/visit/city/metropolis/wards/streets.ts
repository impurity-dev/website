/**
 * The ways between wards, as lattice: a road is a deck of cells with light along its rails, a
 * canal a pipe, a bridge a broad span. They hang over the water at the height of their kind and
 * meander a little, so they read as grown between the spires. One skin each, so a street with an
 * end gone, or a bridge that is cut, can go dark on its own. Pure: shapes in, cells out.
 */
import { CELL, Cells, Kind, type Cell } from '#lib/engine/voxels/lattice/lattice';
import { along, lengthOf, PLACES, type Street } from '#lib/visit/city/metropolis/nav/plan';

/** Height of each kind of crossing above the water. */
export const SKYWAY: Record<Street['kind'], number> = {
    street: 96,
    canal: 70,
    outbox: 70,
    bridge: 104,
    walk: 10
};

/** How far from a ward's centre a way begins: its spire is there. */
export const CLEAR = 30;

const kindOf = (street: Street) => (street.kind === 'bridge' ? Kind.Span : street.kind === 'canal' || street.kind === 'outbox' ? Kind.Canal : Kind.Road);

/** A street's seed: the same for the whole of it, so it moves as one. */
const seedOfStreet = (street: Street) => {
    let h = 0;
    for (const ch of `${street.from}|${street.to}`) h = (h * 31 + ch.charCodeAt(0)) % 1000;
    return h / 1000;
};

/**
 * Where the deck of a street is, `d` along it from its first ward: the middle of the deck and
 * which way is across it. The cells are made from this, and so is the way an avatar walks it.
 */
export const deckPoint = (street: Street, d: number) => {
    const total = lengthOf(street.path);
    const seed = seedOfStreet(street);
    const [x, , z] = along(street.path, d);
    const next = along(street.path, Math.min(total, d + CELL));
    const angle = Math.atan2(next[2] - z, next[0] - x);
    const [nx, nz] = [-Math.sin(angle), Math.cos(angle)];
    const t = d / total;
    // grown, not drawn: a slow sideways meander and a gentle rise and fall
    const meander = Math.sin(t * Math.PI * 4 + seed * 6.28) * CELL * 2.2 * Math.sin(t * Math.PI);
    const rise = Math.sin(t * Math.PI * 3 + seed * 3) * CELL * 1.6;
    return {
        at: [x + nx * meander, SKYWAY[street.kind] + rise, z + nz * meander] as [number, number, number],
        across: [nx, nz] as [number, number],
        t
    };
};

export const streetCells = (street: Street): Cell[] => {
    const total = lengthOf(street.path);
    const [kind, seed] = [kindOf(street), seedOfStreet(street)];
    const cells = new Cells();
    for (let d = 0; d <= total; d += CELL * 0.8) {
        const [x, , z] = along(street.path, d);
        if (PLACES.some((w) => Math.hypot(x - w.centre[0], z - w.centre[2]) < CLEAR)) continue;
        const {
            at: [cx, cy, cz],
            across: [nx, nz],
            t
        } = deckPoint(street, d);
        const half = street.kind === 'walk' ? 1 : street.kind === 'bridge' ? 3 : 2;
        if (kind === Kind.Canal) {
            // a pipe: a ring of cells round its axis
            for (let a = 0; a < 8; a++) {
                const r = CELL * 1.8;
                const theta = (a / 8) * Math.PI * 2;
                cells.add(cx + nx * Math.cos(theta) * r, cy + Math.sin(theta) * r, cz + nz * Math.cos(theta) * r, t, seed, kind);
            }
        } else {
            // a deck, with a rail along each edge every few cells
            for (let w = -half; w <= half; w++) {
                cells.add(cx + nx * w * CELL, cy, cz + nz * w * CELL, t, seed, kind);
            }
            for (const side of [-1, 1]) cells.add(cx + nx * side * (half + 1) * CELL, cy + CELL, cz + nz * side * (half + 1) * CELL, t, seed, kind);
        }
    }
    return cells.out;
};

/** Messages a second at which a street counts as at its busiest. */
export const BUSIEST = 12;

/**
 * How bright a way is: dark when it has lost an end or is cut, and otherwise dim when nothing
 * is using it and full when the traffic is at its heaviest.
 */
export const wayPower = (m: { alive: boolean; cut: boolean; rate: number }) => (!m.alive || m.cut ? 0.04 : 0.3 + 0.7 * Math.min(1, m.rate / BUSIEST));

/** How hot the pulses on a way run: with the traffic, and flaring when it is being refused. */
export const pulseHeat = (m: { rate: number; failures: number; lag: number; hot?: number }) =>
    Math.min(1, (m.rate / BUSIEST) * 0.7 + Math.min(0.6, m.failures * 0.25) + Math.min(0.5, m.lag / 600) + (m.hot ?? 0) * 0.5);

/** How far apart the pulses of a way stand: a whole number of cells. */
const PULSE_SPACING = CELL * 3;

/** The pulses that run above a way, from where it starts to where it ends. */
export const pulseCells = (street: Street): Cell[] => {
    const total = lengthOf(street.path);
    const height = SKYWAY[street.kind] + (street.kind === 'walk' ? 2 : 3.6);
    const [kind, seed] = [kindOf(street), seedOfStreet(street)];
    const cells = new Cells();
    for (let d = 0; d <= total; d += PULSE_SPACING) {
        const [x, , z] = along(street.path, d);
        if (PLACES.some((w) => Math.hypot(x - w.centre[0], z - w.centre[2]) < CLEAR)) continue;
        cells.add(x, height, z, d / total, seed, kind);
    }
    return cells.out;
};

/**
 * How bright the pulses of a way burn: out with the way, hotter with its traffic, and throbbing
 * where the signal the visitor is listening to runs.
 */
export const pulsePower = (m: { alive: boolean; heat: number; signalled: boolean; time: number }) => (m.signalled ? 8 + 4 * Math.sin(m.time * 6) : m.alive ? 3 + 4 * m.heat : 0.03);
