/**
 * A person, as cubes on joints (`figures.ts`): small cubes, a coat, trousers, a face and hair
 * (each tinted by the person's seed in the `town` shader). Whoever walks moves the joints
 * themselves; whoever stays put is held in a pose here, breathing and looking about.
 *
 * Pure: a person in, their figure and how it stands out.
 */
import type { Vec3Tuple } from '#lib/engine/math/math';
import type { Figure, FigurePart, Joint, Stance } from './jointed-figures';
import { BLOCK_FILL, Material, type Frame, type MaterialId } from '#lib/engine/voxels/town';

/** The side of a person's cubes, and how many of them tall a person stands. */
export const PERSON_CUBE = 0.375;
export const PERSON_HEIGHT = 16;

const C = PERSON_CUBE;

export type Look = {
    seed: number;
    /** How tall, against the usual. */
    height: number;
    head: 'hair' | 'long' | 'hood' | 'cap';
    umbrella: boolean;
    carries?: 'bag' | 'pack' | 'box' | 'phone' | 'ladle' | 'cigarette';
    /** A strip of light down the front of the coat. */
    lit: boolean;
};

/** A usual look, with whatever is said of it. */
export const dressed = (seed: number, dress: Partial<Omit<Look, 'seed'>> = {}): Look => ({
    seed,
    height: 1,
    head: 'hair',
    umbrella: false,
    lit: false,
    ...dress
});

/** What sets one apart up close, besides their head: by their seed. */
export const WEARS = ['visor', 'mask', 'scarf', 'longcoat', 'pads', 'nothing'] as const;
export type Wear = (typeof WEARS)[number];
export const wearOf = (seed: number): Wear => WEARS[Math.floor(((seed * 41.7) % 1) * WEARS.length)];

/** The joints of a person, by number. */
export const J = {
    hipL: 0,
    kneeL: 1,
    hipR: 2,
    kneeR: 3,
    armL: 4,
    elbowL: 5,
    armR: 6,
    elbowR: 7,
    neck: 8
} as const;

/** How high the hips are, standing, in a person of usual height. */
export const LEG = 7 * C;

/**
 * A person: `[ahead, up, right]` in cubes, scaled to their height. `shin` is how many cubes
 * run from the knee to the sole: four to stand on, as many as the seat is high to sit.
 */
export const personFigure = (look: Look, shin = 4): Figure => {
    const size = C * look.height;
    const parts: FigurePart[] = [];
    const cube = (a: number, u: number, r: number, material: MaterialId, joint?: number) => {
        const side = size * BLOCK_FILL;
        parts.push({
            at: [a * size, u * size, r * size],
            size: [side, side, side],
            material,
            joint
        });
    };
    const block = (as: readonly number[], [u0, u1]: [number, number], rs: readonly number[], material: MaterialId, joint?: number) => {
        for (const a of as) for (let u = u0; u <= u1; u++) for (const r of rs) cube(a, u + 0.5, r, material, joint);
    };
    const depth = [-0.5, 0.5];
    const sole = 4 - shin;
    for (const [r, hip, knee] of [
        [-1.1, J.hipL, J.kneeL],
        [1.1, J.hipR, J.kneeR]
    ] as const) {
        block(depth, [4, 6], [r], Material.Trim, hip);
        block(depth, [sole + 1, 3], [r], Material.Trim, knee);
        block([-0.5, 0.5, 1.5], [sole, sole], [r], Material.Metal, knee);
    }
    block(depth, [7, 12], [-1.5, -0.5, 0.5, 1.5], Material.Cloth);
    // what makes a figure a person up close: eyes, a collar, a belt, and the coat's skirt
    const tile = (at: Vec3Tuple, [a, u, r]: Vec3Tuple, material: MaterialId, joint?: number) =>
        parts.push({
            at: [at[0] * size, at[1] * size, at[2] * size],
            size: [a * size, u * size, r * size],
            material,
            joint
        });
    for (const r of [-0.65, 0.65]) tile([1.5, 14.6, r], [0.15, 0.4, 0.5], Material.Metal, J.neck);
    tile([1.02, 12.8, 0], [0.2, 0.45, 2.6], Material.Trim);
    tile([1.02, 7.6, 0], [0.2, 0.5, 3.9], Material.Metal);
    for (const r of [-1.5, 1.5]) tile([0, 6.6, r], [1.9, 1.1, 0.8], Material.Cloth);
    if (look.lit) for (let u = 8; u <= 11; u++) cube(1.05, u + 0.5, 0, Material.Neon);
    // the coat open down the front over a shirt, buttons or a zip on it
    tile([1.04, 10.4, 0], [0.12, 3.6, 0.7], Material.Metal);
    for (const r of [-0.55, 0.55]) tile([1.08, 11.6, r], [0.14, 1.8, 0.4], Material.Trim);
    // a nose and a mouth
    tile([1.58, 13.95, 0], [0.3, 0.6, 0.4], Material.Skin, J.neck);
    tile([1.52, 13.35, 0], [0.08, 0.22, 1.1], Material.Trim, J.neck);
    const wear = wearOf(look.seed);
    // a lit band over the eyes, or a breather over the mouth with a light on it
    if (wear === 'visor') {
        tile([1.68, 14.6, 0], [0.18, 0.7, 2.9], Material.Cool, J.neck);
        for (const r of [-1.55, 1.55]) tile([0.6, 14.6, r], [1.9, 0.5, 0.2], Material.Metal, J.neck);
    }
    if (wear === 'mask') {
        tile([1.72, 13.5, 0], [0.3, 1.1, 2.2], Material.Metal, J.neck);
        tile([1.9, 13.5, 0.6], [0.12, 0.35, 0.35], Material.Neon, J.neck);
    }
    if (wear === 'scarf') {
        tile([0.1, 13, 0], [2.7, 0.9, 3.4], Material.Awning);
        tile([1.35, 11.3, -0.9], [0.3, 2.8, 0.8], Material.Awning);
    }
    if (wear === 'pads') for (const r of [-2.2, 2.2]) tile([0, 13.05, r], [2.3, 0.5, 1.7], Material.Metal);
    for (const [r, arm, elbow] of [
        [-2.55, J.armL, J.elbowL],
        [2.55, J.armR, J.elbowR]
    ] as const) {
        block([0], [10, 12], [r], Material.Cloth, arm);
        block([0], [8, 9], [r], Material.Cloth, elbow);
        cube(0, 7.5, r, Material.Skin, elbow);
    }
    // a long coat's tails, swinging with each thigh (never on one sitting on them)
    if (wearOf(look.seed) === 'longcoat' && shin === 4)
        for (const [r, hip] of [
            [-1.15, J.hipL],
            [1.15, J.hipR]
        ] as const)
            parts.push({
                at: [0, 4.6 * size, r * size],
                size: [2.4 * size, 4.4 * size, 1.9 * size],
                material: Material.Cloth,
                joint: hip
            });
    // the head: a face forward, and what is over it
    const wide = [-1, 0, 1];
    const top = look.head === 'hood' ? Material.Cloth : Material.Hair;
    block([-1, 0], [13, 15], wide, top, J.neck);
    block([1], [13, 14], wide, Material.Skin, J.neck);
    block([1], [15, 15], wide, top, J.neck);
    if (look.head === 'long') block([-1], [11, 12], wide, Material.Hair, J.neck);
    if (look.head === 'cap') block([-1, 0, 1, 2], [16, 16], wide, Material.Awning, J.neck);
    if (look.carries === 'pack') block([-1.5, -2.5], [8, 11], [-1, 0, 1], Material.Awning);
    if (look.carries === 'box') {
        block([-1.6, -2.6, -3.6], [8, 12], [-1.5, -0.5, 0.5, 1.5], Material.Paint);
        block([-4.3], [10, 10], [-0.5, 0.5], Material.Screen);
    }
    if (look.carries === 'bag') block([-0.5, 0.5], [5, 7], [3.4], Material.Awning);
    // held in the right hand: its screen lit, or hanging into the pot
    if (look.carries === 'phone') cube(1, 7.5, 2.55, Material.Screen, J.elbowR);
    // a cigarette: its lit end in the right hand, at the mouth
    if (look.carries === 'cigarette') cube(1.5, 8, 2.2, Material.Lantern, J.elbowR);
    if (look.carries === 'ladle')
        for (const [a, u] of [
            [-1, 7.5],
            [-2, 7.5],
            [-2, 6.5]
        ])
            cube(a, u, 2.55, Material.Metal, J.elbowR);
    if (look.umbrella) {
        for (let u = 10; u <= 18; u++) cube(1.6, u + 0.5, 2.2, Material.Metal);
        for (let a = -3; a <= 3; a++)
            for (let r = -3; r <= 3; r++) {
                const far = Math.hypot(a, r);
                if (far <= 3.4) cube(a + 0.6, far > 2.5 ? 18.5 : 19.5, r + 1, Material.Brolly);
            }
    }
    const joint = (a: number, u: number, r: number, axis: Joint['axis'], parent?: number): Joint => ({
        pivot: [a * size, u * size, r * size],
        axis,
        parent
    });
    return {
        parts,
        seed: look.seed,
        joints: [
            joint(0, 7, -1.1, 'pitch'),
            joint(0, 4, -1.1, 'pitch', J.hipL),
            joint(0, 7, 1.1, 'pitch'),
            joint(0, 4, 1.1, 'pitch', J.hipR),
            joint(0, 13, -2.55, 'pitch'),
            joint(0, 10, -2.55, 'pitch', J.armL),
            joint(0, 13, 2.55, 'pitch'),
            joint(0, 10, 2.55, 'pitch', J.armR),
            joint(0, 13, 0, 'yaw')
        ]
    };
};

/**
 * What someone staying put is doing: standing about, standing under an umbrella, sitting,
 * working at a counter, playing a cabinet, holding a strap overhead, looking at a phone or smoking.
 */
export type Pose = 'stand' | 'umbrella' | 'sit' | 'work' | 'play' | 'strap' | 'phone' | 'smoke';

export type Person = {
    /** Where their feet are, on the grid's own axes. */
    at: Vec3Tuple;
    /** The way they face, on the grid's own axes (x across, z along). */
    faces: readonly [x: number, z: number];
    pose: Pose;
    /** For sitting: how many cubes high their hips are on the seat. */
    seat?: number;
    look: Look;
};

const seatOf = (person: Person) => (person.seat ?? 8) * C;

/** The figure of someone in a pose, with what the pose has them hold. */
export const posedFigure = (person: Person): Figure => {
    const { pose, look } = person;
    const held: Look = {
        ...look,
        umbrella: pose === 'umbrella',
        carries: pose === 'phone' ? 'phone' : pose === 'smoke' ? 'cigarette' : look.carries
    };
    const shin = pose === 'sit' ? Math.round(seatOf(person) / (C * look.height)) : undefined;
    return personFigure(held, shin);
};

/** The joints' turns for a pose `time` seconds on, and how far the body rides up or down. */
const posedStance = (person: Person, time: number) => {
    const { pose, look } = person;
    const t = time + look.seed * 97;
    const breath = Math.sin(t * 1.7);
    const angles: number[] = new Array(Object.keys(J).length).fill(0);
    // heads wander, but not off the work in their hands
    if (pose !== 'work' && pose !== 'play' && pose !== 'phone') angles[J.neck] = Math.sin(t * 0.37) * 0.6 * Math.sin(t * 0.11);
    const arms = (side: 'L' | 'R', shoulder: number, elbow: number) => {
        angles[J[`arm${side}`]] = shoulder;
        angles[J[`elbow${side}`]] = elbow;
    };
    arms('L', 0.04 * breath, 0.18);
    arms('R', -0.04 * breath, 0.18);
    if (pose === 'umbrella') arms('R', 0.5, 1.5);
    if (pose === 'strap') arms('R', 2.85 + 0.06 * Math.sin(t * 2.3), 0.2);
    if (pose === 'phone') {
        arms('L', 0.35, 1.35);
        arms('R', 0.35, 1.35);
    }
    // the cigarette held up to the mouth, the other hand loose; a long slow pull now and then
    if (pose === 'smoke') arms('R', 0.55 + 0.1 * Math.max(0, Math.sin(t * 0.5)), 1.95);
    if (pose === 'play') {
        // both hands to the controls, tapping in turn
        const tap = Math.sin(t * 9);
        arms('L', 0.45, 1.1 + 0.15 * Math.max(0, tap));
        arms('R', 0.45, 1.1 + 0.15 * Math.max(0, -tap));
    }
    if (pose === 'work') {
        // the left hand on the counter, the right stirring
        arms('L', 0.5, 1.05);
        arms('R', 0.5 + 0.14 * Math.sin(t * 2.6), 1.05 + 0.12 * Math.cos(t * 2.6));
    }
    if (pose !== 'sit') return { angles, lift: breath * 0.025 };
    // thighs along the seat, shins straight down
    for (const side of ['L', 'R'] as const) {
        angles[J[`hip${side}`]] = Math.PI / 2;
        angles[J[`knee${side}`]] = -Math.PI / 2;
        arms(side, 0.25, 1.05);
    }
    return { angles, lift: seatOf(person) - LEG * look.height + breath * 0.02 };
};

/** How everyone of `people`, laid on `frame`'s grid, is `time` seconds on. */
export const posedStances = (people: readonly Person[], frame: Frame, time: number): Stance[] =>
    people.map((person) => {
        const [x, y, z] = person.at;
        const at = frame.at(person.at);
        const to = frame.at([x + person.faces[0], y, z + person.faces[1]]);
        return { at, facing: [to[0] - at[0], to[2] - at[2]], ...posedStance(person, time) };
    });
