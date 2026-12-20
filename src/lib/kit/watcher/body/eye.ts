import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
import {
    addToScene,
    createBox,
    createShaderMaterial,
    removeFromScene,
    setShaderFloat,
    setShaderUniform,
    setShaderVector3,
    setThinInstanceCount,
    setThinInstances,
    type Mesh,
    type SceneContext,
    type ShaderMaterial
} from '@babylonjs/lite';
import type { WatcherSnapshot } from '#lib/kit/watcher/watcher';
import type { BeamShape } from '#lib/engine/effects/light/beam';
import { add3, len3, scale3, sub3 } from '#lib/engine/voxels/shapes';
import { mawCells, MawPart } from '#lib/engine/voxels/figures/maw';
import { composeToArray, type Vec3Tuple } from '#lib/engine/math/math';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import { EYE_SCALE, IN_YOUR_PATH, irisOffset, PERCHES, placeEye, screenToWorld, searchPoint, type ScreenPoint, type View } from '#lib/engine/scene/framing';
import type { HostEye } from '#lib/engine/scene/realm';
import { AT_REST, easeMood, eyeMood, type EyeMood } from './eye-mood';

export type EyeVoxel = {
    part: MawPart;
    /** Face radii (beam: x = angle fraction, y = spread fraction). */
    p: Vec3Tuple;
    size: number;
    seed: number;
};

const TENDRILS = 16;

/**
 * Every block of the Watcher's face in a unit-radius local frame facing +Z: the shared maw
 * (rings of fangs, throat, ringed iris and slit), with roots out of its lip. A drone's is the
 * same with one ring (`rings`), no roots and `limbs` folded under it.
 */
export const buildEyeVoxels = (random: () => number = Math.random, options: { rings?: number; roots?: number; limbs?: number } = {}): EyeVoxel[] =>
    mawCells({
        rings: options.rings,
        roots: options.roots ?? TENDRILS,
        limbs: options.limbs,
        seed: Math.floor(random() * 1e6) + 1,
        shut: 0.6
    });

/** Part and seed ride in the matrix's spare fourth row. */
export const packEye = (voxels: readonly EyeVoxel[]) => {
    const matrices = new Float32Array(voxels.length * 16);
    voxels.forEach(({ part, p, size, seed }, i) => {
        const o = i * 16;
        composeToArray([size, size, size], [0, 0, 0, 1], p, matrices, o);
        matrices[o + 3] = part;
        matrices[o + 7] = seed;
    });
    return { matrices, count: voxels.length };
};

/** Seconds a drawn eye takes to form once it is let be seen. */
const FORMING = 2.5;

export type EyeFrame = {
    snapshot: WatcherSnapshot | undefined;
    view: View;
    host?: HostEye;
};

export type WatcherEyeProps = { scene: SceneContext; shaders: ShaderLibrary };

/**
 * Draws the Watcher in whichever realm is showing. It hangs in front of the camera and
 * eases between moods; where a realm has its own eye, this only casts that eye's beam.
 */
export class WatcherEye extends Lifecycle {
    private readonly mesh: Mesh;
    private readonly material: ShaderMaterial;
    private readonly total: number;
    private time = 0;
    private current: EyeMood = AT_REST;
    private visible = false;
    /** How far a drawn host eye has formed: all of it, unless it has been put away. */
    private formed = 1;

    constructor(props: WatcherEyeProps) {
        super();
        const { scene, shaders } = props;
        this.mesh = createBox(scene.surface.engine, { size: 1 });
        this.mesh.name = 'watcher';
        this.mesh.pickable = false;
        const vector = (name: string) => ({ name, type: 'vec3<f32>' as const });
        const scalar = (name: string) => ({ name, type: 'f32' as const });
        this.material = createShaderMaterial({
            name: 'watcher',
            ...shaders.get('watcher'),
            attributes: ['position', 'normal'],
            uniforms: [
                'view',
                'viewProjection',
                scalar('time'),
                vector('eyeCentre'),
                vector('eyeRight'),
                vector('eyeUp'),
                vector('eyeNormal'),
                scalar('eyeSize'),
                { name: 'gaze', type: 'vec2<f32>' },
                scalar('pupil'),
                scalar('assemble'),
                scalar('lid'),
                scalar('body'),
                scalar('unfold'),
                scalar('twitch'),
                { name: 'tint', type: 'vec3<f32>' as const, defaultValue: [1, 0.04, 0.07] }
            ]
        });
        this.mesh.material = this.material;

        const { matrices, count } = packEye(buildEyeVoxels());
        this.total = count;
        setThinInstances(this.mesh, matrices, count);
        addToScene(scene, this.mesh);
        this.ownSubscriber(() => removeFromScene(scene, this.mesh));
        setThinInstanceCount(this.mesh, 0);
    }

    get mood() {
        return this.current;
    }

    /** Put it out of the world altogether; it forms again when next it is let be seen. */
    hide = () => {
        this.current = AT_REST;
        this.formed = 0;
        this.visible = false;
        setThinInstanceCount(this.mesh, 0);
    };

    update = (dt: number, { snapshot, view, host }: EyeFrame): BeamShape | undefined => {
        this.time += dt;
        const wanted = eyeMood(snapshot);
        this.current = easeMood(this.current, wanted, dt);
        // a drawn host eye hangs in the world all the time, half open at rest
        const drawn = host?.drawn === true;
        this.formed = Math.min(1, this.formed + dt / FORMING);
        const mood = drawn ? { ...this.current, assemble: this.formed, lid: Math.max(this.current.lid, 0.45) } : this.current;

        // another host's eye is already in the world, with nothing of ours to draw
        const visible = drawn || (host ? mood.beam : mood.assemble) > 0.02;
        if (visible !== this.visible) {
            this.visible = visible;
            setThinInstanceCount(this.mesh, visible ? this.total : 0);
        }
        if (!visible) return undefined;

        const intercepting = snapshot?.kind === 'intercept';
        const perch = intercepting ? IN_YOUR_PATH : PERCHES[(snapshot?.appearance ?? 0) % PERCHES.length];
        const screen = host?.screen ?? perch;
        const placement = host?.placement ?? placeEye(view, perch, intercepting ? EYE_SCALE.intercept : EYE_SCALE.idle);

        const look = searchPoint(this.time);
        // when it stares, the beam falls just short of the lens rather than filling it
        const target: ScreenPoint = [look[0] * (1 - mood.stare), look[1] * (1 - mood.stare) - 0.45 * mood.stare];
        const depth = Math.hypot(...view.pose.target.map((v, i) => v - view.pose.position[i]));
        // a distant host eye reaches further toward the camera, or its beam is too small to see
        const reach = depth * (host ? 0.65 : 1) * (1 - 0.75 * mood.stare);
        const beamEnd = screenToWorld(view, target, Math.max(6, reach));

        const { material } = this;
        setShaderFloat(material, 'time', this.time);
        setShaderVector3(material, 'eyeCentre', placement.centre);
        setShaderVector3(material, 'eyeRight', placement.right);
        setShaderVector3(material, 'eyeUp', placement.up);
        setShaderVector3(material, 'eyeNormal', placement.normal);
        setShaderFloat(material, 'eyeSize', placement.size);
        setShaderUniform(material, 'gaze', irisOffset(screen, look, mood.stare));
        setShaderFloat(material, 'pupil', 1.35 - 0.8 * mood.stare);
        setShaderFloat(material, 'assemble', mood.assemble);
        setShaderFloat(material, 'lid', mood.lid);
        setShaderFloat(material, 'body', host && !drawn ? 0 : 1);

        if (mood.beam <= 0.02) return undefined;
        const apex = add3(placement.centre, scale3(placement.normal, placement.size * 0.3));
        return {
            apex,
            tip: beamEnd,
            radius: Math.max(2.5, len3(sub3(beamEnd, apex)) * 0.13),
            power: mood.beam * 0.75
        };
    };
}
