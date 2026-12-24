/**
 * What the visor has hold of, picked out in the world (owner, 2026-12-23): a volume of light round each, outlined
 * along its edges. Scanned (cyan): bands of light sweep up and down it. Attacked: the outline is hard and pulses (a shot's own bodies are scanned instead, in green).
 * Added over whatever is behind; light, not blocks. A handful at most.
 */
import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
import {
    addToScene,
    createBox,
    createShaderMaterial,
    removeFromScene,
    setShaderFloat,
    setShaderUniform,
    setThinInstanceCount,
    setThinInstances,
    type Mesh,
    type SceneContext,
    type ShaderMaterial
} from '@babylonjs/lite';
import type { Rgb } from '#lib/content/locations';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { Vec3Tuple } from '#lib/engine/math/math';

/** What the volume is for. */
type MarkMode = 'scan' | 'attack';

/** Something picked out: where its middle is, and why. */
export type Mark = { at: Vec3Tuple; mode: MarkMode; /** Its colour, if not the mode's own (the shot's lock warms as it is charged and fired). */ tone?: Rgb };

/** The colour each is drawn in. */
const TINTS: Readonly<Record<MarkMode, Rgb>> = { scan: [0.35, 0.95, 1], attack: [0.35, 0.95, 1] };

/** The most cubes of a person's body it lays the scan over. */
const BODY_CUBES = 640;

/** How big the volume is round a person standing (their middle is about the volume's middle, a little above it). */
export const FIELD = { wide: 3.6, high: 7.2, lower: 1 } as const;

/** Each as a matrix: across it, up it and out of it, its colour in their spare row, and which it is in the last. */
export const fieldMatrices = (marks: readonly Mark[], capacity: number): Float32Array => {
    const matrices = new Float32Array(capacity * 16);
    marks.slice(0, capacity).forEach(({ at, mode, tone }, i) => {
        const [r, g, b] = tone ?? TINTS[mode];
        matrices.set([FIELD.wide, 0, 0, r], i * 16);
        matrices.set([0, FIELD.high, 0, g], i * 16 + 4);
        matrices.set([0, 0, FIELD.wide, b], i * 16 + 8);
        matrices.set([at[0], at[1] - FIELD.lower, at[2], mode === 'attack' ? 1 : 0], i * 16 + 12);
    });
    return matrices;
};

/** A person's own cubes, scanned: where each is (a figure's matrices), and where their feet are (the pulse runs from there up). */
export type BodyShell = { matrices: Float32Array; feet: number; /** The light's colour, if not the scan's own (a shot's is green). */ tone?: Rgb };

/** How tall a person stands, for the pulse to run the length of (a person is `EYES`, 6.4, and a little more). */
const BODY_HIGH = 7;

/** The shell's matrices with its colour in the spare row, and `scan` as what it is. */
export const shellMatrices = (matrices: Float32Array, [r, g, b]: Rgb): Float32Array => {
    const out = new Float32Array(matrices);
    for (let o = 0; o < out.length; o += 16) {
        if (!out[o + 15]) continue;
        [out[o + 3], out[o + 7], out[o + 11], out[o + 15]] = [r, g, b, 0];
    }
    return out;
};

export type TargetFieldProps = { scene: SceneContext; shaders: ShaderLibrary; capacity?: number };

export class TargetField extends Lifecycle {
    private readonly mesh: Mesh;
    private readonly material: ShaderMaterial;
    /** The same light laid over a person's own cubes, so the scan is on them and not round them. */
    private readonly shell: Mesh;
    private readonly shellMaterial: ShaderMaterial;
    private readonly capacity: number;
    private time = 0;
    private shown = 0;
    private covered = 0;

    constructor(props: TargetFieldProps) {
        super();
        const { scene, shaders, capacity = 8 } = props;
        this.capacity = capacity;
        this.mesh = createBox(scene.surface.engine, { size: 1 });
        this.mesh.name = 'target-field';
        this.mesh.pickable = false;
        this.mesh.renderOrder = 190;
        this.material = createShaderMaterial({
            name: 'target-field',
            ...shaders.get('target'),
            attributes: ['position', 'normal'],
            uniforms: ['view', 'viewProjection', { name: 'time', type: 'f32' }, { name: 'span', type: 'vec4<f32>', defaultValue: [0, 0, 0, 0] }],
            needAlphaBlending: true,
            blendMode: 'additive',
            depthWrite: false,
            backFaceCulling: true
        });
        this.mesh.material = this.material;
        setThinInstances(this.mesh, new Float32Array(capacity * 16), capacity);
        setThinInstanceCount(this.mesh, 0);
        addToScene(scene, this.mesh);
        this.shell = createBox(scene.surface.engine, { size: 1 });
        this.shell.name = 'target-body';
        this.shell.pickable = false;
        this.shell.renderOrder = 191;
        this.shellMaterial = createShaderMaterial({
            name: 'target-body',
            ...shaders.get('target'),
            attributes: ['position', 'normal'],
            uniforms: ['view', 'viewProjection', { name: 'time', type: 'f32' }, { name: 'span', type: 'vec4<f32>', defaultValue: [0, 0, 0, 0] }],
            needAlphaBlending: true,
            blendMode: 'additive',
            depthWrite: false,
            backFaceCulling: true
        });
        this.shell.material = this.shellMaterial;
        setThinInstances(this.shell, new Float32Array(BODY_CUBES * 16), BODY_CUBES);
        setThinInstanceCount(this.shell, 0);
        addToScene(scene, this.shell);
        this.ownSubscriber(() => {
            removeFromScene(scene, this.mesh);
            removeFromScene(scene, this.shell);
        });
    }

    /** How many are picked out now. */
    get count() {
        return this.shown;
    }

    /** A frame: these are picked out (none: nothing is), and time passes. */
    show = (marks: readonly Mark[], dt: number, body?: BodyShell) => {
        this.time += dt;
        setShaderFloat(this.material, 'time', this.time);
        setShaderFloat(this.shellMaterial, 'time', this.time);
        const cubes = body ? Math.min(BODY_CUBES, body.matrices.length / 16) : 0;
        if (body && cubes) {
            setThinInstances(this.shell, shellMatrices(body.matrices, body.tone ?? TINTS.scan).subarray(0, BODY_CUBES * 16), cubes);
            setShaderUniform(this.shellMaterial, 'span', [body.feet, BODY_HIGH, 0, 0]);
        }
        if (cubes !== this.covered) setThinInstanceCount(this.shell, cubes);
        this.covered = cubes;
        const n = Math.min(marks.length, this.capacity);
        if (n) setThinInstances(this.mesh, fieldMatrices(marks, this.capacity), n);
        if (n !== this.shown) setThinInstanceCount(this.mesh, n);
        this.shown = n;
    };
}
