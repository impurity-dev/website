/**
 * The voxel city's cubes: unlike the lattice's one size and one light, each cube here has its
 * own size (fine where it is seen up close, coarse where only its bulk matters) and a
 * material, so a building reads as concrete, glass, metal and trim. The materials are chosen
 * surfaces, never random noise; the `town` shader gives each its colour and light.
 *
 * Pure: cubes in, thin-instance matrices out.
 */
import type { Vec3Tuple } from '#lib/engine/math/math';

/** What a cube is made of. Mirrored in `town.fragment.wgsl` (a test checks the numbers). */
export const Material = {
    Concrete: 0,
    /** Paler concrete: bands, lintels, the edges of slabs. */
    Stone: 1,
    /** A window with nobody home. */
    Glass: 2,
    /** A window lit warm, and one lit cool. */
    Warm: 3,
    Cool: 4,
    Metal: 5,
    /** Frames, sills, rails: the dark lines that make a facade read. */
    Trim: 6,
    /** An awning or a shutter, in its building's colour. */
    Awning: 7,
    /** A paper lantern: warm, and out once the change has passed it. */
    Lantern: 8,
    /** A lit strip of neon in the calm colour. */
    Neon: 9,
    /** Tar and gravel on a roof. */
    Roof: 10,
    /** A tentacle: drawn only once the world has turned, grown root first. */
    Tendril: 11,
    /** A vending machine's lit face. */
    Screen: 12,
    /** The road: dark, wet, the signs' light smeared across it. */
    Asphalt: 13,
    /** Paint on the road: a lane line, a crossing, a hazard stripe. */
    Paint: 14,
    /** The elevated train's body, and its lit windows: moved along the rail by the shader. */
    Train: 15,
    TrainLit: 16,
    /** People: skin (a tone by the person's seed), clothes, hair, and a neon-rimmed umbrella. */
    Skin: 17,
    Cloth: 18,
    Hair: 19,
    Brolly: 20,
    /** A dome camera's lens, looking one way until it turns to you (`marks.y`), then the other. */
    LensAway: 22,
    LensToward: 23,
    /** Our ground, green and steady (laid by nothing yet: the green portal of the fall, T7e, will). */
    Ours: 24,
    /** The green portal's ring of voxels, coming together under you in the fall (`rift`); its inside is the `rift` shader. */
    Portal: 25,
    Veil: 26,
    /** The city's tentacle that lashes at you when it catches you (`strike.x`, carried by `lashAt`). */
    Lash: 27,
    /** The train's doors (slid open by `strike.y`), its seats, and its straps and poles: all carried with it. */
    TrainDoor: 28,
    TrainSeat: 29,
    TrainTrim: 30,
    /** What the city throws at you in the fall: a slab of it, flung end over end (`hurl`). */
    Hurl: 31,
    /** The train's line colour, and its dark parts (cab glass, wheels, the gear on its roof). */
    TrainStripe: 32,
    TrainDark: 33,
    /** A tail lamp: small, red, steady. */
    TailLight: 34,
    /** Paved ground between buildings, with pools of coloured light lying on it. */
    Ground: 35,
    /** A tree's crown: green, or in blossom. */
    Leaf: 36,
    /** A lit advert, its picture always moving. */
    Billboard: 37,
    /** Circuit board: dark substrate, copper traces across it with light running along them. */
    Board: 38,
    /** A chip's black package. */
    Chip: 39,
    /** Gold: pins and contacts. */
    Gold: 40,
    /** A lamp on the clock: lights in its turn, by its seed's place in the cycle. */
    Clock: 41,
    /** The espresso bar's: polished dark wood, veined marble, brass, a green awning, a steady lamp. */
    Wood: 42,
    Marble: 43,
    Brass: 44,
    Canvas: 45,
    Amber: 46,
    /** Eyes far back in the dark alley: open now and then, and wide once the world has turned. */
    Watching: 47,
    /** The dark that no light reaches. */
    Void: 48,
    /** The dark alley's own dark, reaching out: grown like a tentacle once the world has turned. */
    Gloom: 49,
    /** A tentacle out of a hole in the road (`visit/street/plunge/holes.ts`): it rises and writhes. */
    Grasp: 50,
    /** The flesh of one of the Watcher's mouths (`visit/street/plunge/mouth.ts`): its gums and lip. */
    Gum: 51,
    /** A tooth of one: it bites. */
    Tooth: 52,
    /** A tentacle round one: it whips and grabs. */
    Feeler: 53,
    /** An eye of one (`visit/street/plunge/mouth.ts`): on its lip, and on its tentacles' tips. `along` 0 is the slit, 1 the iris. */
    Eye: 54,
    /** (21 is free of the maw's, which takes every id over 50.) The wall burning away round where a bay is fixed to it: charred, embers in the char, a wash of heat out from the bay. `along` 0 at the bay, 1 at the edge of the burn. */
    Cinder: 21,
    /**
     * The eyes of the figure in the first walk's two alleys (`visit/street/folk/walk.ts`): bright yellow,
     * lit only while the walk has the figure seen (`sighting`), by the cube's seed (`SIGHTING`). Nothing else wears them but the looks.
     */
    WatchEyes: 55,
    /** The figure's own dark: a silhouette that takes no light, shown and torn as its eyes are. */
    Shade: 56
} as const;

/** Which of the `sighting` uniform's parts a figure's cube answers to, by its seed (mirrored in `town.vertex.wgsl`). */
export const SIGHTING = { first: 0.125, far: 0.25, near: 0.375 } as const;
export type MaterialId = (typeof Material)[keyof typeof Material];

/** Added to a cube's material when it is aboard the train: whatever it is, it is carried with it. */
export const ABOARD = 64;

/**
 * Added too for a person who is turning: the first column's `w` is then how hard they glitch,
 * and the street's heaving and falling leaves them whole.
 */
export const FOLK = 128;

export type Block = {
    /** Centre of the cube. */
    at: Vec3Tuple;
    /** Its side. */
    size: number;
    material: MaterialId;
    /** 0 at the root of its structure, 1 at the top: for the light that swells up it. */
    along: number;
    /** The same for every cube of one building, so it keeps its own tone and time. */
    seed: number;
    /** Turned about the upright from its frame's x toward its z (radians): along a curve. */
    turn?: number;
    /** Carried with the train, whatever it is made of (`ABOARD`). */
    aboard?: boolean;
};

/** A cube is drawn a little smaller than its slot, so the grid shows. */
export const BLOCK_FILL = 0.94;

export type BlocksProps = { origin?: Vec3Tuple };

/** Collects cubes, one to a slot of their own size's grid (the first to claim one keeps it). */
export class Blocks {
    private readonly seen = new Set<string>();
    readonly out: Block[] = [];
    /** While set, where nothing may be laid (a tunnel's bore through the buildings, say). */
    keepOut: ((x: number, y: number, z: number) => boolean) | undefined;

    /** `origin` is a corner of the grid: a street's floor, say, so its rows stand on it. */
    private readonly origin: Vec3Tuple;

    constructor(props: BlocksProps = {}) {
        this.origin = props.origin ?? [0, 0, 0];
    }

    /** A cube of side `size` filling the slot of that size's grid that `x, y, z` falls in. */
    add(x: number, y: number, z: number, size: number, material: MaterialId, seed: number, along = 0.5) {
        // a cube fills a slot of its own size's grid, so its centre is half a step in: a fine
        // cube's faces then fall on a coarse one's, and cubes laid at half steps land exactly
        const snap = (v: number, o: number) => (Math.floor((v - o) / size + 1e-6) + 0.5) * size + o;
        const [ox, oy, oz] = this.origin;
        const [sx, sy, sz] = [snap(x, ox), snap(y, oy), snap(z, oz)];
        // judged where the cube will stand, not where it was asked for
        if (this.keepOut?.(sx, sy, sz)) return;
        const key = `${size}:${sx},${sy},${sz}`;
        if (this.seen.has(key)) return;
        this.seen.add(key);
        this.out.push({
            at: [sx, sy, sz],
            size,
            material,
            along: Math.min(1, Math.max(0, along)),
            seed
        });
    }
}

/**
 * Where a set of cubes stands: cubes are laid on their own grid (a street's, say) and the frame
 * carries them into the world, turned with it. `x` and `z` are the world directions of the
 * grid's own x and z, at right angles, and must keep the world's handedness (`x × y = z` in
 * the left-handed sense: a test checks the street's).
 */
export type Frame = {
    at: (local: Vec3Tuple) => Vec3Tuple;
    x: Vec3Tuple;
    z: Vec3Tuple;
};

/** The world's own axes. */
export const WORLD_FRAME: Frame = { at: (p) => p, x: [1, 0, 0], z: [0, 0, 1] };

/**
 * Thin-instance matrices: the columns are the frame's axes times the cube's size, and `w` of
 * the first three carries its data (along, seed, material).
 */
export const packBlocks = (blocks: readonly Block[], frame: Frame = WORLD_FRAME) => {
    const matrices = new Float32Array(blocks.length * 16);
    blocks.forEach((b, i) => {
        const o = i * 16;
        const size = b.size * BLOCK_FILL;
        const at = frame.at(b.at);
        let [x, z] = [frame.x, frame.z];
        if (b.turn) {
            const [c, s] = [Math.cos(b.turn), Math.sin(b.turn)];
            [x, z] = [
                [x[0] * c + z[0] * s, 0, x[2] * c + z[2] * s],
                [z[0] * c - x[0] * s, 0, z[2] * c - x[2] * s]
            ];
        }
        matrices.set([x[0] * size, x[1] * size, x[2] * size, b.along], o);
        matrices.set([0, size, 0, b.seed], o + 4);
        matrices.set([z[0] * size, z[1] * size, z[2] * size, b.material + (b.aboard ? ABOARD : 0)], o + 8);
        matrices.set([at[0], at[1], at[2], 1], o + 12);
    });
    return { matrices, count: blocks.length };
};
