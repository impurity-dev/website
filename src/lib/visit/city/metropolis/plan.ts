/**
 * Where the city's wards, buildings and streets are in the world: pure numbers
 * made from `topology`, so what is drawn can never disagree with what the system is.
 *
 * The main road runs west to east, the way a request travels: harbour, edge, service row,
 * cache market, ledger quarter. The tower stands north of the service row, the canals and
 * the derived yards south of the ledger quarter, and the other region across the water in
 * the far east.
 */
import { Registry } from '#lib/core/registry';
import type { Vec3Tuple } from '#lib/engine/shared/math';
import { LINKS, neighbours, MACHINES, SERVICES, WALKS, WARDS, service, type StateMachine, type StateMachineId, type Ward, type WardId, type Zone } from '#lib/sims/topology';

/** Distance between ward centres: megaliths with open sea between them. */
export const PITCH = { x: 200, z: 176 } as const;
/** The ground a megalith and its rock take: the shore circle's box. */
export const WARD = { width: 88, depth: 88 } as const;
/** The grid column that sits at x = 0: the cache market, in the middle of the road. */
const ORIGIN_COLUMN = 3;
/** The grid row that sits at z = 0: the main road. */
const ORIGIN_ROW = 1;

/** Each megalith stands on a square of this half-width; its machines are bays in its west face. */
export const MEGALITH = { half: 28, shore: 38 } as const;
/** The tower's bays stand this far in front of its centre (a little further than the other wards'). */
export const TOWER_FACE = 34;
/** How far in front of its centre a ward's bays stand. */
export const faceOf = (ward: WardId) => (ward === 'tower' ? TOWER_FACE : MEGALITH.half);
/** How high each ward's megalith rises. The tower is colossal; the rest merely vast. */
export const HEIGHTS: Record<WardId, number> = {
    harbour: 26,
    edge: 150,
    'service-row': 190,
    'cache-market': 118,
    'ledger-quarter': 250,
    canals: 132,
    'derived-yards': 172,
    tower: 440,
    bridgehead: 160,
    'west-bank': 132
};

/** A machine's bay on the face of its ward's megalith. */
export const BAY = { size: 13, firstRow: 22, rowStep: 19 } as const;
/** Where each failure domain sits across the face, north to south. */
const ZONE_Z: Record<Zone, number> = { a: -17, b: 0, c: 17, w: 0 };

export type WardPlace = Ward & {
    /** Centre on the water. */
    centre: Vec3Tuple;
    height: number;
};

export const wardPlace = (ward: Ward): WardPlace => ({
    ...ward,
    centre: [(ward.at[0] - ORIGIN_COLUMN) * PITCH.x, 0, (ORIGIN_ROW - ward.at[1]) * PITCH.z],
    height: HEIGHTS[ward.id]
});

export const PLACES: readonly WardPlace[] = WARDS.map(wardPlace);
export const placeOf = (id: WardId): WardPlace => PLACES.find((p) => p.id === id)!;

/** A machine's bay: a lit panel set into the west face of its ward's megalith. */
export type Building = {
    machine: StateMachineId;
    service: string;
    zone: Zone;
    ward: WardId;
    /** Centre of the bay on the face. */
    at: Vec3Tuple;
    /** Its height: also its width. */
    height: number;
    size: number;
    /** How many rows the ward's face holds. */
    rows: number;
};

/** The rows on a ward's face: one per service, or per shard of a service that has them. */
const rowIndex = (m: StateMachine, rows: { service: string; shard?: number }[]) => rows.findIndex((r) => r.service === m.service && r.shard === m.shard);

export const BUILDINGS: readonly Building[] = PLACES.flatMap((ward) => {
    const here = MACHINES.filter((m) => m.ward === ward.id);
    const rows: { service: string; shard?: number }[] = [];
    for (const s of SERVICES.filter((s) => s.ward === ward.id))
        for (let shard = 0; shard < (s.shards ?? 1); shard++) rows.push({ service: s.id, shard: s.shards ? shard : undefined });
    return here.map((m): Building => {
        const row = rowIndex(m, rows);
        return {
            machine: m.id,
            service: m.service,
            zone: m.zone,
            ward: ward.id,
            at: [ward.centre[0] - faceOf(ward.id) - 0.4, BAY.firstRow + row * BAY.rowStep, ward.centre[2] + ZONE_Z[m.zone]],
            height: BAY.size,
            size: BAY.size,
            rows: rows.length
        };
    });
});

export const buildingOf = (machine: StateMachineId) => BUILDINGS.find((b) => b.machine === machine)!;

/**
 * The way a street runs between two wards: straight from one megalith to the other, over
 * the water. (A grid's corners would land in another ward.)
 */
export const route = (from: WardId, to: WardId): Vec3Tuple[] => [placeOf(from).centre, placeOf(to).centre];

export type Street = {
    from: WardId;
    to: WardId;
    /** Which service-to-service links it carries. */
    carries: { from: string; to: string }[];
    kind: 'street' | 'canal' | 'outbox' | 'bridge' | 'walk';
    path: Vec3Tuple[];
};

/** The streets of the city: one for each pair of wards that a link or a walk joins. */
export const STREETS: readonly Street[] = (() => {
    const out = new Registry<Street>({ what: 'street' });
    const key = (a: WardId, b: WardId) => [a, b].sort().join('|');
    for (const link of LINKS) {
        const [from, to] = [service(link.from).ward, service(link.to).ward];
        if (from === to) continue;
        const k = key(from, to);
        const street = out.find(k);
        if (street) street.carries.push({ from: link.from, to: link.to });
        else
            out.add(k, {
                from,
                to,
                carries: [{ from: link.from, to: link.to }],
                kind: link.kind,
                path: route(from, to)
            });
    }
    for (const walk of WALKS) {
        const [from, to] = walk.between;
        if (!out.has(key(from, to))) out.add(key(from, to), { from, to, carries: [], kind: 'walk', path: route(from, to) });
    }
    return [...out.values()];
})();

/** Length of a path. */
export const lengthOf = (path: readonly Vec3Tuple[]) => path.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - path[i][0], p[2] - path[i][2]), 0);

/** The point `d` along a path. */
export const along = (path: readonly Vec3Tuple[], d: number): Vec3Tuple => {
    let left = d;
    for (let i = 1; i < path.length; i++) {
        const leg = Math.hypot(path[i][0] - path[i - 1][0], path[i][2] - path[i - 1][2]);
        if (left <= leg || i === path.length - 1) {
            const t = leg ? Math.min(1, left / leg) : 0;
            return [path[i - 1][0] + (path[i][0] - path[i - 1][0]) * t, 0, path[i - 1][2] + (path[i][2] - path[i - 1][2]) * t];
        }
        left -= leg;
    }
    return path[path.length - 1];
};

/** The ward whose centre is nearest a point. */
export const nearestWard = (at: readonly number[]): WardId =>
    PLACES.reduce((best, p) => (Math.hypot(p.centre[0] - at[0], p.centre[2] - at[2]) < Math.hypot(best.centre[0] - at[0], best.centre[2] - at[2]) ? p : best)).id;

export { neighbours };
