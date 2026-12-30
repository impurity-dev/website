/**
 * What the visor has hold of, picked out in the world (owner, 2026-12-23): a volume of light round each, outlined
 * along its edges. Scanned (cyan): bands of light sweep up and down it. Attacked: the outline is hard and pulses (a shot's own bodies are scanned instead, in green).
 * Added over whatever is behind; light, not blocks. A handful at most.
 */
import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
import { createBox, createShaderMaterial, setShaderFloat, setShaderUniform, type Mesh, type SceneContext, type ShaderMaterial } from '@babylonjs/lite';
import type { Rgb } from '#lib/content/locations';
import type { Instanced } from '#lib/engine/instancing/batch';
import { InstancedMesh } from '#lib/engine/instancing/instanced-mesh';
import { Pool } from '#lib/engine/instancing/pool';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { Vec3Tuple } from '#lib/engine/math/math';

/** What the volume is for. */
type MarkMode = 'scan' | 'attack';

/** What to pick out: where its middle is, and why. */
export type MarkSpec = { at: Vec3Tuple; mode: MarkMode; /** Its colour, if not the mode's own (the shot's lock warms as it is charged and fired). */ tone?: Rgb };

/** The colour each is drawn in. */
const TINTS: Readonly<Record<MarkMode, Rgb>> = { scan: [0.35, 0.95, 1], attack: [0.35, 0.95, 1] };

/** The most cubes of a person's body it lays the scan over. */
const BODY_CUBES = 640;

/** How big the volume is round a person standing (their middle is about the volume's middle, a little above it). */
export const FIELD = { wide: 3.6, high: 7.2, lower: 1 } as const;

/** One volume of light round a person: across it, up it and out of it, its colour in their spare row, and which it is in the last. */
export class Mark implements Instanced {
    private spec: MarkSpec = { at: [0, 0, 0], mode: 'scan' };
    private dirty = true;

    get changed() {
        return this.dirty;
    }

    set = (spec: MarkSpec) => {
        this.spec = spec;
        this.dirty = true;
    };

    writeMatrix = (out: Float32Array, offset: number) => {
        const { at, mode, tone } = this.spec;
        const [r, g, b] = tone ?? TINTS[mode];
        out.set([FIELD.wide, 0, 0, r], offset);
        out.set([0, FIELD.high, 0, g], offset + 4);
        out.set([0, 0, FIELD.wide, b], offset + 8);
        out.set([at[0], at[1] - FIELD.lower, at[2], mode === 'attack' ? 1 : 0], offset + 12);
    };

    settle = () => {
        this.dirty = false;
    };
}

export type MarkPoolProps = { scene: SceneContext; mesh: Mesh; capacity: number };

/** A fixed number of marks, made once; `place` sets the first few and draws them. */
export class MarkPool extends Pool<Mark> {
    constructor(props: MarkPoolProps) {
        super({ scene: props.scene, mesh: props.mesh, items: Array.from({ length: props.capacity }, () => new Mark()) });
    }

    place = (marks: readonly MarkSpec[]) => {
        const n = Math.min(marks.length, this.capacity);
        for (let i = 0; i < n; i++) this.items[i].set(marks[i]);
        this.fill(n);
    };
}

/** A person's own cubes, scanned: where each is (a figure's matrices), and where their feet are (the pulse runs from there up). */
export type BodyShell = { matrices: Float32Array; feet: number; /** The light's colour, if not the scan's own (a shot's is green). */ tone?: Rgb };

/** How tall a person stands, for the pulse to run the length of (a person is `EYES`, 6.4, and a little more). */
const BODY_HIGH = 7;

/** Write the shell's matrices (a person's own cubes) with its colour in the spare row, and `scan` as what it is; a cube that is not there stays nothing. */
export const writeShell = (out: Float32Array, matrices: Float32Array, [r, g, b]: Rgb, cubes: number) => {
    out.set(matrices.subarray(0, cubes * 16));
    for (let o = 0; o < cubes * 16; o += 16) {
        if (!out[o + 15]) continue;
        [out[o + 3], out[o + 7], out[o + 11], out[o + 15]] = [r, g, b, 0];
    }
};

export type ShellCloudProps = { scene: SceneContext; mesh: Mesh };

/** The same light laid over a person's own cubes, so the scan is on them and not round them. */
export class ShellCloud extends InstancedMesh {
    private readonly cubes = new Float32Array(BODY_CUBES * 16);

    constructor(props: ShellCloudProps) {
        super(props);
        this.lay(this.cubes, BODY_CUBES);
        this.showFirst(0);
    }

    /** Lay the scan over `body`'s cubes (at most `BODY_CUBES`). */
    cover = (matrices: Float32Array, tone: Rgb, count: number) => {
        writeShell(this.cubes, matrices, tone, count);
        this.lay(this.cubes, count);
    };

    /** Take the scan off. */
    clear = () => this.showFirst(0);
}

export type TargetFieldProps = { scene: SceneContext; shaders: ShaderLibrary; capacity?: number };

const targetMesh = (scene: SceneContext, shaders: ShaderLibrary, name: string, order: number): { mesh: Mesh; material: ShaderMaterial } => {
    const mesh = createBox(scene.surface.engine, { size: 1 });
    mesh.name = name;
    mesh.renderOrder = order;
    const material = createShaderMaterial({
        name,
        ...shaders.get('target'),
        attributes: ['position', 'normal'],
        uniforms: ['view', 'viewProjection', { name: 'time', type: 'f32' }, { name: 'span', type: 'vec4<f32>', defaultValue: [0, 0, 0, 0] }],
        needAlphaBlending: true,
        blendMode: 'additive',
        depthWrite: false,
        backFaceCulling: true
    });
    mesh.material = material;
    return { mesh, material };
};

export class TargetField extends Lifecycle {
    private readonly marks: MarkPool;
    private readonly shell: ShellCloud;
    private readonly material: ShaderMaterial;
    private readonly shellMaterial: ShaderMaterial;
    private time = 0;

    constructor(props: TargetFieldProps) {
        super();
        const { scene, shaders, capacity = 8 } = props;
        const field = targetMesh(scene, shaders, 'target-field', 190);
        const body = targetMesh(scene, shaders, 'target-body', 191);
        this.material = field.material;
        this.shellMaterial = body.material;
        this.marks = this.own(new MarkPool({ scene, mesh: field.mesh, capacity }));
        this.shell = this.own(new ShellCloud({ scene, mesh: body.mesh }));
    }

    /** How many are picked out now. */
    get count() {
        return this.marks.count;
    }

    /** A frame: these are picked out (none: nothing is), and time passes. */
    show = (marks: readonly MarkSpec[], dt: number, body?: BodyShell) => {
        this.time += dt;
        setShaderFloat(this.material, 'time', this.time);
        setShaderFloat(this.shellMaterial, 'time', this.time);
        const cubes = body ? Math.min(BODY_CUBES, body.matrices.length / 16) : 0;
        if (body && cubes) {
            this.shell.cover(body.matrices, body.tone ?? TINTS.scan, cubes);
            setShaderUniform(this.shellMaterial, 'span', [body.feet, BODY_HIGH, 0, 0]);
        } else this.shell.clear();
        this.marks.place(marks);
    };
}
