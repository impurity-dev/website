/**
 * The kart loop in the back hall, seen from the deck high over it: five karts on an oval, each one
 * mesh of parts (body, nose, four wheels, seat, wing and its struts, lamps, steering wheel) drawn by
 * the `kart` shader, each with a driver sat in it (`drivers`, the city's jointed people). This says
 * where each stands (from the cluster's `Snapshot`, `track.ts`) and what it is to the cluster;
 * the rules are `track.ts`, never here.
 */
import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
import { Batch, type Instanced } from '#lib/engine/instancing/batch';
import { createBox, createShaderMaterial, setShaderFloat, setShaderUniform, type SceneContext, type ShaderMaterial } from '@babylonjs/lite';
import type { Rgb } from '#lib/content/locations';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { dressed, type Person } from '#lib/engine/voxels/figures/person';
import type { Frame } from '#lib/engine/voxels/town';
import { courseAt, heightAt, slopeAt } from './course';
import { AMBER, CYAN, PINK, VIOLET, glow } from '#lib/visit/arcade/look/arcade-theme';
import { HALL } from '#lib/visit/arcade/room/room';
import type { Kart, Snapshot } from './track';

/** What a kart is to the cluster, as the shader takes it. */
export const ROLES = { down: 0, following: 1, leading: 2, cutOff: 3 } as const;

/** A kart's size on the floor: across, long (a person sat in it is some six units tall). */
export const KART = { width: 3.4, length: 5.6, driverAt: 0.5, seat: 3 } as const;

/** Each kart's own colour: five hues round the wheel, none of them our light's warm white. */
export const TINTS: readonly Rgb[] = [PINK, CYAN, AMBER, VIOLET, glow(0.4)];

/** The parts of a kart: the shader's number for it, where its middle is, and its size (across, up, along). */
export type Part = { part: number; at: Vec3Tuple; size: Vec3Tuple };
export const PARTS: readonly Part[] = [
    { part: 0, at: [0, 0.85, -0.2], size: [2.6, 0.8, 4.2] },
    { part: 1, at: [0, 0.8, 2.9], size: [1.9, 0.6, 2.2] },
    ...([-1, 1] as const).flatMap((side): Part[] => [
        { part: 2, at: [side * 1.7, 0.75, -1.6], size: [0.7, 1.5, 1.5] },
        { part: 2, at: [side * 1.7, 0.75, 2.7], size: [0.7, 1.5, 1.5] },
        { part: 3, at: [side * 1.2, 2, -2.5], size: [0.2, 1.4, 0.25] },
        { part: 5, at: [side * 0.6, 0.95, 4.05], size: [0.5, 0.4, 0.15] }
    ]),
    { part: 3, at: [0, 2.8, -2.6], size: [3.4, 0.25, 1.1] },
    { part: 4, at: [0, 1.9, -1.5], size: [1.9, 1.7, 0.4] },
    { part: 6, at: [0, 2.2, 0.9], size: [1.1, 0.15, 0.8] }
];

/** Whether a kart that was `was` laps round and is now `now` has made a lap: the line crossed in the run of things, not a jump (a heal puts them on). */
export const madeLap = (was: number | undefined, now: number) => was !== undefined && Math.floor(now) > Math.floor(was) && now - was < 0.25;

/** What a kart is to the cluster: leading, following, down, or cut off on the smaller side. */
export const roleOf = (kart: Kart, snap: Snapshot): number => {
    if (!kart.alive) return ROLES.down;
    if (kart.id === snap.leader) return ROLES.leading;
    return snap.state === 'partitioned' && kart.side === 1 ? ROLES.cutOff : ROLES.following;
};

/** How far round the loop a kart is shown: its own lap plus a small offset so they do not stack. */
export const shownAt = (kart: Kart) => kart.progress + kart.id * 0.035;

/** Where a kart stands on the loop (in the room's measures) and which way it faces. */
export const kartRoom = (kart: Kart) => {
    const p = shownAt(kart);
    const { at, forward } = courseAt(p, (kart.id - 2) / 2);
    return {
        at: [at[0], -HALL.pit + heightAt(p), at[1]] as Vec3Tuple,
        forward: [forward[0], forward[1]] as [number, number],
        /** How steeply it climbs along the way it faces. */
        slope: slopeAt(p)
    };
};

/** A kart's pose in the world: where its floor point is, and the ground directions along and across it. */
export const kartPose = (frame: Frame, kart: Kart) => {
    const { at, forward, slope } = kartRoom(kart);
    const world = (v: [number, number]): Vec3Tuple => [v[0] * frame.x[0] + v[1] * frame.z[0], 0, v[0] * frame.x[2] + v[1] * frame.z[2]];
    return {
        at: frame.at(at),
        forward: world(forward),
        across: world([-forward[1], forward[0]]),
        slope
    };
};

type KartPose = ReturnType<typeof kartPose>;

type KartPartProps = { part: Part };

/** One part of a kart (its body, a wheel, the wing), set where the kart is: tipped to the slope it is on. */
export class KartPart implements Instanced {
    private pose: KartPose | undefined;
    private dirty = true;

    constructor(private readonly props: KartPartProps) {}

    get changed() {
        return this.dirty;
    }

    set = (pose: KartPose) => {
        this.pose = pose;
        this.dirty = true;
    };

    /** Babylon layout, the part's number in the first column's `w`. */
    writeMatrix = (out: Float32Array, offset: number) => {
        if (!this.pose) return void out.fill(0, offset, offset + 16);
        const { at, forward, across, slope } = this.pose;
        const {
            part,
            at: [px, py, pz],
            size: [w, h, l]
        } = this.props.part;
        // tipped to the slope it is on: along is forward and up, up is back and up
        const run = Math.hypot(1, slope);
        const [c, n] = [1 / run, slope / run];
        out.set(
            [
                across[0] * w,
                0,
                across[2] * w,
                part,
                -forward[0] * n * h,
                c * h,
                -forward[2] * n * h,
                0,
                forward[0] * c * l,
                n * l,
                forward[2] * c * l,
                0,
                at[0] + across[0] * px + forward[0] * c * pz - forward[0] * n * py,
                at[1] + c * py + n * pz,
                at[2] + across[2] * px + forward[2] * c * pz - forward[2] * n * py,
                1
            ],
            offset
        );
    };

    settle = () => {
        this.dirty = false;
    };
}

type KartBatchProps = { scene: SceneContext; shaders: ShaderLibrary; index: number; tint: Rgb };

/** One kart: its parts drawn in one call (its role and tint are its own, so it has its own mesh). Starts hidden. */
export class KartBatch extends Batch<KartPart> {
    readonly material: ShaderMaterial;
    private time = 0;

    constructor(props: KartBatchProps) {
        const { scene, shaders, index, tint } = props;
        const mesh = createBox(scene.surface.engine, { size: 1 });
        mesh.name = `kart-${index}`;
        const material = createShaderMaterial({
            name: `kart-${index}`,
            ...shaders.get('kart'),
            attributes: ['position', 'normal'],
            uniforms: [
                'view',
                'viewProjection',
                { name: 'time', type: 'f32' },
                { name: 'role', type: 'f32', defaultValue: 1 },
                { name: 'tint', type: 'vec3<f32>', defaultValue: [...tint] }
            ]
        });
        mesh.material = material;
        super({ scene, mesh, items: PARTS.map((part) => new KartPart({ part })) });
        this.material = material;
        this.setActive(false);
    }

    update = (dt: number) => {
        this.time += dt;
        setShaderFloat(this.material, 'time', this.time);
    };

    /** Put the kart where the cluster has it. */
    place = (frame: Frame, kart: Kart) => {
        const pose = kartPose(frame, kart);
        for (const part of this.items) part.set(pose);
        this.sync();
    };
}

/** The drivers: one sat in each kart that runs, hands on the wheel, in a helmet of their kart's hue. */
export const DRIVERS: readonly Person[] = TINTS.map((_, i) => ({
    at: [0, 0, 0],
    faces: [0, 1],
    pose: 'sit',
    seat: KART.seat,
    look: dressed(0.1 + i * 0.19, { head: 'hood', height: 0.92 })
}));

/** Where the drivers sit (in the room's measures) for a snapshot: one for each kart, a down one on its seat too. */
export const driversAt = (snap: Snapshot): Person[] =>
    snap.karts.map((kart, i) => {
        const { at, forward } = kartRoom(kart);
        return {
            ...DRIVERS[i],
            at: [at[0] - forward[0] * 0.6, at[1] + KART.driverAt, at[2] - forward[1] * 0.6] as Vec3Tuple,
            faces: forward
        };
    });

export type KartsProps = {
    scene: SceneContext;
    shaders: ShaderLibrary;
    frame: Frame;
    /** Told as a kart makes a lap, and where the line is (in the world). */
    onLap?: (lap: { kart: number }) => void;
};

export class Karts extends Lifecycle {
    private readonly karts: KartBatch[];
    private shown = false;
    /** Each kart's lap as last shown: a new one is a lap made. */
    private readonly laps: (number | undefined)[] = TINTS.map(() => undefined);

    private readonly frame: Frame;
    private readonly onLap: (lap: { kart: number }) => void;

    constructor(props: KartsProps) {
        super();
        const { scene, shaders, frame, onLap = () => {} } = props;
        this.frame = frame;
        this.onLap = onLap;
        this.karts = TINTS.map((tint, index) => this.own(new KartBatch({ scene, shaders, index, tint })));
    }

    /** Put each kart where the cluster has it. */
    show = (snap: Snapshot) => {
        snap.karts.forEach((kart, i) => {
            // a lap made is the line crossed in the run of things, not a jump (a heal puts them on)
            const now = shownAt(kart);
            const was = this.laps[i];
            if (madeLap(was, now)) this.onLap({ kart: i });
            this.laps[i] = now;
            const batch = this.karts[i];
            batch.place(this.frame, kart);
            setShaderFloat(batch.material, 'role', roleOf(kart, snap));
            setShaderUniform(batch.material, 'tint', [...TINTS[i]]);
        });
    };

    setActive = (active: boolean) => {
        this.shown = active;
        for (const kart of this.karts) kart.setActive(active);
    };

    update = (dt: number) => {
        for (const kart of this.karts) kart.update(dt);
    };
}
