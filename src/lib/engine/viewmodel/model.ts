/**
 * The visitor's arms as voxels: a coat sleeve, a fingerless glove and a bare finger's end on
 * each, and on the left forearm the wrist deck, its screen set in a bezel. Pure.
 *
 * An arm is in its own space, in voxels, from the wrist: `x` across (the right hand's thumb is on
 * `-x`), `y` out of the back of the hand, `z` toward the fingers. Same handedness as the view.
 * Each arm is two parts, the forearm and the hand, both from the wrist, so the hand can bend on
 * its own; the hand is made relaxed, its fingers curled a little toward the palm.
 */
import type { Vec3Tuple } from '#lib/engine/shared/math';

export type Side = 'left' | 'right';

/** Cubes to one unit of the shapes below. */
export const DETAIL = 1.7;

export type ArmVoxel = {
    at: Vec3Tuple;
    colour: Vec3Tuple;
    /** 0..1: how open to the light it is (1 nothing round it). */
    open: number;
    /** Lit from within. */
    glow: boolean;
    /** 0 at the elbow .. 1 at the fingertips: the order it is built in, and lit in. */
    along: number;
};

/** The two parts of an arm, each in voxels from the wrist. */
export type ArmParts = { forearm: ArmVoxel[]; hand: ArmVoxel[] };

/** Where an arm begins and ends along itself, in its units: the elbow, and past the fingertips. */
export const ELBOW = -52;
export const FINGERTIPS = 26;

type Paint = { colour: Vec3Tuple; glow?: boolean };
const paint = (r: number, g: number, b: number, glow = false): Paint => ({
    colour: [r, g, b],
    glow
});

const COAT = paint(0.075, 0.085, 0.12);
const SEAM = paint(0.035, 0.04, 0.06);
const STRAP = paint(0.16, 0.1, 0.06);
const BUCKLE = paint(0.55, 0.42, 0.2);
const GLOVE = paint(0.05, 0.05, 0.062);
const STITCH = paint(0.16, 0.17, 0.2);
const SKIN = paint(0.42, 0.24, 0.17);
const NAIL = paint(0.52, 0.34, 0.28);
const PLATE = paint(0.2, 0.22, 0.27);
const CASE = paint(0.075, 0.1, 0.095);
const CASE_DARK = paint(0.032, 0.042, 0.046);
const WORN = paint(0.2, 0.23, 0.21);
const BRASS = paint(0.5, 0.36, 0.14);
const CABLE = paint(0.45, 0.07, 0.1);
const GLASS = paint(0.006, 0.03, 0.022);
const GREEN = paint(0.15, 1.4, 0.7, true);
const AMBER = paint(1.5, 0.75, 0.1, true);
const CYAN = paint(0.12, 0.9, 1.4, true);

/** A solid: whether a voxel's middle is inside it, and what that voxel is. */
type Solid = {
    low: Vec3Tuple;
    high: Vec3Tuple;
    at: (p: Vec3Tuple) => Paint | undefined;
};

/** A box from `low` to `high`, its upright edges rounded by `round`. */
const box = (low: Vec3Tuple, high: Vec3Tuple, of: Paint, round = 0): Solid => ({
    low,
    high,
    at: ([x, y, z]) => {
        if (x < low[0] || x > high[0] || y < low[1] || y > high[1] || z < low[2] || z > high[2]) return undefined;
        const dx = Math.max(low[0] + round - x, 0, x - (high[0] - round));
        const dz = Math.max(low[2] + round - z, 0, z - (high[2] - round));
        return Math.hypot(dx, dz) <= round + 1e-6 ? of : undefined;
    }
});

/** A solid cut off square across its length, between `from` and `to`: a band, not a capsule. */
const cut = (solid: Solid, from: number, to: number): Solid => ({
    low: [solid.low[0], solid.low[1], Math.max(solid.low[2], from)],
    high: [solid.high[0], solid.high[1], Math.min(solid.high[2], to)],
    at: (p) => (p[2] < from || p[2] > to ? undefined : solid.at(p))
});

/**
 * A tapering round limb from `a` to `b`, `flat` times as high as it is wide. `of` says what it is
 * made of, by how far along it a voxel is (0..1) and which way round.
 */
const limb = (a: Vec3Tuple, b: Vec3Tuple, from: number, to: number, of: Paint | ((along: number, around: number) => Paint), flat = 1): Solid => {
    const most = Math.max(from, to) + 1;
    const axis: Vec3Tuple = [b[0] - a[0], (b[1] - a[1]) / flat, b[2] - a[2]];
    const long = axis[0] ** 2 + axis[1] ** 2 + axis[2] ** 2 || 1;
    return {
        low: [0, 1, 2].map((i) => Math.min(a[i], b[i]) - most) as Vec3Tuple,
        high: [0, 1, 2].map((i) => Math.max(a[i], b[i]) + most) as Vec3Tuple,
        at: ([x, y, z]) => {
            const p: Vec3Tuple = [x - a[0], (y - a[1]) / flat, z - a[2]];
            const along = Math.max(0, Math.min(1, (p[0] * axis[0] + p[1] * axis[1] + p[2] * axis[2]) / long));
            const off = [0, 1, 2].map((i) => p[i] - axis[i] * along);
            if (Math.hypot(...off) > from + (to - from) * along) return undefined;
            return typeof of === 'function' ? of(along, Math.atan2(off[1], off[0])) : of;
        }
    };
};

/**
 * Each finger of a right hand, from the thumb's side: where it is across, how long, and how far
 * it curls at each joint (radians): the little finger most, as a hand at rest.
 */
const FINGERS = [
    { x: -5.4, long: 1, curl: 0.3 },
    { x: -1.8, long: 1.08, curl: 0.4 },
    { x: 1.8, long: 1, curl: 0.5 },
    { x: 5.4, long: 0.84, curl: 0.62 }
] as const;

/** The sleeve and the glove's cuff of a right arm, up to the wrist. */
const sleeve = (): Solid[] => [
    // the coat sleeve, creased as it comes down to the wrist
    limb([0, -1, ELBOW], [0, 0, -9], 11.5, 8, (along, around) => {
        const crease = Math.sin(along * 38 + Math.sin(around * 2) * 1.6) > 0.86;
        return crease || Math.abs(around - 0.5) < 0.09 ? SEAM : COAT;
    }),
    // its turned-back cuff, a thread of light round it
    limb([0, 0, -12], [0, 0, -7], 8.8, 8.6, (along) => (along > 0.35 && along < 0.55 ? CYAN : along > 0.85 ? STITCH : SEAM)),
    // the glove at the wrist, strapped, cut square where the hand's joint takes over
    cut(limb([0, 0, -7], [0, 0, 0], 6.6, 6.6, GLOVE, 0.75), -8, 0.5),
    cut(limb([0, 0, -4], [0, 0, -1], 7.2, 7.2, STRAP, 0.78), -4, -1),
    box([-2, 4, -4.5], [2, 6, -0.5], BUCKLE)
];

/** One finger from its knuckle: three bones, each turned further toward the palm. */
const finger = (x: number, long: number, curl: number): Solid[] => {
    const bones = [6 * long, 3.6 * long, 2.6 * long];
    const points: Vec3Tuple[] = [[x, 0.4, 13]];
    let angle = 0.1 + curl * 0.4;
    for (const bone of bones) {
        const [px, py, pz] = points.at(-1)!;
        points.push([px + (x > 4 ? 0.25 : 0), py - Math.sin(angle) * bone, pz + Math.cos(angle) * bone]);
        angle += curl;
    }
    const [knuckle, mid, last, tip] = points;
    return [
        limb(knuckle, mid, 1.9, 1.75, (along) => (along > 0.82 ? STITCH : GLOVE)),
        limb(mid, last, 1.7, 1.5, SKIN),
        limb(last, tip, 1.5, 1.2, (along, around) => (along > 0.4 && around > 0.5 ? NAIL : SKIN)),
        // armour on the knuckle
        box([x - 1.4, 2, 10.5], [x + 1.4, 4, 14], PLATE, 0.8)
    ];
};

/** The glove and the fingers of a right hand, from the wrist; later solids are laid over earlier. */
const hand = (): Solid[] => {
    const solids: Solid[] = [
        // the wrist's joint, so the hand bends without a gap
        limb([0, 0, -2.5], [0, 0, 2.5], 6.5, 6.6, GLOVE, 0.75),
        // the palm, wider at the knuckles
        limb([-2.2, 0, 2], [-3.8, 0, 12], 5, 4.4, GLOVE, 0.7),
        limb([2.2, 0, 2], [3.8, 0, 12], 5, 4.2, GLOVE, 0.7),
        box([-6, -3, 1], [6, 2.6, 13], GLOVE, 2),
        // stitched seams over the back of it
        box([-3.6, 2, 2], [-3, 3.4, 11], STITCH),
        box([0, 2, 2], [0.6, 3.4, 11], STITCH),
        box([3.4, 2, 2], [4, 3.4, 11], STITCH)
    ];
    for (const { x, long, curl } of FINGERS) solids.push(...finger(x, long, curl));
    // a light in the first knuckle's armour
    solids.push(box([FINGERS[0].x - 0.6, 4, 11.5], [FINGERS[0].x + 0.6, 4.6, 13], GREEN));
    // the thumb, out to the side, then in under toward the fingers
    solids.push(
        limb([-5, -1, 2], [-9.2, -2.8, 8], 3.2, 2.3, GLOVE),
        limb([-9.2, -2.8, 8], [-9.4, -5, 12], 2, 1.7, SKIN),
        limb([-9.4, -5, 12], [-8.2, -6.8, 14.6], 1.7, 1.3, (along, around) => (along > 0.3 && around > 0.4 ? NAIL : SKIN))
    );
    return solids;
};

/** The deck's screen on the left arm: its edges, and the height of its face. */
export const SCREEN = { x: [-7.5, 7.5], y: 11, z: [-36, -15] } as const;

/** Where the deck's emitter is, on the left arm: what it fires leaves from here. */
export const EMITTER = [0, 9.6, -8] as const;

/**
 * The wrist deck: a bracer round the back of the left forearm, its glass set almost flush in a
 * thin bezel, a row of lamps down one side and an emitter at the hand's end of it.
 */
const deck = (): Solid[] => {
    const [x0, x1] = SCREEN.x;
    const [z0, z1] = SCREEN.z;
    const top = SCREEN.y;
    const solids: Solid[] = [
        // straps either end of it, round the sleeve
        cut(limb([0, -0.8, -45], [0, -0.7, -36], 11.7, 11.4, STRAP), -41, -38),
        cut(limb([0, -0.3, -18], [0, -0.2, -10], 10.2, 9.9, STRAP), -15, -12.5),
        // the bracer's plate, shaped to the arm, and its dark foot
        box([x0 - 2.2, 6, z0 - 3], [x1 + 2.2, top - 1.4, z1 + 2.5], CASE_DARK, 2.5),
        box([x0 - 1.6, 7, z0 - 2.4], [x1 + 1.6, top - 0.6, z1 + 1.8], CASE, 2),
        // the glass, and a thin bezel round it
        box([x0, top - 1, z0], [x1, top, z1], GLASS),
        box([x0 - 1, top - 1, z0 - 1], [x0, top + 0.6, z1 + 1], CASE),
        box([x1, top - 1, z0 - 1], [x1 + 1, top + 0.6, z1 + 1], CASE),
        box([x0, top - 1, z0 - 1], [x1, top + 0.6, z0], CASE),
        box([x0, top - 1, z1], [x1, top + 0.6, z1 + 1], CASE),
        box([x0 - 1, top + 0.2, z0 - 1], [x1 + 1, top + 0.6, z0 - 0.4], WORN),
        // the emitter, on the cuff toward the hand: a short barrel, lit at its mouth
        limb([0, 9.6, -12.5], [0, 9.6, -9.5], 2.1, 1.8, PLATE),
        limb([0, 9.6, -9.5], [0, 9.6, -8.6], 1.5, 1.5, GREEN),
        // a short red cable from the plate down to the sleeve
        limb([x0 - 2, 8, z0 + 2], [x0 - 4, 4, z0 - 6], 0.9, 0.9, CABLE)
    ];
    // a row of lamps down the thumb's side
    for (const [i, of] of [GREEN, AMBER, CYAN, GREEN].entries()) solids.push(box([x1 + 1.4, top - 1.6, z0 + 3 + i * 4], [x1 + 2.2, top - 0.6, z0 + 4.4 + i * 4], of));
    // screws at the corners
    for (const x of [x0 - 0.9, x1 - 0.1]) for (const z of [z0 - 0.9, z1 - 0.1]) solids.push(box([x, top + 0.4, z], [x + 1, top + 1, z + 1], BRASS));
    return solids;
};

const key = (x: number, y: number, z: number) => ((x + 256) * 512 + (y + 256)) * 512 + (z + 256);

/**
 * The solids as the voxels that can be seen of them: those with a face open to the air. `along`
 * says how far along the limb each is, from where it is first built.
 */
const voxels = (solids: readonly Solid[], along: (at: Vec3Tuple) => number = ([, , z]) => (z - ELBOW) / (FINGERTIPS - ELBOW)): ArmVoxel[] => {
    const filled = new Map<number, { cell: Vec3Tuple; at: Vec3Tuple; of: Paint }>();
    for (const solid of solids) {
        const [x0, y0, z0] = solid.low.map((v) => Math.floor(v * DETAIL));
        const [x1, y1, z1] = solid.high.map((v) => Math.ceil(v * DETAIL));
        for (let x = x0; x <= x1; x++)
            for (let y = y0; y <= y1; y++)
                for (let z = z0; z <= z1; z++) {
                    const at: Vec3Tuple = [(x - 0.5) / DETAIL, (y - 0.5) / DETAIL, (z - 0.5) / DETAIL];
                    const of = solid.at(at);
                    if (of) filled.set(key(x, y, z), { cell: [x, y, z], at, of });
                }
    }
    const out: ArmVoxel[] = [];
    for (const { cell, at, of } of filled.values()) {
        const [x, y, z] = cell;
        const has = (dx: number, dy: number, dz: number) => filled.has(key(x + dx, y + dy, z + dz));
        if (has(1, 0, 0) && has(-1, 0, 0) && has(0, 1, 0) && has(0, -1, 0) && has(0, 0, 1) && has(0, 0, -1)) continue;
        let round = 0;
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) if (has(dx, dy, dz)) round++;
        // a little grain, so no two faces of the same stuff are quite alike
        const grain = 0.9 + 0.2 * (Math.abs(Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5) % 1);
        out.push({
            at,
            colour: of.glow ? of.colour : (of.colour.map((c) => c * grain) as Vec3Tuple),
            open: Math.max(0, Math.min(1, (26 - round) / 14)),
            glow: !!of.glow,
            along: Math.max(0, Math.min(1, along(at)))
        });
    }
    return out;
};

const mirror = (solid: Solid): Solid => ({
    low: [-solid.high[0], solid.low[1], solid.low[2]],
    high: [-solid.low[0], solid.high[1], solid.high[2]],
    at: ([x, y, z]) => solid.at([-x, y, z])
});

/** One arm's voxels, in its two parts. The left is the right mirrored, with the deck on it. */
export const armVoxels = (side: Side): ArmParts => {
    if (side === 'right') return { forearm: voxels(sleeve()), hand: voxels(hand()) };
    return {
        forearm: voxels([...sleeve().map(mirror), ...deck()]),
        hand: voxels(hand().map(mirror))
    };
};

/**
 * The legs, each in three parts from its own joint (`z` down the bone, `y` to the front, the
 * kneecap's side and the top of the foot; `x` out to the right, as the arms): the thigh from the
 * hip, the shin from the knee, the boot from the ankle. Seen only in a vault, a leap, a landing.
 */
export const THIGH = 60;
export const SHIN = 58;

export type LegParts = { thigh: ArmVoxel[]; shin: ArmVoxel[]; boot: ArmVoxel[] };

const TROUSER = paint(0.09, 0.1, 0.11);
const TROUSER_SEAM = paint(0.045, 0.05, 0.058);
const SOLE = paint(0.03, 0.03, 0.035);
const LEATHER = paint(0.12, 0.08, 0.06);

/** The thigh of a right leg: cargo trousers, a pocket on the outside, a seam down it. */
const thigh = (): Solid[] => [
    cut(
        limb([0, 0, -6], [0, 0.5, THIGH], 11.5, 9.5, (along, around) => (Math.abs(around) < 0.08 || Math.sin(along * 30 + around) > 0.92 ? TROUSER_SEAM : TROUSER)),
        -14,
        THIGH
    ),
    box([8, -5, 22], [12, 5, 40], TROUSER_SEAM, 1.5),
    box([11, -4, 23], [12.6, 4, 26], STRAP),
    // a holster strap round it, buckled
    cut(limb([0, 0, 8], [0, 0, 16], 12, 11.6, STRAP), 10, 14),
    box([-2, 10.5, 10.5], [2, 12.6, 13.5], BUCKLE)
];

/** The shin of a right leg: the trousers over the knee, an armoured pad on it, into the boot. */
const shin = (): Solid[] => [
    limb([0, 0, -7], [0, 0, 4], 9.8, 9.6, TROUSER),
    limb([0, 0, 0], [0, 0, SHIN - 8], 9.2, 7.6, (along, around) => (Math.sin(along * 26 + around * 2) > 0.9 ? TROUSER_SEAM : TROUSER)),
    // the knee pad, plated, a lit seam across it
    box([-6.5, 6, -6], [6.5, 11, 12], PLATE, 3),
    box([-5, 10.6, 2], [5, 11.6, 3.2], GREEN),
    box([-6, 6.5, 13], [6, 9, 16], CASE_DARK),
    // the boot's leg, laced up the shin
    cut(
        limb([0, 0, SHIN - 16], [0, 0, SHIN + 2], 8.4, 8.4, (along, around) => (along < 0.08 ? CYAN : around > 1.1 && around < 2 && Math.sin(along * 40) > 0.4 ? STITCH : LEATHER)),
        SHIN - 16,
        SHIN + 2
    )
];

/** The boot of a right foot, from the ankle: a heavy sole, a capped toe, its lacing. */
const boot = (): Solid[] => [
    limb([0, 0, -3], [0, -1, 4], 8.6, 8.4, LEATHER),
    box([-6.5, -5, -6], [6.5, 4.5, 20], LEATHER, 3),
    box([-6, -3, 18], [6, 3.2, 25], PLATE, 3.5),
    box([-7, -9, -7], [7, -5, 26], SOLE, 3),
    box([-7.2, -7.4, -7.2], [7.2, -6.8, 26.2], STRAP),
    // the laces up the top of the foot
    ...[2, 6, 10, 14].map((z) => box([-3.5, 4.2, z], [3.5, 5.2, z + 1.4], STITCH))
];

/** A solid narrowed across its length (`x`, `y`) by `k`, as long as it was. */
const slim = (solid: Solid, k: number): Solid => ({
    low: [solid.low[0] * k, solid.low[1] * k, solid.low[2]],
    high: [solid.high[0] * k, solid.high[1] * k, solid.high[2]],
    at: ([x, y, z]) => solid.at([x / k, y / k, z])
});

/** How much narrower the legs are than they are drawn above: they are seen close, and big. */
const LEG_SLIM = 0.58;

/** One leg's voxels, in its three parts. The left is the right mirrored. */
export const legVoxels = (side: Side): LegParts => {
    const of = (solids: Solid[]) => solids.map((solid) => slim(side === 'left' ? mirror(solid) : solid, LEG_SLIM));
    return {
        thigh: voxels(of(thigh()), ([, , z]) => (z / THIGH) * 0.45),
        shin: voxels(of(shin()), ([, , z]) => 0.45 + (z / SHIN) * 0.4),
        boot: voxels(of(boot()), ([, , z]) => 0.85 + ((z + 7) / 33) * 0.15)
    };
};
