import {
	addToScene,
	createCylinder,
	createShaderMaterial,
	createSphere,
	createTorus,
	removeFromScene,
	setShaderFloat,
	setShaderVector3,
	type Mesh,
	type SceneContext,
	type ShaderMaterial
} from '@babylonjs/lite';
import type { Rgb } from '$lib/content/locations';
import type { WatcherSnapshot } from './watcher';
import { Beam } from '$lib/engine/effects/beam';
import type { Spot } from '$lib/engine/effects/spotlights';
import { DisposableManager } from '$lib/engine/shared/disposable';
import type { Vec3Tuple } from '$lib/engine/shared/math';
import type { ShaderManager } from '$lib/engine/shaders/manager';
import { add3, len3, lerp3, norm3, scale3, sub3 } from '$lib/engine/voxels/shapes';
import { screenToWorld, searchPoint, type View } from '$lib/engine/scene/framing';
import { DOWN_SECONDS, DRONE_COUNT, fleet as sharedFleet, type Fleet } from './fleet';
import { divePosition, droneState, overTops, type Air } from './flight';
import type { Patrol } from '$lib/engine/scene/realm';
import { huntLevel } from './hunt-level';

const PATROL_TINT: Rgb = [0.55, 0.72, 1];
const HUNT_TINT: Rgb = [1, 0.12, 0.1];
/** Seconds for position and temper to catch up with where they should be. */
const LAG = 0.55;
/** Radius of the pool each searchlight lays down. */
const POOL = 6;
/** How far into a dive the drone is near enough to be in the air you stand in. */
const DIVE_FREE = 0.7;

type Part = { mesh: Mesh; material: ShaderMaterial; offset: number };

type Drone = {
	parts: { hull: Part; ring: Part; lens: Part; mast: Part };
	beam: Beam;
	position: Vec3Tuple | undefined;
	target: Vec3Tuple;
	/** Whether it was on the ground last frame. */
	downed: boolean;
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

/** The Watcher's drones: smooth machines with searchlights, loose in a voxel world. */
export class DroneFlock {
	private readonly disposable = new DisposableManager();
	private readonly drones: Drone[];
	private clock = 0;
	private hunt = 0;
	private readonly fleet: Fleet;

	constructor({
		scene,
		shaders,
		fleet = sharedFleet
	}: {
		scene: SceneContext;
		shaders: ShaderManager;
		fleet?: Fleet;
	}) {
		this.fleet = fleet;
		const { engine } = scene.surface;
		const part = (name: string, mesh: Mesh, glow: number, banded: number, offset: number): Part => {
			mesh.name = name;
			mesh.pickable = false;
			const material = createShaderMaterial({
				name,
				...shaders.get('drone'),
				attributes: ['position', 'normal'],
				uniforms: [
					'viewProjection',
					'view',
					'cameraPosition',
					{ name: 'time', type: 'f32' },
					{ name: 'centre', type: 'vec3<f32>' },
					{ name: 'pitch', type: 'f32' },
					{ name: 'spin', type: 'f32' },
					{ name: 'tint', type: 'vec3<f32>', defaultValue: PATROL_TINT },
					{ name: 'glow', type: 'f32', defaultValue: glow },
					{ name: 'banded', type: 'f32', defaultValue: banded }
				]
			});
			mesh.material = material;
			addToScene(scene, mesh);
			this.disposable.addSubscriber(() => removeFromScene(scene, mesh));
			return { mesh, material, offset };
		};
		this.drones = Array.from({ length: DRONE_COUNT }, (_, i) => {
			const beam = new Beam({ scene, shaders, name: `drone-beam-${i}`, tint: PATROL_TINT });
			this.disposable.add(beam);
			return {
				parts: {
					hull: part(
						`drone-${i}-hull`,
						createSphere(engine, { diameterX: 2.4, diameterY: 1.2, diameterZ: 2.4, segments: 20 }),
						0,
						0,
						0
					),
					ring: part(
						`drone-${i}-ring`,
						createTorus(engine, { diameter: 3.8, thickness: 0.22, tessellation: 40 }),
						0.9,
						1,
						0
					),
					lens: part(
						`drone-${i}-lens`,
						createSphere(engine, { diameter: 0.7, segments: 12 }),
						4,
						0,
						-0.62
					),
					mast: part(
						`drone-${i}-mast`,
						createCylinder(engine, { height: 1.3, diameterTop: 0.04, diameterBottom: 0.22 }),
						0.25,
						0,
						1.1
					)
				},
				beam,
				position: undefined,
				target: [0, 0, 0],
				downed: false
			};
		});
	}

	/** Send them out of the world, where they cannot be seen: this place is out of reach. */
	hide = () => {
		for (const { parts, beam } of this.drones) {
			for (const { material } of Object.values(parts)) {
				setShaderVector3(material, 'centre', [0, -10_000, 0]);
			}
			beam.set(undefined, 0);
		}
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
		this.drones.forEach((drone, i) => {
			const state = droneState(i, DRONE_COUNT, this.clock, patrol, this.hunt, quarry);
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
			if (diving)
				drone.position =
					dive < DIVE_FREE ? overTops(divePosition(view, dive), air) : divePosition(view, dive);

			const lean = falling ? this.clock * 5 : Math.sin(this.clock * 1.3 + i) * 0.12;
			const spin = this.clock * (falling ? 9 : 1.6) + i;
			for (const [name, { material, offset }] of Object.entries(drone.parts)) {
				setShaderFloat(material, 'time', this.clock * (name === 'ring' ? 2.5 : 1));
				setShaderVector3(material, 'centre', add3(drone.position, [0, offset, 0]));
				setShaderFloat(material, 'pitch', lean);
				setShaderFloat(material, 'spin', name === 'ring' ? spin * 2.4 : spin);
				setShaderVector3(material, 'tint', falling ? [0.08, 0.04, 0.04] : tint);
			}

			if (falling || diving) {
				drone.beam.set(undefined, dt);
				return;
			}
			const lens = add3(drone.position, [0, drone.parts.lens.offset, 0]);
			const toward = sub3(drone.target, lens);
			// never so long that a beam crosses the whole world, nor on into your face
			const length = Math.min(len3(toward) * (1 - 0.3 * alarm), 60);
			const tip = add3(lens, scale3(norm3(toward), length));
			drone.beam.set(
				{ apex: lens, tip, radius: POOL * (0.5 + length / 80), power: 0.3 + alarm * 0.2, tint },
				dt
			);
			const k = 0.55 + alarm * 0.5;
			spots.push({ at: tip, radius: POOL * 1.3, colour: [tint[0] * k, tint[1] * k, tint[2] * k] });
		});
		return spots;
	};

	dispose = () => this.disposable.dispose();
}
