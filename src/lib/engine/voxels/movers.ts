/**
 * Things that go about a place: cars on a road, boats on the water. Each is a few boxes of the
 * town's materials, going along its way at its own pace and round again. The page places them
 * each frame (there are not many), and the `town` shader dresses them like anything else.
 */
import { construct, type Make } from '#lib/core/make';
import { Lifecycle } from '#lib/core/lifecycle';
import type { SceneContext } from '@babylonjs/lite';
import type { Rgb } from '#lib/content/locations';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { Vec3Tuple } from '#lib/engine/shared/math';
import { LatticeSkin } from './lattice-skin';
import type { VoxelFactory } from './factory';
import type { MaterialId } from './town';

/** A box of a mover: where from its middle (`[ahead, up, right]`), its size the same way. */
export type Part = {
    at: Vec3Tuple;
    size: Vec3Tuple;
    material: MaterialId;
    /** A leg, an arm, a tail, a wing: to and fro along one of its mover's axes, at its gait. */
    swing?: { axis: 'ahead' | 'up' | 'right'; reach: number; phase: number };
};

export type Mover = {
    /** The points of its way; at the end it begins again. */
    way: readonly Vec3Tuple[];
    /** Units a second, and how far along it is to begin with. */
    speed: number;
    from: number;
    /** Its own: its colour. */
    seed: number;
    parts: readonly Part[];
    /** How far it rides up and down, if on water. */
    bob?: number;
    /** How fast its swinging parts go (radians a second). */
    gait?: number;
};

const legs = new WeakMap<readonly Vec3Tuple[], number[]>();
/** How far along a way each of its points is. */
const marks = (way: readonly Vec3Tuple[]) => {
    let found = legs.get(way);
    if (!found) {
        found = [0];
        for (let i = 1; i < way.length; i++) found.push(found[i - 1] + Math.hypot(way[i][0] - way[i - 1][0], way[i][2] - way[i - 1][2]));
        legs.set(way, found);
    }
    return found;
};

/** Where a mover is `time` seconds on, and which way it heads (a unit step on the ground). */
export const moverAt = ({ way, speed, from }: Mover, time: number) => {
    const along = marks(way);
    const total = along[along.length - 1];
    const d = (((from + speed * time) % total) + total) % total;
    let i = 1;
    while (i < along.length - 1 && along[i] < d) i++;
    const [a, b] = [way[i - 1], way[i]];
    const long = along[i] - along[i - 1] || 1;
    const k = (d - along[i - 1]) / long;
    return {
        at: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k] as Vec3Tuple,
        heading: [(b[0] - a[0]) / long, (b[2] - a[2]) / long] as const
    };
};

const AXIS_OF = { ahead: 0, up: 1, right: 2 } as const;

/**
 * Every box of every mover now, as the `town` shader's matrices. One `hidden` says is so is
 * drawn as nothing.
 */
export const moverMatrices = (
    movers: readonly Mover[],
    time: number,
    out: Float32Array<ArrayBuffer> = new Float32Array(movers.reduce((n, m) => n + m.parts.length, 0) * 16),
    hidden?: (mover: Mover, at: Vec3Tuple) => boolean
) => {
    let o = 0;
    for (const mover of movers) {
        const {
            at: [x, y, z],
            heading: [fx, fz]
        } = moverAt(mover, time);
        const ride = (mover.bob ?? 0) * Math.sin(time * 1.1 + mover.seed * 40);
        if (hidden?.(mover, [x, y, z])) {
            out.fill(0, o, (o += mover.parts.length * 16));
            continue;
        }
        const step = time * (mover.gait ?? 0) + mover.seed * 40;
        for (const { at, size, material, swing } of mover.parts) {
            const moved: Vec3Tuple = [at[0], at[1], at[2]];
            if (swing) moved[AXIS_OF[swing.axis]] += swing.reach * Math.sin(step + swing.phase);
            const [ahead, up, right] = moved;
            out.set([fx * size[0], 0, fz * size[0], 0], o);
            out.set([0, size[1], 0, mover.seed], o + 4);
            out.set([-fz * size[2], 0, fx * size[2], material], o + 8);
            out.set([x + fx * ahead - fz * right, y + up + ride, z + fz * ahead + fx * right, 1], o + 12);
            o += 16;
        }
    }
    return out;
};

export type MoverSwarmProps = {
    /** Makes the parts this builds for itself; the default calls `new`. */
    make?: Make;
    scene: SceneContext;
    shaders: ShaderLibrary;
    /** The voxel mesh maker of this engine. */
    voxels: VoxelFactory;
    name: string;
    movers: readonly Mover[];
    accent?: Rgb;
    calm?: Rgb;
};

/** A set of movers drawn as one skin of the town's kind. */
export class MoverSwarm extends Lifecycle {
    protected readonly make: Make;
    readonly skin: LatticeSkin;
    private readonly matrices: Float32Array<ArrayBuffer>;
    private time = 0;

    constructor(props: MoverSwarmProps) {
        super();
        this.make = props.make ?? construct;
        const { scene, shaders, voxels, name, movers, accent = [1, 0.04, 0.07], calm = [0.25, 0.85, 1] } = props;
        this.movers = movers;
        this.matrices = moverMatrices(movers, 0);
        this.skin = this.make(LatticeSkin, {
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

    private readonly movers: readonly Mover[];

    /** Their clock set to `time` (seconds since they began), for movers that play once. */
    seek = (time: number) => void (this.time = time);

    /** They go on, drawn or not; the skin is told each frame while it is drawn. */
    update = (dt: number, hidden?: (mover: Mover, at: Vec3Tuple) => boolean) => {
        this.time += dt;
        this.skin.setPacked(moverMatrices(this.movers, this.time, this.matrices, hidden));
        this.skin.update(dt);
    };
}
