/**
 * Where the avatar can go: the landmarks of the city and the ways between them, as data. A
 * landmark is a plaza on a ward's rock or the threshold of a door; a way is made of legs, each a
 * line in 3D that is walked on the ground, along a deck, or ridden up and down on a tendril.
 * Typing a name is how you go: `route` finds the way, and `pointAt` says where you are along it.
 * Pure: nothing here draws or moves anything.
 *
 * Every ward of the east region can be walked to, every section has a door on foot, and the
 * tower can be climbed. The west region is only ever looked at.
 */
import { isSectionId, type SectionId } from '#lib/content/locations';
import { CellGrid3 } from '#lib/core/data/cell-grid';
import { CELL, Cells, Kind, type Cell } from '#lib/engine/voxels/lattice/lattice';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { WARDS, type WardId } from '#lib/sims/topology';
import { allPodCells } from '#lib/visit/city/metropolis/build/pods';
import { buildingOf, lengthOf, PLACES, placeOf, STREETS, type Street } from './plan';
import { doorMouth, portalCells } from './portals';
import { NavMesh, secondsFor as secondsAt, type Leg } from '#lib/kit/waypoints';
import { TOWNS, townPoints } from '#lib/visit/city/metropolis/wards/towns';
import { BRIDGE_LOOK, BRIDGE_STAND } from '#lib/visit/city/metropolis/wards/bridge-town';
import { CANAL_LOOK, CANAL_STAND } from '#lib/visit/city/metropolis/wards/canal-town';
import { EDGE_STAND } from '#lib/visit/city/metropolis/wards/edge-town';
import { LEDGER_STAND } from '#lib/visit/city/metropolis/wards/ledger-town';
import { MARKET_STAND } from '#lib/visit/city/metropolis/wards/market-town';
import { SERVICE_STAND } from '#lib/visit/city/metropolis/wards/service-town';
import { TOWER_STAND } from '#lib/visit/city/metropolis/wards/tower-town';
import { WEST_STAND } from '#lib/visit/city/metropolis/wards/west-town';
import { YARD_LOOK, YARD_STAND } from '#lib/visit/city/metropolis/wards/yard-town';
import { CLEAR, deckPoint } from '#lib/visit/city/metropolis/wards/streets';
import { BUILDINGS as SECTION_BUILDINGS } from '#lib/sims/topology';

/** Where the avatar's feet are on the rock, and above a deck's cells. */
export const GROUND = 5.6;
/** How high the visitor's eyes are over their feet: the world is huge on purpose. */
export const EYE_HEIGHT = 6.4;
const ABOVE_DECK = 0.75;
/** How fast it goes, in units a second. */
export const SPEED = { walk: 14, run: 28, ride: 36 } as const;

/** The wards you can walk in and out of so far. */
export const WALKABLE: readonly WardId[] = ['harbour', 'edge', 'service-row', 'cache-market', 'ledger-quarter', 'canals', 'derived-yards', 'tower', 'bridgehead'];
/** The sections, each with a door that can be reached on foot. */
const REACHABLE_DOORS: readonly SectionId[] = Object.keys(SECTION_BUILDINGS).filter(isSectionId);
/** How high up the tower its summit is. */
export const SUMMIT_HEIGHT = 190;

export type Landmark = {
    id: string;
    /** What it is called, and the other names it answers to, for typing. */
    names: string[];
    ward: WardId;
    at: Vec3Tuple;
    /** What the camera looks at while the avatar is waiting here. */
    look: Vec3Tuple;
    kind: 'plaza' | 'door' | 'summit';
    /** For a door: its section. */
    section?: SectionId;
};

/** How far out from the tower's centre the climb ends. */
const SUMMIT_RADIUS = 78;

const dist3 = (a: Vec3Tuple, b: Vec3Tuple) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// ── what is in the way (so a way can be made to go round it) ─────────────────

type Grid = CellGrid3<Vec3Tuple[]>;
const BLOCK = 3;
let grid: Grid | undefined;
const block = (n: number) => Math.floor(n / BLOCK);

/** Every cell the city has, hashed in blocks: for asking how close a point is to something. */
const solids = (): Grid => {
    if (grid) return grid;
    grid = new CellGrid3();
    const put = (c: Cell) => {
        grid!.ensure(block(c.at[0]), block(c.at[1]), block(c.at[2]), () => []).push(c.at);
    };
    // the thin tendrils that join the wards are not solid to a body: only pods, doors and towns are
    [...allPodCells(), ...portalCells()].forEach(put);
    // the wards in the street's voxel look: their buildings are solid (the decks
    // they stand on are ground: walked on, not round)
    for (const town of TOWNS)
        if (WALKABLE.includes(town.ward))
            townPoints(town)
                .filter((at) => at[1] > GROUND)
                .forEach((at) => put({ at } as Cell));
    return grid;
};

/** Whether any cell (a cube a cell wide) is within `radius` of a point. */
export const blocked = (at: Vec3Tuple, radius = 3): boolean => {
    const g = solids();
    const reach = radius + CELL / 2;
    const r = Math.ceil(reach / BLOCK);
    const [bx, by, bz] = [Math.floor(at[0] / BLOCK), Math.floor(at[1] / BLOCK), Math.floor(at[2] / BLOCK)];
    for (let i = -r; i <= r; i++)
        for (let j = -r; j <= r; j++)
            for (let k = -r; k <= r; k++) for (const c of g.get(bx + i, by + j, bz + k) ?? []) if (Math.hypot(c[0] - at[0], c[1] - at[1], c[2] - at[2]) < reach) return true;
    return false;
};

/** Whether a line of points keeps clear of everything, sampled every unit or so. */
export const clear = (points: readonly Vec3Tuple[], radius = 3): boolean => {
    for (let i = 1; i < points.length; i++) {
        const [a, b] = [points[i - 1], points[i]];
        const steps = Math.max(1, Math.ceil(dist3(a, b) / 1.2));
        for (let s = 0; s <= steps; s++) {
            const t = s / steps;
            if (blocked([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], radius)) return false;
        }
    }
    return true;
};

// ── the landmarks ────────────────────────────────────────────────────────────

const plazas = new Map<WardId, Vec3Tuple>();

/**
 * Where the visitor stands in a ward: on the rock west of its centre, at a spot clear of the
 * structures (some wards crowd the first place tried, and the search moves it a little round).
 */
export const plazaOf = (ward: WardId): Vec3Tuple => {
    const known = plazas.get(ward) ?? TOWN_STANDS[ward];
    if (known) return known;
    const [x, , z] = placeOf(ward).centre;
    let found: Vec3Tuple = [x - 24, GROUND, z - 8];
    search: for (const radius of [24, 28, 32, 36, 42, 48, 54]) {
        for (let k = 0; k < 24; k++) {
            const angle = Math.PI + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 12);
            const at: Vec3Tuple = [x + Math.cos(angle) * radius, GROUND, z + Math.sin(angle) * radius - 8];
            if (!blocked(at, 4) && !blocked([at[0], at[1] + 6, at[2]], 4)) {
                found = at;
                break search;
            }
        }
    }
    plazas.set(ward, found);
    return found;
};

const slug = (text: string) =>
    text
        .toLowerCase()
        .replace(/^the\s+/, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

/**
 * Where you look from the stand of a ward in the street's voxel look (`towns.ts`), its spire
 * gone: the harbour down its quay to the Edge and its door; the Edge from its deck north to its
 * tower, the bays on its front and the Registry's door. The Edge and Cache Market look at the middle of
 * their bays, so that all of them are in frame on a phone (`towns.test.ts`).
 */
const TOWN_LOOKS: Partial<Record<WardId, Vec3Tuple>> = {
    harbour: [-444, 30, -6],
    edge: [-428, 32, 0],
    'service-row': [-228, 40, -17],
    'cache-market': [-28, 22, 0],
    'ledger-quarter': [172, 40, -17],
    canals: CANAL_LOOK,
    'derived-yards': YARD_LOOK,
    bridgehead: BRIDGE_LOOK,
    tower: [-234, 30, 176],
    'west-bank': [572, 40, -17]
};

/** Where you stand in such a ward, where the search would not find a good place: the Edge's, on its deck. */
const TOWN_STANDS: Partial<Record<WardId, Vec3Tuple>> = {
    edge: EDGE_STAND,
    'service-row': SERVICE_STAND,
    'cache-market': MARKET_STAND,
    'ledger-quarter': LEDGER_STAND,
    canals: CANAL_STAND,
    'derived-yards': YARD_STAND,
    bridgehead: BRIDGE_STAND,
    tower: TOWER_STAND,
    'west-bank': WEST_STAND
};

const plaza = (ward: WardId): Landmark => {
    const w = WARDS.find((x) => x.id === ward)!;
    const [x, , z] = placeOf(ward).centre;
    return {
        id: `plaza:${ward}`,
        names: [ward, slug(w.name)],
        ward,
        // worked out on first use: the search for a clear spot builds the whole city's solids, too dear for the page to load
        get at() {
            return plazaOf(ward);
        },
        // up the face of the ward's spire, over the water to its north: east, along the road, is
        // the spire itself, a few paces away. A ward in the new look has its own (`TOWN_LOOKS`)
        look: TOWN_LOOKS[ward] ?? [x + 6, 60, z - 44],
        kind: 'plaza'
    };
};

/** How far in front of a door's mouth you wait. */
const BACK_FROM_DOOR = 36;

/** The threshold of a door: a landing in front of its mouth, where you wait to go in. */
export const thresholdOf = (section: SectionId): Vec3Tuple => {
    const [x, y, z] = doorMouth(section);
    // far enough back that the whole door is in view: the largest is some forty units across
    return [x - BACK_FROM_DOOR, y - 10, z];
};

const door = (section: SectionId): Landmark => {
    const { machine, name } = SECTION_BUILDINGS[section];
    const bay = buildingOf(machine);
    return {
        id: `door:${section}`,
        names: [section, slug(name)],
        ward: bay.ward,
        at: thresholdOf(section),
        look: doorMouth(section),
        kind: 'door',
        section
    };
};

/**
 * The top of the climb: a ledge high on the tower's city side, its back to the stone, looking out
 * over the road that was opened to get there.
 */
const summit = (): Landmark => {
    const [x, , z] = placeOf('tower').centre;
    const road = placeOf('cache-market').centre;
    return {
        id: 'summit:tower',
        names: ['summit', 'top'],
        ward: 'tower',
        at: [x + SUMMIT_RADIUS, SUMMIT_HEIGHT, z],
        look: [road[0], 40, road[2]],
        kind: 'summit'
    };
};

export const LANDMARKS: readonly Landmark[] = [...PLACES.map((p) => plaza(p.id)), ...REACHABLE_DOORS.map(door), summit()];

export const landmark = (id: string) => LANDMARKS.find((l) => l.id === id)!;

/** The landmark a name means, if any: a ward, a door's section, or its building. */
export const findLandmark = (text: string): Landmark | undefined => {
    const want = slug(text);
    return LANDMARKS.find((l) => l.names.includes(want));
};

/** Every name you can type after `go` (for Tab). */
export const landmarkNames = (): string[] => LANDMARKS.filter(onFoot).map((l) => l.names[0]);

/** Whether a landmark can be walked to (the west region's plaza cannot). */
export const onFoot = (l: Landmark) => WALKABLE.includes(l.ward);

const lerp = (a: Vec3Tuple, b: Vec3Tuple, t: number): Vec3Tuple => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// ── the ways ─────────────────────────────────────────────────────────────────

const streetBetween = (a: WardId, b: WardId) => STREETS.find((s) => (s.from === a && s.to === b) || (s.from === b && s.to === a))!;

/** The deck of a street from one ward's end to the other's, as points to walk (feet height). */
const deckLine = (street: Street, from: WardId, head = CLEAR + 6): Vec3Tuple[] => {
    const total = lengthOf(street.path);
    const points: Vec3Tuple[] = [];
    for (let d = head; d <= total - head; d += 6) {
        const { at } = deckPoint(street, d);
        points.push([at[0], at[1] + ABOVE_DECK, at[2]]);
    }
    const { at: last } = deckPoint(street, total - head);
    points.push([last[0], last[1] + ABOVE_DECK, last[2]]);
    return street.from === from ? points : points.reverse();
};

/**
 * From the plaza up (or down) to a deck: a ride on a tendril round the ward's spire, on the
 * side that clears everything, at the radius that clears it.
 */
const rideTo = (ward: WardId, head: Vec3Tuple): Vec3Tuple[] => {
    const [cx, , cz] = placeOf(ward).centre;
    const start = plazaOf(ward);
    // a stand out on a deck (`TOWN_STANDS`) may also keep to its own distance from the centre at
    // first, instead of being drawn in to the spire's radius, and only then swing out
    const own = Math.max(24, Math.hypot(start[0] - cx, start[2] - cz));
    const starts = TOWN_STANDS[ward] && own > 24 ? [24, 32, 40, own] : [24];
    const [a0, a1] = [Math.atan2(start[2] - cz, start[0] - cx), Math.atan2(head[2] - cz, head[0] - cx)];
    let best: { line: Vec3Tuple[]; score: number } | undefined;
    for (const [radius, r0] of [44, 52, 60, 70, 82, 96, 112, 130, 150].flatMap((r) => starts.map((s) => [r, s] as const))) {
        for (const side of [1, -1]) {
            // the sweep from the plaza's side of the spire to the deck's, the long way or the short
            let sweep = a1 - a0;
            while (sweep * side < 0) sweep += side * Math.PI * 2;
            if (Math.abs(sweep) > Math.PI * 1.9) continue;
            const line: Vec3Tuple[] = [start];
            const steps = 18;
            for (let i = 1; i <= steps; i++) {
                const t = i / steps;
                const eased = t * t * (3 - 2 * t);
                const angle = a0 + sweep * t;
                const r = r0 + (Math.max(radius, r0) - r0) * Math.min(1, t * 4);
                line.push([cx + Math.cos(angle) * r, start[1] + (head[1] - start[1]) * eased, cz + Math.sin(angle) * r]);
            }
            line.push(head);
            const score = clear(line, 3.2) ? -lengthOfLine(line) : -1e6 - lengthOfLine(line);
            if (!best || score > best.score) best = { line, score };
        }
    }
    return best!.line;
};

const lengthOfLine = (points: readonly Vec3Tuple[]) => points.slice(1).reduce((n, p, i) => n + dist3(p, points[i]), 0);

/** A walk on the ground that goes round what is in the way, if it must. */
const groundWalk = (a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple[] => {
    const straight = [a, b];
    if (clear(straight, 2.4)) return straight;
    const mid = lerp(a, b, 0.5);
    const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
    const norm = Math.hypot(dx, dz) || 1;
    for (const off of [10, -10, 18, -18, 28, -28]) {
        const via: Vec3Tuple = [mid[0] - (dz / norm) * off, mid[1], mid[2] + (dx / norm) * off];
        if (clear([a, via, b], 2.4)) return [a, via, b];
    }
    return straight;
};

/**
 * The climb: a tendril that winds up round the tower from its plaza to the summit, at the
 * first radius that clears everything on the way.
 */
const climb = (from: Vec3Tuple, to: Vec3Tuple): Vec3Tuple[] => {
    const [cx, , cz] = placeOf('tower').centre;
    const a0 = Math.atan2(from[2] - cz, from[0] - cx);
    const a1 = Math.atan2(to[2] - cz, to[0] - cx);
    const r0 = Math.hypot(from[0] - cx, from[2] - cz);
    const r1 = Math.hypot(to[0] - cx, to[2] - cz);
    let best: Vec3Tuple[] | undefined;
    for (const radius of [60, 70, 78, 86, 96, 110, 126]) {
        for (const side of [1, -1]) {
            // once round the tower, and on to the summit's side of it
            let sweep = a1 - a0;
            while (sweep * side < Math.PI) sweep += side * Math.PI * 2;
            const line: Vec3Tuple[] = [from];
            const steps = 48;
            for (let i = 1; i < steps; i++) {
                const t = i / steps;
                const out = Math.min(1, t * 5);
                const home = Math.max(0, t * 5 - 4);
                const r = r0 + (radius - r0) * out + (r1 - radius) * home;
                const angle = a0 + sweep * t;
                line.push([cx + Math.cos(angle) * r, from[1] + (to[1] - from[1]) * t, cz + Math.sin(angle) * r]);
            }
            line.push(to);
            best ??= line;
            if (clear(line, 2.4)) return line;
        }
    }
    return best!;
};

/**
 * Up to a door's threshold: out from the plaza over the ground to the edge of the rock, clear of
 * the pods that hang there, and then up and across on a tendril.
 */
const doorRide = (from: Vec3Tuple, to: Vec3Tuple): Vec3Tuple[] => {
    let best: Vec3Tuple[] | undefined;
    // a low door is arced up to, over a deck's kerb, only if no flatter way is clear
    for (const rises of [
        [0.15, 0.4, 0.7],
        [1.5, 2.5, 3.5]
    ])
        for (const out of [0, 8, 14, 20, 26, 32]) {
            const edge: Vec3Tuple = [from[0] - out, GROUND, from[2] + (to[2] - from[2]) * 0.4];
            for (const rise of rises) {
                const via: Vec3Tuple = [edge[0] + (to[0] - edge[0]) * 0.5, GROUND + (to[1] - GROUND) * rise, edge[2] + (to[2] - edge[2]) * 0.5];
                const line = out === 0 ? [from, via, to] : [from, edge, via, to];
                best ??= line;
                if (clear(line, 2.4)) return line;
            }
        }
    // a stand out past the end of a ward's works, with the works between it and the door (the
    // Bridgehead's, by its pylon): out and round first, and only then up and across
    for (const away of [60, 80, 100]) {
        const [a, b]: Vec3Tuple[] = [
            [from[0] + 30, from[1], from[2] - 20],
            [from[0] + 30, from[1], from[2] - away]
        ];
        for (const rise of [0.15, 0.4, 0.7]) {
            const via: Vec3Tuple = [b[0] + (to[0] - b[0]) * 0.5, GROUND + (to[1] - GROUND) * rise, b[2] + (to[2] - b[2]) * 0.5];
            const line = [from, a, b, via, to];
            if (clear(line, 2.4)) return line;
        }
    }
    return best!;
};

export type Link = { from: string; to: string; legs: Leg[] };

/** A link whose legs are worked out when first asked for: the mesh only needs its ends, and the legs search the whole city for what is in the way. */
const link = (from: string, to: string, make: () => Leg[]): Link => {
    let legs: Leg[] | undefined;
    return {
        from,
        to,
        get legs() {
            return (legs ??= make());
        }
    };
};

const links = (): Link[] => {
    const out: Link[] = [];
    // the harbour to Edge, and Service Row to the tower: a low walkway
    for (const [a, b] of [
        ['harbour', 'edge'],
        ['service-row', 'tower']
    ] as const) {
        out.push(
            link(`plaza:${a}`, `plaza:${b}`, () => {
                const line = deckLine(streetBetween(a, b), a);
                const [h, e] = [plazaOf(a), plazaOf(b)];
                return [
                    { kind: 'walk', points: groundWalk(h, line[0]) },
                    { kind: 'deck', points: line },
                    { kind: 'walk', points: groundWalk(line.at(-1)!, e) }
                ];
            })
        );
    }
    // the rest of the road, and the street out to Bridgehead: up a tendril round the first ward's
    // spire, along the deck, and down to the second's plaza
    for (const [a, b] of [
        ['edge', 'service-row'],
        ['service-row', 'cache-market'],
        ['cache-market', 'ledger-quarter'],
        ['ledger-quarter', 'canals'],
        ['canals', 'derived-yards'],
        ['canals', 'bridgehead']
    ] as const) {
        out.push(
            link(`plaza:${a}`, `plaza:${b}`, () => {
                const high = streetBetween(a, b);
                // the deck's ends are brought in from the wards a little further each time, if the
                // tendrils to them would otherwise brush a spire
                let chosen: { line: Vec3Tuple[]; up: Vec3Tuple[]; down: Vec3Tuple[] } | undefined;
                for (const head of [CLEAR + 6, CLEAR + 18, CLEAR + 30, CLEAR + 44]) {
                    const line = deckLine(high, a, head);
                    const up = rideTo(a, line[0]);
                    const down = rideTo(b, line.at(-1)!);
                    chosen ??= { line, up, down };
                    if (clear(up, 2.4) && clear(down, 2.4)) {
                        chosen = { line, up, down };
                        break;
                    }
                }
                const { line, up, down } = chosen!;
                return [
                    { kind: 'ride', points: up },
                    { kind: 'deck', points: line },
                    { kind: 'ride', points: [...down].reverse() }
                ];
            })
        );
    }
    // the climb
    out.push(link('plaza:tower', 'summit:tower', () => [{ kind: 'ride', points: climb(plazaOf('tower'), landmark('summit:tower').at) }]));
    // a door: a ride from the plaza to its threshold
    for (const section of REACHABLE_DOORS) {
        const d = door(section);
        out.push(link(`plaza:${d.ward}`, d.id, () => [{ kind: 'ride', points: doorRide(plazaOf(d.ward), d.at) }]));
    }
    return out;
};

/**
 * The ways that are shut until a puzzle opens them: each rises out of the water when its chapter
 * is solved (`terrain.ts`), so it is not drawn as a street or a tendril of its own.
 */
export const WAYS = [
    { id: 'causeway', from: 'plaza:harbour', to: 'plaza:edge' },
    { id: 'lift', from: 'plaza:edge', to: 'plaza:service-row' },
    { id: 'gateway', from: 'plaza:service-row', to: 'plaza:cache-market' },
    { id: 'ledger', from: 'plaza:cache-market', to: 'plaza:ledger-quarter' },
    { id: 'canal', from: 'plaza:ledger-quarter', to: 'plaza:canals' },
    { id: 'yards', from: 'plaza:canals', to: 'plaza:derived-yards' },
    { id: 'keyway', from: 'plaza:service-row', to: 'plaza:tower' }
] as const satisfies readonly { id: string; from: string; to: string }[];

/** A shut way, by its id. */
export type CityWay = (typeof WAYS)[number]['id'];

/** Each way's id, in order. */
export const CITY_WAYS: readonly CityWay[] = WAYS.map((w) => w.id);

/** The way whose link joins these two landmarks (either order), if it is one of the shut ways. */
export const wayBetween = (a: string, b: string) => WAYS.find((w) => (w.from === a && w.to === b) || (w.from === b && w.to === a));

let memo: Link[] | undefined;
export const LINKS = (): Link[] => (memo ??= links());
/** The ways, worked out elsewhere (a worker): the same as `links()` would give, without the wait. */
export const primeLinks = (known: Link[]) => void (memo ??= known);

/** Every leg, for drawing. */
export const allLegs = (): Leg[] => LINKS().flatMap((l) => l.legs);

let meshed: NavMesh | undefined;
/** The waypoint mesh of the city's ways (`mesh.ts`), made once from `LINKS()`. */
export const mesh = (): NavMesh => (meshed ??= new NavMesh({ links: LINKS() }));

/** The landmarks a route passes through, first to last, or nothing if there is no way. */
export const hops = (from: string, to: string): string[] | undefined => mesh().itinerary(from, to);

/** The legs from one landmark to another along the fewest of them, or nothing if there is no way. */
export const route = (from: string, to: string): Leg[] | undefined => {
    const path = mesh().itinerary(from, to);
    return (
        path &&
        mesh()
            .hopsAlong(path)
            .flatMap((h) => h.legs)
    );
};

/** How long a route takes, in seconds, at a pace. */
export const secondsFor = (legs: readonly Leg[], running = false) => secondsAt(legs, SPEED, running);

// ── how it looks: the ways the avatar goes, drawn lightly ────────────────────

/** Cells that mark the rides, the landings and the plazas, so you can see where you can go. */
export const navCells = (): Cell[] => {
    const cells = new Cells();
    for (const link of LINKS()) {
        if (wayBetween(link.from, link.to)) continue;
        for (const leg of link.legs) {
            if (leg.kind !== 'ride') continue;
            // a thin tendril of light under the ride
            for (let i = 1; i < leg.points.length; i++) {
                const [a, b] = [leg.points[i - 1], leg.points[i]];
                const steps = Math.ceil(dist3(a, b) / (CELL * 0.9));
                for (let s = 0; s <= steps; s++) {
                    const p = lerp(a, b, s / steps);
                    cells.add(p[0], p[1] - 1.5, p[2], s / steps, 0.5, Kind.Road);
                }
            }
        }
    }
    // a pad at every landmark: a ring of cells, so you can see where to go
    for (const l of LANDMARKS.filter(onFoot)) {
        const [x, y, z] = l.at;
        for (let i = -2; i <= 2; i++)
            for (let j = -2; j <= 2; j++) {
                if (Math.hypot(i, j) > 2.4) continue;
                cells.add(x + i * CELL, y - 1.4, z + j * CELL, 0.5, 0.5, Kind.Road);
            }
    }
    return cells.out;
};
