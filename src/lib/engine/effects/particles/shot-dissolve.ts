/**
 * What the shot takes (docs/features/opening.md): the body is cubes, and a noise front eats them
 * away from the top down. The whole body is matrix code in the beam's colour (`BEAM_COLOUR`, the
 * arm's own) from the first frame, and each cube wears away where it stands as the front passes, shrinking to nothing; none falls. Under reduced motion nothing shrinks or falls: the
 * body stands and fades to the beam's colour. A handful of bodies at most, so the matrices are rebuilt on the CPU.
 */
import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
import { rng } from '#lib/core/data/rng';
import {
    addToScene,
    createBox,
    createShaderMaterial,
    removeFromScene,
    setShaderUniform,
    setThinInstanceCount,
    setThinInstances,
    type Mesh,
    type SceneContext,
    type ShaderMaterial
} from '@babylonjs/lite';
import { BEAM_COLOUR } from '#lib/engine/effects/beam-colour';
import { chunkMatrices, type Chunk } from '#lib/engine/effects/particles/debris';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { Vec3Tuple } from '#lib/engine/math/math';

/** The dissolve (a person here stands 6.4 tall, `EYES`, and the body is nine cubes high): a cube's edge, how much of the front's travel a cube takes to go, how far a cube lifts as it goes (it never falls: it is code, not rubble), and how long it all takes. */
export const DISSOLVE = { cube: 0.72, band: 0.45, lift: 0.5, seconds: 1.1 } as const;

/** A cube of the body: where it sits about the feet, and the progress at which the front reaches it. */
export type Cube = { at: Vec3Tuple; reaches: number; /** Its own edge, if not the body's standard cube (a body of its own cubes). */ size?: number };

/** How tall the body stands, in cubes. */
const HEIGHT = 9;

/**
 * A person as cubes, seeded: a head, a torso, arms out a little and legs, each cube given the
 * progress at which the front reaches it, the top first with noise across it.
 */
export const bodyCubes = (seed: number): Cube[] => {
    const random = rng(seed);
    const cells: [number, number, number][] = [];
    for (let y = 0; y < HEIGHT; y++) {
        // legs apart; a torso three wide with the arms out at the shoulders; a head
        const xs = y < 4 ? [-1, 1] : y < 7 ? (y < 6 ? [-2, -1, 0, 1, 2] : [-1, 0, 1]) : [0];
        for (const x of xs) cells.push([x, y, 0]);
    }
    return cells.map(([x, y, z]) => ({
        at: [x * DISSOLVE.cube, y * DISSOLVE.cube, z * DISSOLVE.cube],
        // 0 reaches the top first, 1 the feet last, shaken by noise: a front, not a sweep
        reaches: Math.min(1, Math.max(0, (1 - y / HEIGHT) * 0.6 + random() * 0.4))
    }));
};

/**
 * A body's own cubes (a figure's matrices, in the world) as what dissolves, about `at`: each as one cube of its volume's
 * edge, the front reaching the top first with noise across it, as `bodyCubes`'. None for the cubes that are not there.
 */
export const cubesOfBody = (matrices: Float32Array, at: Vec3Tuple, seed: number): Cube[] => {
    const random = rng(seed);
    const parts: { at: Vec3Tuple; size: number }[] = [];
    for (let o = 0; o + 15 < matrices.length; o += 16) {
        const [w, h, d] = [0, 4, 8].map((c) => Math.hypot(matrices[o + c], matrices[o + c + 1], matrices[o + c + 2]));
        const size = Math.cbrt(w * h * d);
        if (size > 0.01) parts.push({ at: [matrices[o + 12], matrices[o + 13], matrices[o + 14]], size });
    }
    const low = Math.min(...parts.map((p) => p.at[1]));
    const high = Math.max(...parts.map((p) => p.at[1]), low + 1);
    return parts.map((p) => ({
        at: [p.at[0] - at[0], p.at[1] - at[1], p.at[2] - at[2]],
        reaches: Math.min(1, Math.max(0, (1 - (p.at[1] - low) / (high - low)) * 0.6 + random() * 0.4)),
        size: p.size * 1.15
    }));
};

/** How far the dissolve has gone `age` seconds in (0 whole, 1 gone): slow to start, quick through the middle. */
export const dissolvedAt = (age: number): number => {
    const t = Math.min(1, Math.max(0, age / DISSOLVE.seconds));
    return t * t * (3 - 2 * t);
};

/**
 * The cubes to draw of a body standing at `at`, `progress` through its dissolve: whole ahead of the
 * front, shrinking where it stands as it passes (code, never falling), gone once past. Reduced: whole until gone.
 */
export const dissolveChunks = (at: Vec3Tuple, cubes: readonly Cube[], progress: number, reduced = false): Chunk[] => {
    const front = progress * (1 + DISSOLVE.band);
    return cubes.flatMap(({ at: offset, reaches, size }) => {
        const past = front - reaches;
        const edge = size ?? DISSOLVE.cube;
        const place = (lift: number, size: number, spin: number): Chunk => ({ at: [at[0] + offset[0], at[1] + offset[1] + lift, at[2] + offset[2]], spin, size });
        if (reduced) return progress >= 1 ? [] : [place(0, edge, 0)];
        if (past <= 0) return [place(0, edge, 0)];
        if (past >= DISSOLVE.band) return [];
        const gone = past / DISSOLVE.band;
        return [place(gone * DISSOLVE.lift, edge * (1 - gone * 0.95), 0)];
    });
};

export type DissolveProps = {
    scene: SceneContext;
    shaders: ShaderLibrary;
    /** How many cubes it can draw at once (a body is some thirty). */
    capacity: number;
    /** Whether less motion is asked for: a fade, no sparks. */
    reduced?: boolean;
    /** What it turns to (over-bright, for a shader): the beam's colour unless it is something else's. */
    colour?: readonly [number, number, number];
};

export class Dissolve extends Lifecycle {
    /** Seconds the code has been raining, for the glyphs to change by. */
    private time = 0;
    private readonly mesh: Mesh;
    private readonly material: ShaderMaterial;
    private readonly bodies = new Map<number, { at: Vec3Tuple; age: number; cubes: Cube[] }>();
    private readonly capacity: number;
    private readonly reduced: boolean;

    constructor(props: DissolveProps) {
        super();
        const { scene, shaders, capacity, reduced = false, colour = BEAM_COLOUR.hdr } = props;
        this.capacity = capacity;
        this.reduced = reduced;
        this.mesh = createBox(scene.surface.engine, { size: 1 });
        this.mesh.name = 'dissolve';
        this.mesh.pickable = false;
        this.material = createShaderMaterial({
            name: 'dissolve',
            ...shaders.get('dissolve'),
            attributes: ['position', 'normal'],
            uniforms: [
                'view',
                'viewProjection',
                'cameraPosition',
                { name: 'beam', type: 'vec3<f32>', defaultValue: [...colour] },
                // the cube's whole edge; how far the reduced-motion fade has gone; the time, for the code to change by
                { name: 'look', type: 'vec4<f32>', defaultValue: [DISSOLVE.cube, 0, 0, 0] }
            ],
            backFaceCulling: true
        });
        this.mesh.material = this.material;
        setThinInstances(this.mesh, new Float32Array(capacity * 16), capacity);
        setThinInstanceCount(this.mesh, 0);
        addToScene(scene, this.mesh);
        this.ownSubscriber(() => removeFromScene(scene, this.mesh));
    }

    /** What is being dissolved, by the id it was begun with. */
    get count() {
        return this.bodies.size;
    }

    /** A body begins to dissolve where it stands (`id`: the process, so one is not begun twice); `body` is its own matrices, or the cubes themselves. */
    begin = (id: number, at: Vec3Tuple, body?: Float32Array | readonly Cube[]) => {
        if (this.bodies.has(id)) return;
        const cubes = !body ? bodyCubes(id) : body instanceof Float32Array ? cubesOfBody(body, at, id) : [...body];
        this.bodies.set(id, { at, age: 0, cubes });
    };

    /** Time passes: each body is eaten further, and the finished ones are gone. */
    step = (dt: number) => {
        const chunks: Chunk[] = [];
        let fade = 0;
        for (const [id, body] of this.bodies) {
            body.age += dt;
            const progress = dissolvedAt(body.age);
            if (body.age >= DISSOLVE.seconds) this.bodies.delete(id);
            else chunks.push(...dissolveChunks(body.at, body.cubes, progress, this.reduced));
            fade = Math.max(fade, progress);
        }
        this.time += this.reduced ? 0 : dt;
        // a cube is code once it is smaller than the least of them (the body's own cubes differ)
        const least = Math.min(DISSOLVE.cube, ...[...this.bodies.values()].flatMap((b) => b.cubes.map((c) => (c.size ?? DISSOLVE.cube) * 1.5)));
        setShaderUniform(this.material, 'look', [least, this.reduced ? fade : 0, this.time, 0]);
        const n = Math.min(chunks.length, this.capacity);
        if (n) setThinInstances(this.mesh, chunkMatrices(chunks, this.capacity), n);
        setThinInstanceCount(this.mesh, n);
    };
}
