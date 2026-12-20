/**
 * What goes about the city: cars along the roads between its wards (up on their decks), and
 * boats on the open water round it (ferries lit from end to end, barges, small craft with a
 * lamp). Pure.
 */
import { rng } from '#lib/core/data/rng';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { CELL } from '#lib/engine/voxels/lattice/lattice';
import type { Mover, Part } from '#lib/engine/voxels/figures/movers';
import { Material } from '#lib/engine/voxels/town';
import { siteAxis, STREET_SITE } from '#lib/kit/atlas';
import { lengthOf, type Street } from '#lib/visit/city/metropolis/nav/plan';
import { CLEAR, deckPoint } from '#lib/visit/city/metropolis/wards/streets';

/** A car seen from far off: a body, and lamps big enough to be seen across the water. */
const CAR: readonly Part[] = [
    { at: [0, 1, 0], size: [6, 1.6, 3], material: Material.Awning },
    { at: [3.1, 1, 0], size: [0.8, 1.1, 2.6], material: Material.Screen },
    { at: [-3.1, 1.1, 0], size: [0.8, 0.9, 2.6], material: Material.TailLight }
];

/** How far apart the cars on a road are, and how far each way's lane is from the road's middle. */
const SPACING = 38;
const LANE = CELL * 1.6;

/** Cars both ways along each road of `streets` (those that are roads or the bridge). */
export const roadCars = (streets: readonly Street[]): Mover[] => {
    const random = rng(53);
    return streets
        .filter((street) => street.kind === 'street')
        .flatMap((street) => {
            const total = lengthOf(street.path);
            const [from, to] = [CLEAR + 4, total - CLEAR - 4];
            if (to - from < 20) return [];
            return ([1, -1] as const).flatMap((way) => {
                const points: Vec3Tuple[] = [];
                for (let d = from; d <= to; d += 8) {
                    const {
                        at: [x, y, z],
                        across: [nx, nz]
                    } = deckPoint(street, d);
                    points.push([x + nx * LANE * way, y + CELL * 0.6, z + nz * LANE * way]);
                }
                if (way < 0) points.reverse();
                const speed = 12 + random() * 8;
                const cars = Math.max(1, Math.floor((to - from) / SPACING));
                return Array.from({ length: cars }, (_, i) => ({
                    way: points,
                    speed,
                    from: ((i + random() * 0.6) / cars) * (to - from),
                    seed: random(),
                    parts: CAR
                }));
            });
        });
};

/** How high the open sea lies: under the town's ground and the city's feet. */
export const WATER = -0.6;

/** The wake behind a boat: thinning strips of broken water. */
const wake = (long: number, wide: number): Part[] =>
    [1, 2, 3].map((k) => ({
        at: [-long * (0.5 + k * 0.42), 0.1, 0],
        size: [long * 0.34, 0.12, wide * (1 - k * 0.22)],
        material: Material.Paint
    }));

const FERRY: readonly Part[] = [
    { at: [0, 1.8, 0], size: [34, 3.2, 10], material: Material.Metal },
    { at: [19, 1.8, 0], size: [5, 3.2, 6], material: Material.Metal },
    ...[-10, -4, 2, 8].map((ahead): Part => ({
        at: [ahead, 5, 0],
        size: [4.2, 2.4, 8.4],
        material: Material.Warm
    })),
    { at: [-1, 6.8, 0], size: [27, 1, 9], material: Material.Roof },
    { at: [6, 9.2, 0], size: [5, 3.6, 5], material: Material.Cool },
    { at: [-9, 10, 0], size: [1.4, 5, 1.4], material: Material.TailLight },
    ...wake(34, 9)
];

const BARGE: readonly Part[] = [
    { at: [0, 1.4, 0], size: [30, 2.4, 11], material: Material.Trim },
    ...[-8, 0, 8].map((ahead): Part => ({
        at: [ahead, 4.4, 0],
        size: [7, 3.4, 8],
        material: Material.Awning
    })),
    { at: [-13, 5.5, 0], size: [3, 5, 6], material: Material.Warm },
    ...wake(30, 9)
];

const SKIFF: readonly Part[] = [
    { at: [0, 1, 0], size: [9, 1.6, 4], material: Material.Metal },
    { at: [-1.5, 2.6, 0], size: [3, 1.6, 3], material: Material.Glass },
    { at: [3.5, 3, 0], size: [1.3, 1.3, 1.3], material: Material.Screen },
    ...wake(9, 3.4)
];

/** A point of the water by where the street stands: `along` its way (under 0 toward the city), `across` it. */
const water = (along: number, across: number): Vec3Tuple => {
    const [ax, az] = siteAxis(STREET_SITE);
    const [x, , z] = STREET_SITE.origin;
    return [x + ax * along - az * across, WATER, z + az * along + ax * across];
};

/**
 * The lanes boats keep to, all on open water: three between the quay of the town on the way in
 * and the city, one north of the causeway past the harbour's front and one south of it.
 */
export const LANES: readonly (readonly Vec3Tuple[])[] = [
    [water(-250, 170), water(-250, 1500)],
    [water(-370, 1500), water(-370, 170)],
    [water(-500, 180), water(-500, 1400)],
    [
        [-760, WATER, 130],
        [-760, WATER, 370]
    ],
    [
        [-870, WATER, -90],
        [-870, WATER, -640]
    ]
];

export const boats = (): Mover[] => {
    const random = rng(61);
    const fleet = [FERRY, SKIFF, BARGE, SKIFF];
    return LANES.flatMap((way, lane) => {
        const count = lane < 3 ? 5 : 3;
        const long = lengthOf(way);
        const speed = 5 + random() * 5;
        return Array.from({ length: count }, (_, i) => ({
            way,
            speed,
            from: ((i + random() * 0.5) / count) * long,
            seed: random(),
            parts: fleet[(i + lane) % fleet.length],
            // they ride the swell
            bob: 0.35
        }));
    });
};

// ── barges of the log: one for each partition, and one for each dead letter ──────────────

/** Most dead letters that are drawn, each a moored barge. */
export const ASIDE = 4;
/** How fast a partition's barge goes with nothing behind it, in units a second. */
export const BARGE_SPEED = 9;

/** A barge's boxes with its lamp last: warm while it moves, red when it is stuck or set aside. */
const barge = (red: boolean): readonly Part[] => [
    ...BARGE.slice(0, 5),
    { at: [-13, 11, 0], size: [3.4, 3.4, 3.4], material: red ? Material.TailLight : Material.Warm },
    ...BARGE.slice(5)
];
const [BARGE_OK, BARGE_RED] = [barge(false), barge(true)];

/** The ways barges keep to: the canals and the outbox, up on their decks beside the road's lane. */
export const bargeWays = (streets: readonly Street[]): Vec3Tuple[][] =>
    streets
        .filter((s) => s.kind === 'canal' || s.kind === 'outbox')
        .map((street) => {
            const total = lengthOf(street.path);
            const points: Vec3Tuple[] = [];
            for (let d = CLEAR + 4; d <= total - CLEAR - 4; d += 8) {
                const {
                    at: [x, y, z],
                    across: [nx, nz]
                } = deckPoint(street, d);
                points.push([x + nx * LANE, y + CELL * 0.6, z + nz * LANE]);
            }
            return points;
        })
        .filter((points) => points.length > 3);

export type BargeFleetProps = {
    ways: readonly (readonly Vec3Tuple[])[];
    partitions: number;
};

/**
 * The log's barges on the canals: one for each partition, slowing as its readers fall behind and
 * standing still with a red lamp when it is stuck, and one moored for each record set aside as a
 * dead letter (never more than `ASIDE`). The fleet only reads what it is told: it moves its own
 * movers, which the swarm draws.
 */
export class BargeFleet {
    readonly movers: Mover[];
    private readonly partitions: number;

    constructor(props: BargeFleetProps) {
        const { ways, partitions } = props;
        this.partitions = partitions;
        const random = rng(71);
        const make = (way: readonly Vec3Tuple[], at: number, parts: readonly Part[]): Mover => ({
            way,
            speed: 0,
            from: at * lengthOf(way),
            seed: random(),
            parts
        });
        const at = (i: number) => ways[i % ways.length];
        this.movers = [
            ...Array.from({ length: partitions }, (_, p) => make(at(p), (p + 0.5) / (partitions + 1), BARGE_OK)),
            ...Array.from({ length: ASIDE }, (_, k) => make(at(k + 1), 0.15 + 0.2 * k, BARGE_RED))
        ];
    }

    /** Whether a mover is one of the set-aside ones that is not wanted now. */
    hidden = (aside: number) => (mover: Mover) => {
        const i = this.movers.indexOf(mover);
        return i >= this.partitions && i - this.partitions >= aside;
    };

    /** Go on by `dt` seconds, given how each partition is and how many letters are set aside. */
    step = (dt: number, partitions: readonly { depth: number; stuck: boolean }[], stuckAt = 8) => {
        partitions.forEach(({ depth, stuck }, p) => {
            const mover = this.movers[p];
            if (!mover) return;
            const speed = stuck ? 0 : BARGE_SPEED * Math.max(0.25, 1 - depth / stuckAt);
            mover.from += speed * dt;
            mover.parts = stuck ? BARGE_RED : BARGE_OK;
        });
    };

    /** Is partition `p`'s barge standing, with its red lamp lit? */
    lamp = (p: number) => this.movers[p].parts === BARGE_RED;
}
