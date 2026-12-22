/**
 * Jointed figures: people and animals as cubes hung on joints, so a leg turns whole at the hip
 * and bends at the knee, never cube by cube. Whoever moves them says where each stands, which
 * way it faces and how far each joint has turned; this only places the cubes.
 */
import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
import type { SceneContext } from '@babylonjs/lite';
import type { Rgb } from '#lib/content/locations';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { LatticeSkin } from '#lib/engine/voxels/lattice/lattice-skin';
import type { VoxelFactory } from '#lib/engine/voxels/lattice/factory';
import { ABOARD, FOLK, Material, type MaterialId } from '#lib/engine/voxels/town';

/** A hinge, in the figure's own `[ahead, up, right]`. */
export type Joint = {
    pivot: Vec3Tuple;
    /** `pitch` swings forward and back (a leg), `yaw` side to side (a head, a tail). */
    axis: 'pitch' | 'yaw';
    /** The joint it hangs from (a knee from a hip), which must come before it. */
    parent?: number;
};

export type FigurePart = {
    /** Its middle and size, `[ahead, up, right]`, standing still. */
    at: Vec3Tuple;
    size: Vec3Tuple;
    material: MaterialId;
    /** The joint it hangs on, if any. */
    joint?: number;
    /**
     * Only before the figure has turned, only after, or only while it has its eye on you (`turn`
     * given, and not yet turned); always, if none.
     */
    form?: 'human' | 'monster' | 'stare';
};

export type Figure = {
    parts: readonly FigurePart[];
    joints: readonly Joint[];
    /** Its own: its colours. */
    seed: number;
    /** Carried with the train (`ABOARD`). */
    aboard?: boolean;
};

/** How a figure is now. */
export type Stance = {
    /** Where its feet are, in the world, and which way it faces (a unit step on the ground). */
    at: Vec3Tuple;
    facing: readonly [number, number];
    /** How far each joint has turned (radians); none: still. */
    angles?: readonly number[];
    /** How far its body rides up or down. */
    lift?: number;
    hidden?: boolean;
    /**
     * How far it has become something else (0..1), cube by cube. Given at all, the figure is one
     * the street's own heaving and falling leaves whole (`FOLK` in `town.ts`).
     */
    turn?: number;
    /** How hard it is glitching (0..1); only with `turn`. */
    glitch?: number;
    /**
     * How far it has been digitised (0..1): its cubes snap to a coarse grid and square up, then
     * drop out a few at a time (`swapAt`), none left at 1.
     */
    digital?: number;
    /**
     * Whether the eyes they have on you are lit, with `turn`: the bright yellow of the first walk's figure
     * (`Material.WatchEyes`) in place of the turn's amber, for someone who looks at you and glitches back
     * (`visit/street/folk/looks.ts`); false, they are not shown (pale, glitching); not given, as the turn has them.
     */
    glare?: boolean;
};

/** The coarse grid a digitising figure's cubes snap to, and their side. */
const DIGITAL = { grid: 0.375, side: 0.42 } as const;

type Frame = { at: Vec3Tuple; x: Vec3Tuple; y: Vec3Tuple; z: Vec3Tuple };

/** `v` (in a figure's own axes) turned about a joint's axis. */
const turn = ([a, u, r]: Vec3Tuple, axis: Joint['axis'], angle: number): Vec3Tuple => {
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    return axis === 'pitch' ? [a * c - u * s, a * s + u * c, r] : [a * c - r * s, u, a * s + r * c];
};

/** The moment of the change a cube swaps over, so they go a few at a time. */
export const swapAt = (part: number) => 0.2 + 0.6 * ((part * 0.618034) % 1);

const REST: Frame = { at: [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };

/** `p` of a figure at rest, carried by a joint's frame. */
const carried = (f: Frame, [a, u, r]: Vec3Tuple): Vec3Tuple => [
    f.at[0] + f.x[0] * a + f.y[0] * u + f.z[0] * r,
    f.at[1] + f.x[1] * a + f.y[1] * u + f.z[1] * r,
    f.at[2] + f.x[2] * a + f.y[2] * u + f.z[2] * r
];

/** Where each joint carries what hangs on it, for these angles. */
export const jointFrames = (joints: readonly Joint[], angles: readonly number[] = []): Frame[] => {
    const frames: Frame[] = [];
    joints.forEach(({ pivot, axis, parent }, i) => {
        const under = parent === undefined ? REST : frames[parent];
        const angle = angles[i] ?? 0;
        const axisTurned = (v: Vec3Tuple) => turn(v, axis, angle);
        const dir = (v: Vec3Tuple): Vec3Tuple => {
            const [a, u, r] = axisTurned(v);
            return [under.x[0] * a + under.y[0] * u + under.z[0] * r, under.x[1] * a + under.y[1] * u + under.z[1] * r, under.x[2] * a + under.y[2] * u + under.z[2] * r];
        };
        const [x, y, z] = [dir([1, 0, 0]), dir([0, 1, 0]), dir([0, 0, 1])];
        const at = carried(under, pivot);
        const back = carried({ at: [0, 0, 0], x, y, z }, pivot);
        frames.push({ at: [at[0] - back[0], at[1] - back[1], at[2] - back[2]], x, y, z });
    });
    return frames;
};

const partCount = (figures: readonly Figure[]) => figures.reduce((n, f) => n + f.parts.length, 0);

/** Every cube of every figure as it stands, as the `town` shader's matrices. */
export const figureMatrices = (figures: readonly Figure[], stances: readonly Stance[], out: Float32Array<ArrayBuffer> = new Float32Array(partCount(figures) * 16)) => {
    let o = 0;
    figures.forEach((figure, i) => {
        const { at, facing, angles, lift = 0, hidden, turn, glitch = 0, digital = 0, glare } = stances[i];
        if (hidden) {
            out.fill(0, o, (o += figure.parts.length * 16));
            return;
        }
        const [fx, fz] = facing;
        const frames = jointFrames(figure.joints, angles);
        /** A step in the figure's axes, in the world. */
        const world = ([a, u, r]: Vec3Tuple): Vec3Tuple => [fx * a - fz * r, u, fz * a + fx * r];
        const axes = frames.map((f) => [world(f.x), world(f.y), world(f.z)] as const);
        const straight = [world(REST.x), world(REST.y), world(REST.z)] as const;
        const folk = turn === undefined ? 0 : FOLK;
        for (const [p, part] of figure.parts.entries()) {
            const unwatching = part.form === 'stare' && (turn === undefined || glare === false);
            if (unwatching || (part.form && (part.form === 'monster') !== (turn ?? 0) >= swapAt(p))) {
                out.fill(0, o, (o += 16));
                continue;
            }
            // digitised: gone once its turn has come, else squared up on the coarse grid
            if (digital > 0 && digital >= swapAt(p)) {
                out.fill(0, o, (o += 16));
                continue;
            }
            const frame = part.joint === undefined ? REST : frames[part.joint];
            const [x, y, z] = part.joint === undefined ? straight : axes[part.joint];
            const [px, py, pz] = world(carried(frame, part.at));
            const [w, h, d] = part.size;
            out.set([x[0] * w, x[1] * w, x[2] * w, folk ? glitch : 0], o);
            out.set([y[0] * h, y[1] * h, y[2] * h, figure.seed], o + 4);
            const material = (glare && part.form === 'stare' ? Material.WatchEyes : part.material) + (figure.aboard ? ABOARD : 0) + folk;
            out.set([z[0] * d, z[1] * d, z[2] * d, material], o + 8);
            out.set([at[0] + px, at[1] + py + lift, at[2] + pz, 1], o + 12);
            if (digital > 0.15) {
                const [s, g] = [DIGITAL.side, DIGITAL.grid];
                const snap = (v: number) => Math.round(v / g) * g;
                out.set([s, 0, 0, folk ? glitch : 0], o);
                out.set([0, s, 0, figure.seed], o + 4);
                out.set([0, 0, s, material], o + 8);
                out.set([snap(at[0] + px), snap(at[1] + py + lift), snap(at[2] + pz), 1], o + 12);
            }
            o += 16;
        }
    });
    return out;
};

export type FigureSwarmProps = {
    scene: SceneContext;
    shaders: ShaderLibrary;
    /** The voxel mesh maker of this engine. */
    voxels: VoxelFactory;
    name: string;
    figures: readonly Figure[];
    stances: readonly Stance[];
    accent?: Rgb;
    calm?: Rgb;
};

/** A set of figures drawn as one skin of the town's kind. */
export class FigureSwarm extends Lifecycle {
    readonly skin: LatticeSkin;
    private readonly matrices: Float32Array<ArrayBuffer>;
    private readonly figures: readonly Figure[];

    constructor(props: FigureSwarmProps) {
        super();
        const { scene, shaders, voxels, name, figures, stances, accent = [1, 0.04, 0.07], calm = [0.25, 0.85, 1] } = props;
        this.figures = figures;
        this.matrices = figureMatrices(figures, stances);
        this.skin = new LatticeSkin({
            scene,
            shaders,
            voxelManager: voxels,
            cells: { matrices: this.matrices, count: this.matrices.length / 16 },
            accent,
            calm,
            name,
            shader: 'town',
            sway: 0
        });
        this.own(this.skin);
    }

    update = (dt: number, stances: readonly Stance[]) => {
        this.skin.setPacked(figureMatrices(this.figures, stances, this.matrices));
        this.skin.update(dt);
    };
}
