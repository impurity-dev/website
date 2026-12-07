/**
 * IRIS from inside: a realm of its own, entered by a short jump from the street's door. First
 * person: you stand at a spot and walk to another when it is asked for (turning first, never
 * jumping). It never turns: the anger lives outside, and you see it only when you leave.
 */
import type { SceneContext } from '@babylonjs/lite';
import type { Rgb } from '$lib/content/locations';
import { LENS, level, stride } from '$lib/engine/cameras/head';
import type { Pose } from '$lib/engine/cameras/director';
import type { Vec3Tuple } from '$lib/engine/shared/math';
import type { ShaderManager } from '$lib/engine/shaders/manager';
import {
	defaultEntry,
	pushPose,
	type Realm,
	type RealmTheme,
	type Sight
} from '$lib/engine/scene/realm';
import { Turn } from '$lib/engine/effects/turn';
import { LatticeSkin } from '$lib/engine/voxels/lattice-skin';
import { VoxelManager } from '$lib/engine/voxels/manager';
import { packBlocks } from '$lib/engine/voxels/town';
import { createTraveller, groundOf } from '$lib/kit/waypoints';
import { arcadeBlocks } from './interior';
import { CabinetScreens } from './screens';
import { ARCADE_LAYOUT, EYES, findThing, SPOTS, STANDS, THINGS, type Spot } from './room';

export const ARCADE_ID = 'arcade';

export const ARCADE_THEME: RealmTheme = {
	// the neon and the strips light it; the air is a warm, smoky violet
	accent: [0.9, 0.35, 1],
	fogColor: [0.035, 0.02, 0.05],
	fogDensity: 0.012,
	clearColor: [0.02, 0.012, 0.03]
};

/** The room's own light while calm, which is always: its neon's base colour. */
const NEON: Rgb = [0.9, 0.3, 1];
/** How fast the head comes round, indoors, and how fast the feet go (units a second). */
const GAIT = { speed: 40, turn: 1.8 } as const;
const FEET = { walk: 11, run: 22, ride: 11 } as const;

/** The pose standing at a spot: the eyes over the feet, looking at what the spot is for. */
export const standAt = (spot: Spot): Pose => {
	const { feet, faces } = STANDS[spot];
	return level([feet[0], feet[1] + EYES, feet[2]], faces);
};

export class ArcadeRealm implements Realm {
	readonly id = ARCADE_ID;
	readonly theme = ARCADE_THEME;
	readonly firstPerson = true;
	readonly stature = EYES;
	/** Nothing the Watcher owns comes in here (it has no need to). */
	readonly safe = true;
	fov: number | undefined;
	private readonly skin: LatticeSkin;
	private readonly screens: CabinetScreens;
	private spot: Spot = 'door';
	private head: Pose = standAt('door');
	/** The feet, on the room's waypoints (`ARCADE_LAYOUT`): they walk where the spots are. */
	private readonly feet = createTraveller(
		groundOf(ARCADE_LAYOUT, { id: 'arcade-feet', start: 'door', speeds: FEET })
	);

	constructor({ scene, shaders }: { scene: SceneContext; shaders: ShaderManager }) {
		this.skin = new LatticeSkin({
			scene,
			shaders,
			voxelManager: new VoxelManager({ engine: scene.surface.engine }),
			cells: packBlocks(arcadeBlocks()),
			accent: NEON,
			calm: NEON,
			name: 'arcade-room',
			shader: 'town',
			sway: 0
		});
		// it never turns: calm, whatever the world outside is doing
		this.screens = new CabinetScreens({ scene, shaders });
		const calm = new Turn([0, 0, 0]);
		calm.set('calm');
		this.skin.setTurn(calm);
	}

	/** What the eyes rest on at the spot, other than what it is for: a thing looked at. */
	private glance: Vec3Tuple | undefined;

	/**
	 * Walk to a spot (`dir`), which puts the eyes back on what it is for; or (`dir` empty) turn
	 * them to a thing (`thing`, or nothing to look back).
	 */
	focus = (dir: string, thing?: string) => {
		const spot = SPOTS.find((s) => s === dir);
		if (spot) {
			if (spot !== this.spot) this.glance = undefined;
			this.spot = spot;
			// on foot to it, along the room's ways (turning a corner round the cabinets)
			this.feet.go(spot);
		}
		if (!spot && thing !== undefined) this.glance = thing ? findThing(thing)?.at : undefined;
	};

	/** Where the visitor stands, looking at what they last looked at, or what the spot is for. */
	private stand = (): Pose => {
		// on the way: the eyes over the feet, looking where they go
		if (this.feet.node !== this.spot) {
			const [x, z] = [this.feet.at[0], this.feet.at[2]];
			const eyes: Vec3Tuple = [x, EYES, z];
			const ahead: Vec3Tuple = [
				x + Math.sin(this.feet.heading) * 30,
				EYES,
				z + Math.cos(this.feet.heading) * 30
			];
			return level(eyes, ahead);
		}
		const pose = standAt(this.spot);
		return this.glance ? { position: pose.position, target: this.glance } : pose;
	};

	rig = (): Pose => this.head;

	/** A spot or a thing named at the prompt (`arcade:<name>`), for the head to turn to. */
	locate = (what: string): Vec3Tuple | undefined => {
		const name = what.replace(/^arcade:/, '');
		const spot = SPOTS.find((s) => s === name);
		if (spot)
			return spot === this.spot ? undefined : [STANDS[spot].feet[0], EYES, STANDS[spot].feet[2]];
		return findThing(name)?.at;
	};

	/** The things in view, so that looking at one offers the command. */
	sights = (): Sight[] =>
		THINGS.filter((t) => t.spot === this.spot && !t.appears && !t.hidden).map((t) => ({
			key: t.id,
			at: t.at,
			label: t.id,
			// what it is for: use the changer, play a cabinet, read the scores
			command: `${t.verb ?? 'look'} ${t.id}`
		}));

	/** A cabinet played runs its demo on its screen. */
	acted = ({ verb, thing }: { verb: string; thing: string }) => {
		if (verb === 'play') this.screens.play(thing);
	};

	/** The demo's tell: an eye, for a frame, on PACKET RUN. */
	glimpsed = (what: string) => {
		if (what === 'demo') this.screens.glimpse();
	};

	entry = (): Pose => defaultEntry(standAt('door'));
	exit = (_to: string, current: Pose) => pushPose(current, -30);

	fit = (aspect: number) => {
		this.fov = aspect < 1 ? LENS.tall : LENS.wide;
	};

	setActive = (active: boolean) => {
		this.skin.setActive(active);
		this.screens.setActive(active);
		// coming in, you are just inside the doors
		if (active) {
			this.spot = 'door';
			this.glance = undefined;
			this.feet.place('door');
			this.head = standAt('door');
		}
	};

	update = (dt: number) => {
		this.feet.step(dt);
		this.head = stride(this.head, this.stand(), dt, GAIT);
		this.skin.update(dt);
		this.screens.update(dt);
	};

	dispose = () => {
		this.skin.dispose();
		this.screens.dispose();
	};
}

export const createArcadeRealm = (scene: SceneContext, shaders: ShaderManager) =>
	new ArcadeRealm({ scene, shaders });
