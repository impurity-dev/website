import { construct, type Make } from '#lib/core/make';
import { Lifecycle } from '#lib/core/lifecycle';
import {
    addToScene,
    createBox,
    createShaderMaterial,
    removeFromScene,
    setShaderFloat,
    setShaderUniform,
    setShaderVector3,
    setThinInstances,
    type Mesh,
    type SceneContext,
    type ShaderMaterial
} from '@babylonjs/lite';
import type { Rgb } from '#lib/content/locations';
import type { WatcherSnapshot } from './watcher';
import { Beam } from '#lib/engine/effects/beam';
import type { Spot } from '#lib/engine/effects/spotlights';
import type { Vec3Tuple } from '#lib/engine/shared/math';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import { add3, cross3, len3, lerp3, norm3, scale3, sub3 } from '#lib/engine/voxels/shapes';
import { screenToWorld, searchPoint, type View } from '#lib/engine/scene/framing';
import { DOWN_SECONDS, DRONE_COUNT, type DroneFleet } from './drone-fleet';
import { divePosition, droneState, overTops, type Air } from './flight';
import type { Patrol } from '#lib/engine/scene/realm';
import { huntLevel } from './hunt-level';
import { beamFlicker, nearness, rounds, slowLid, twitch, unfold } from './horror';
import { buildEyeVoxels, packEye } from './eye';
import { LIMB } from '#lib/engine/voxels/maw';
import { rng } from '#lib/engine/shared/rng';

const PATROL_TINT: Rgb = [0.55, 0.72, 1];
const HUNT_TINT: Rgb = [1, 0.12, 0.1];
/** The light of a drone's face: the Watcher's own crimson, dim on patrol and bright when it hunts. */
const FACE_PATROL: Rgb = [0.5, 0.05, 0.07];
const FACE_HUNT: Rgb = [1, 0.12, 0.1];
/** A drone's face is a small Watcher: its radius in the world, and where the beam leaves it. */
const FACE_SIZE = 1.9;
/** Seconds for position and temper to catch up with where they should be. */
const LAG = 0.55;
/** Radius of the pool each searchlight lays down. */
const POOL = 6;
/** How far into a dive the drone is near enough to be in the air you stand in. */
const DIVE_FREE = 0.7;

type Drone = {
    face: { mesh: Mesh; material: ShaderMaterial };
    /** Where it looks: unit, from the drone to what it searches for. */
    facing: Vec3Tuple;
    beam: Beam;
    position: Vec3Tuple | undefined;
    target: Vec3Tuple;
    /** Whether it was on the ground last frame. */
    downed: boolean;
    /** How far its limbs are out, 0..1 (they ease, never jump). */
    limbs: number;
};

export type FlockFrame = {
    patrol: Patrol;
    snapshot: WatcherSnapshot | undefined;
    view: View;
    /** One of them is diving at the viewer: how far it has come, 0..1. */
    dive?: number;
    /** How low the world lets them fly anywhere (none: they fly where they will). */
    air?: Air;
};

export type DroneFlockProps = {
    /** Makes the parts this builds for itself; the default calls `new`. */
    make?: Make;
    scene: SceneContext;
    shaders: ShaderLibrary;
    fleet: DroneFleet;
};

/** The Watcher's drones: small Watchers (its face, one ring of fangs and the eye) with searchlights, loose in a voxel world. */
export class DroneFlock extends Lifecycle {
    protected readonly make: Make;
    private readonly drones: Drone[];
    private clock = 0;
    private hunt = 0;
    private readonly fleet: DroneFleet;
    private close = 0;

    constructor(props: DroneFlockProps) {
        super();
        this.make = props.make ?? construct;
        const { scene, shaders, fleet } = props;
        this.fleet = fleet;
        const { engine } = scene.surface;
        const vector = (name: string) => ({ name, type: 'vec3<f32>' as const });
        const scalar = (name: string) => ({ name, type: 'f32' as const });
        const face = (i: number) => {
            const mesh = createBox(engine, { size: 1 });
            mesh.name = `drone-${i}-face`;
            mesh.pickable = false;
            const material = createShaderMaterial({
                name: `drone-${i}-face`,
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
                    { name: 'tint', type: 'vec3<f32>' as const, defaultValue: FACE_PATROL }
                ]
            });
            mesh.material = material;
            // a small one: the first ring of fangs and the eye, and limbs folded under it
            const { matrices, count } = packEye(buildEyeVoxels(rng(31 + i), { rings: 1, roots: 0, limbs: LIMB.count }));
            setThinInstances(mesh, matrices, count);
            addToScene(scene, mesh);
            this.ownSubscriber(() => removeFromScene(scene, mesh));
            setShaderFloat(material, 'assemble', 1);
            setShaderFloat(material, 'body', 1);
            setShaderFloat(material, 'eyeSize', FACE_SIZE);
            setShaderFloat(material, 'pupil', 1);
            setShaderUniform(material, 'gaze', [0, 0]);
            setShaderFloat(material, 'unfold', 0);
            setShaderFloat(material, 'twitch', 0);
            return { mesh, material };
        };
        this.drones = Array.from({ length: DRONE_COUNT }, (_, i) => {
            const beam = this.make(Beam, {
                scene,
                shaders,
                name: `drone-beam-${i}`,
                tint: PATROL_TINT
            });
            this.own(beam);
            return {
                face: face(i),
                facing: [0, -1, 0] as Vec3Tuple,
                beam,
                position: undefined,
                target: [0, 0, 0],
                downed: false,
                limbs: 0
            };
        });
    }

    /** How near the nearest drone in the air is to the viewer, 0 (far) .. 1 (beside them): what is heard. */
    get nearness() {
        return this.close;
    }

    /** Send them out of the world, where they cannot be seen: this place is out of reach. */
    hide = () => {
        for (const { face, beam } of this.drones) {
            setShaderVector3(face.material, 'eyeCentre', [0, -10_000, 0]);
            beam.set(undefined, 0);
        }
        this.close = 0;
        this.relocate();
    };

    /** Entering somewhere new: they start on their rounds there rather than flying across. */
    relocate = () => {
        for (const drone of this.drones) drone.position = undefined;
    };

    /** Fly them, and return the pools of light they cast. */
    update = (dt: number, { patrol, snapshot, view, dive, air }: FlockFrame): Spot[] => {
        this.clock += dt;
        this.fleet.tick(dt);
        const a = 1 - Math.exp(-dt / LAG);
        this.hunt += (huntLevel(snapshot) - this.hunt) * a;
        const alarm = Math.max(0, Math.min(1, (this.hunt - 0.2) / 0.6));
        const tint = lerp3(PATROL_TINT, HUNT_TINT, alarm);
        // somewhere on screen, a little way into the view: what they take to be you
        const look = searchPoint(this.clock);
        const quarry = screenToWorld(
            view,
            [look[0] * (1 - this.hunt), look[1] * (1 - this.hunt) - 0.25],
            Math.min(34, Math.max(14, len3(sub3(view.pose.target, view.pose.position)) * 0.4))
        );

        const spots: Spot[] = [];
        let closest = Infinity;
        this.drones.forEach((drone, i) => {
            // it keeps its round, but stands each so often to turn and look at you
            const { time, glance } = rounds(i, this.clock);
            const state = droneState(i, DRONE_COUNT, time, patrol, this.hunt, quarry);
            state.target = lerp3(state.target, quarry, glance * (1 - this.hunt));
            // never into anything: over whatever stands under where it is going
            const wanted = { ...state, position: overTops(state.position, air) };
            const wasDown = drone.downed;
            const left = this.fleet.remaining(i);
            const falling = left > 0;
            drone.downed = falling;
            if (!drone.position || (wasDown && !falling)) {
                drone.position = wanted.position;
                drone.target = wanted.target;
            } else if (falling) {
                // it falls until it lands on whatever is under it, and lies there
                const fallen = DOWN_SECONDS - left;
                const down = add3(drone.position, [0, -dt * Math.min(30, 4 + fallen * 18), 0]);
                drone.position = overTops(down, air, 0.6);
            } else {
                // on its way there it is kept over things too, rising over them rather than through
                drone.position = overTops(lerp3(drone.position, wanted.position, a), air);
                drone.target = lerp3(drone.target, wanted.target, a);
            }

            const diving = i === 0 && dive !== undefined && !falling;
            // diving: kept over things while far off; the last of it is in the air you stand in
            if (diving) drone.position = dive < DIVE_FREE ? overTops(divePosition(view, dive), air) : divePosition(view, dive);

            // its face turns to what it searches for (down, when it has nothing), and tilts as it falls
            const toward = sub3(drone.target, drone.position);
            const look3 = len3(toward) > 0.01 ? norm3(toward) : ([0, -1, 0] as Vec3Tuple);
            const reach = unfold(alarm, diving);
            drone.limbs += ((falling ? 0 : reach) - drone.limbs) * a;
            drone.facing = norm3(lerp3(drone.facing, falling ? [0, 1, 0] : look3, a));
            const around = Math.abs(drone.facing[1]) > 0.95 ? ([1, 0, 0] as Vec3Tuple) : ([0, 1, 0] as Vec3Tuple);
            const right = norm3(cross3(around, drone.facing));
            const up = cross3(drone.facing, right);
            const { material } = drone.face;
            setShaderFloat(material, 'time', this.clock);
            setShaderVector3(material, 'eyeCentre', drone.position);
            setShaderVector3(material, 'eyeRight', right);
            setShaderVector3(material, 'eyeUp', up);
            setShaderVector3(material, 'eyeNormal', drone.facing);
            // the jaws open as the hunt closes; the eye is drawn slowly shut and up again, until it hunts
            const open = Math.min(1, ((slowLid(this.clock, i) - 0.1) / 0.55) * (1 - alarm) + alarm);
            setShaderFloat(material, 'lid', falling ? 0 : (0.4 + 0.5 * alarm) * (0.6 + 0.4 * open));
            setShaderFloat(material, 'pupil', (1.2 - 0.6 * alarm) * (0.1 + 0.9 * open));
            setShaderFloat(material, 'unfold', drone.limbs);
            setShaderFloat(material, 'twitch', falling ? twitch(DOWN_SECONDS - left) : 0);
            setShaderVector3(material, 'tint', falling ? [0.08, 0.01, 0.02] : lerp3(FACE_PATROL, FACE_HUNT, alarm));

            if (!falling) closest = Math.min(closest, len3(sub3(drone.position, view.pose.position)));
            if (falling || diving) {
                drone.beam.set(undefined, dt);
                return;
            }
            const lens = add3(drone.position, scale3(drone.facing, FACE_SIZE * 0.3));
            // never so long that a beam crosses the whole world, nor on into your face
            const length = Math.min(len3(toward) * (1 - 0.3 * alarm), 60);
            const tip = add3(lens, scale3(drone.facing, length));
            drone.beam.set(
                {
                    apex: lens,
                    tip,
                    radius: POOL * (0.5 + length / 80),
                    power: (0.3 + alarm * 0.2) * beamFlicker(this.clock, alarm, i),
                    tint
                },
                dt
            );
            const k = 0.55 + alarm * 0.5;
            spots.push({
                at: tip,
                radius: POOL * 1.3,
                colour: [tint[0] * k, tint[1] * k, tint[2] * k]
            });
        });
        this.close = nearness(closest);
        return spots;
    };
}
