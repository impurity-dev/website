/**
 * The eye and the drones looking for you, in whatever realm is shown: the eye's beam (or, over
 * a watched stretch of the city, its light on the stretch), the drones' patrol and dive, and
 * the light they throw on what they look at. Nothing hunts in a safe realm, or in a door's
 * tunnel.
 */
import type { SceneContext } from '@babylonjs/lite';
import type { Rgb } from '$lib/content/locations';
import { Beam } from '$lib/engine/effects/beam';
import type { Spot } from '$lib/engine/effects/spotlights';
import type { View } from '$lib/engine/scene/framing';
import { patrolAround, type Realm } from '$lib/engine/scene/realm';
import type { ShaderManager } from '$lib/engine/shaders/manager';
import { DisposableManager } from '$lib/engine/shared/disposable';
import type { WatcherSnapshot } from '$lib/kit/watcher';
import { DroneFlock, WatcherEye } from '$lib/kit/watcher/world';
import { sweepBeam } from '$lib/visit/city/ambush';
import { exposure } from '$lib/visit/city/realm';

const EYE_LIGHT: Rgb = [1, 0.07, 0.06];
const scaleRgb = ([r, g, b]: Rgb, k: number): Rgb => [r * k, g * k, b * k];

export class Hunt {
	private readonly disposable = new DisposableManager();
	private readonly eye: WatcherEye;
	/** The eye's search beam. */
	private readonly beam: Beam;
	private readonly drones: DroneFlock;

	constructor({ scene, shaders }: { scene: SceneContext; shaders: ShaderManager }) {
		this.eye = new WatcherEye({ scene, shaders });
		this.beam = new Beam({ scene, shaders, name: 'eye-beam', tint: EYE_LIGHT });
		this.drones = new DroneFlock({ scene, shaders });
		for (const part of [this.eye, this.beam, this.drones]) this.disposable.add(part);
	}

	/** Nothing hunts: the drones out of sight, the eye unlit. */
	rest = (delta: number, view: View) => {
		this.eye.update(delta, { snapshot: undefined, view });
		this.beam.set(undefined, delta);
		this.drones.hide();
	};

	/** The drones are put away (a realm left behind). */
	hide = () => this.drones.hide();

	/** The drones start their patrol afresh (a realm come to). */
	relocate = () => this.drones.relocate();

	/**
	 * One frame of the hunt in `realm` (`hub`: whether it is the city, whose watched stretches
	 * the eye lights).
	 */
	update = (
		delta: number,
		{
			realm,
			hub,
			snapshot,
			view
		}: { realm: Realm; hub: boolean; snapshot: WatcherSnapshot | undefined; view: View }
	) => {
		const stare = this.eye.update(delta, { snapshot, view, host: realm.hostEye });
		const encounter = snapshot?.encounter;
		// over a watched stretch the eye's light is on the stretch; and a drone is not the eye's doing
		const watched =
			hub && !encounter && realm.hostEye
				? sweepBeam(exposure, realm.hostEye.placement.centre)
				: undefined;
		const beam = encounter?.source === 'drone' ? undefined : (watched ?? stare);
		this.beam.set(beam, delta);
		const dive =
			encounter?.source === 'drone'
				? Number.isFinite(encounter.limit)
					? 1 - encounter.remaining / encounter.limit
					: 0.6
				: undefined;
		const spots: Spot[] = beam
			? [{ at: beam.tip, radius: beam.radius * 1.7, colour: scaleRgb(EYE_LIGHT, beam.power * 1.6) }]
			: [{ at: [0, 0, 0], radius: 0, colour: [0, 0, 0] }];
		const patrol = realm.patrol ?? patrolAround(realm.rig(0));
		spots.push(...this.drones.update(delta, { patrol, snapshot, view, dive }));
		realm.light?.(spots);
	};

	dispose = () => this.disposable.dispose();
}
