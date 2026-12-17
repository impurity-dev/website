import type { Mood } from '#lib/engine/effects/turn';

/** Which city stands: the nice one (`metropolis`), or the turned one built in the safehouse (`necropolis`). */
export type Era = 'metropolis' | 'necropolis';
import type { Vec3Tuple } from '#lib/engine/shared/math';
import type { SceneContext } from '@babylonjs/lite';
import type { Rgb } from '#lib/content/locations';
import type { Spot } from '#lib/engine/effects/spotlights';
import type { Pose } from '#lib/engine/cameras/director';
import type { EyePlacement, ScreenPoint } from './framing';
import { add3, norm3, scale3, sub3 } from '#lib/engine/voxels/shapes';

export type RealmTheme = {
	accent: Rgb;
	fogColor: Rgb;
	fogDensity: number;
	/** How thick the banks of fog rolling through it are (none: clear). */
	banks?: number;
	clearColor: Rgb;
};

/** A label for something in the world that stands for a path in the system. */
export type Marker = {
	path: string;
	/** Where the label belongs. */
	at: Vec3Tuple;
	/** A `tag` only names something; the others can be clicked. */
	kind: 'dir' | 'file' | 'tag';
	label: string;
	note?: string;
	hidden: boolean;
	state: 'idle' | 'pinged' | 'focused';
	/** Only for the list a narrow screen shows: wider ones can see the thing named. */
	listOnly?: boolean;
};

/** Something that can be looked at, and what typing about it would do. */
export type Sight = { key: string; at: Vec3Tuple; label: string; command: string };

/** The short steps that can be asked for. */
export const STEPS = ['forward', 'back', 'left', 'right'] as const;
export type Step = (typeof STEPS)[number];

/** The air a realm's drones work in. */
export type Patrol = {
	centre: Vec3Tuple;
	/** How far out they range. */
	radius: number;
	/** How high above the centre they fly. */
	height: number;
	/** World height their searchlights fall on. */
	floor: number;
};

/**
 * A fixed eye in the world (the tower's). Where the realm has already drawn it, only its beam
 * is cast; with `drawn` the Watcher draws the eye itself, there, all the time.
 */
export type HostEye = { placement: EyePlacement; screen: ScreenPoint; drawn?: boolean };

/** A label placed on screen: percentages from the left and top. */
/**
 * Words hung in the world as a sign does (a shop's name, a neon character): not clickable, sized
 * by how far off they are, and turned red as far as the world has turned where they hang.
 */
export type HungSign = {
	id: string;
	text: string;
	vertical: boolean;
	at: Vec3Tuple;
	/** The height of one character, in world units. */
	size: number;
	tone: string;
	flicker?: 'now-and-then' | 'odd';
	/** 0 calm to 1 angry, where it hangs. */
	anger: number;
	/** How brightly it is lit, 0 to 1 (1 if not said). */
	lit?: number;
	/** Lit a little wrong: steady, and not quite its colour. */
	wrong?: boolean;
};

export type PlacedMarker = Omit<Marker, 'at'> & {
	x: number;
	y: number;
	/** In shot. A narrow screen lists the others too. */
	shown: boolean;
};

/**
 * A self-contained world the camera can travel to. Only one is active at a time. `Seen` is
 * whatever is watching it; the engine only passes it along.
 */
export interface Realm<Seen = unknown> {
	readonly id: string;
	readonly theme: RealmTheme;
	/** Where the camera rests, `t` seconds after arriving. */
	rig(t: number): Pose;
	/** Where the camera bursts in from when arriving (from realm `from`). */
	entry(from: string): Pose;
	/** Where the camera lunges toward when leaving for realm `to`. */
	exit(to: string, current: Pose): Pose;
	/** Show/hide everything in the realm (GPU resources stay alive). */
	setActive(active: boolean): void;
	/**
	 * Come undone (0 whole, 1 gone), carried round `focus`: a realm that can do this is one a
	 * door can be walked through, between it and another that can.
	 */
	chaos?(amount: number, focus: Vec3Tuple, push?: number): void;
	/** Inside a warp's tunnel, where no weather of the realm's may show. */
	dry?(on: boolean): void;
	/**
	 * Be built round `focus` (the feet), `elapsed` seconds in (`engine/effects/build.ts`), or
	 * (with nothing) be whole: what you see first, arriving.
	 */
	build?(elapsed: number | undefined, focus: Vec3Tuple): void;
	update(dt: number): void;
	dispose(): void;
	/** Highest the camera may be orbited to (the underside of a ceiling). */
	readonly ceiling?: number;
	/** Set where the realm has an eye of its own for the Watcher to use. */
	readonly hostEye?: HostEye;
	/** The camera is the visitor's head: dragging turns it in place, and nothing is dollied. */
	readonly firstPerson?: boolean;
	/** How high the visitor's eyes are over the ground here, in world units: gestures are measured in it. */
	readonly stature?: number;
	/** Where something named at the prompt is, if it is here: the head turns to it. */
	locate?(what: string): Vec3Tuple | undefined;
	/** Light up what is being faced or looked at, this strongly (0..1); nothing to let go. */
	regard?(what: string | undefined, strength: number): void;
	/** What can be looked at from here, and the command each stands for. */
	sights?(): Sight[];
	/** Take a short step where you stand; false if this place has no room for it. */
	step?(way: Step): boolean;
	/** A wider (or narrower) lens than usual, in radians up and down. */
	readonly fov?: number;
	/** Something was done to a thing here (`use claw`, `play quorum`): show it, if it shows. */
	acted?(deed: { verb: string; thing: string; detail?: number }): void;
	/** Where the eyes are this frame, for a realm that answers to them (doors, rain indoors). */
	seenFrom?(eye: Vec3Tuple, target?: Vec3Tuple): void;
	/** A moment only this realm knows how to show (an arcade's tell, say), by its name. */
	glimpsed?(what: string): void;
	/** A quick-time event opens with `attack` coming (`wave`, `drones`, `beam`): draw it. */
	threatened?(attack: string): void;
	/** The opening is at `beat` (none: not running): for what it has done to the place. */
	beat?(beat: string | undefined): void;
	/** Whether nothing of what hunts you is to be seen yet: the place as it is when no one looks. */
	quiet?(quiet: boolean): void;
	/** How calm the sky over it is, 0 to 1 (0 if not said). */
	calm?(): number;
	/** Whether it shows no sky at all just now (a fall into the dark). */
	noSky?(): boolean;
	/** Name whoever is talking. */
	speak?(who: string | undefined): void;
	/** Told the shape of the screen, for places that frame things differently on a phone. */
	fit?(aspect: number): void;
	/** Turn to a directory here, opening a file in it if one is being read. */
	focus?(dir: string, file?: string): void;
	/** Light up whatever stands for these paths. */
	ping?(paths: readonly string[]): void;
	/** What can be labelled from where the viewer is. */
	markers?(): Marker[];
	/** Out of the Watcher's reach: no eye, no drones. */
	readonly safe?: boolean;
	/** Where the drones work here. */
	readonly patrol?: Patrol;
	/** How low something flying at `x, z` may go: the top of whatever stands within `radius`. */
	air?(x: number, z: number, radius: number): number;
	/** Searchlights falling on the realm this frame. */
	light?(spots: readonly Spot[]): void;
	/** How far the world has turned: calm, turning from the tower out, or angry. */
	mood?(mood: Mood): void;
	/** Which city stands (the far country and tendrils are of the necropolis only). */
	era?(era: Era): void;
	/** React to what the Watcher is doing. */
	watch?(snapshot: Seen, dt: number): void;
}

/** Push a pose `distance` along its own view direction (negative = backwards). */
export const pushPose = (pose: Pose, distance: number): Pose => {
	const forward = norm3(sub3(pose.target, pose.position));
	const offset = scale3(forward, distance);
	return { position: add3(pose.position, offset), target: add3(pose.target, offset) };
};

/** The drones' air for a realm that only knows its resting view: around what it looks at. */
export const patrolAround = ({ position, target }: Pose): Patrol => {
	const reach = Math.hypot(...sub3(position, target));
	return {
		centre: target,
		radius: reach * 0.5,
		height: reach * 0.18,
		floor: target[1] - reach * 0.22
	};
};

/** Default arrival: burst in from far behind the resting view. */
export const defaultEntry = (rest: Pose): Pose => pushPose(rest, -38);

/** Default departure: lunge forward through the view. */
export const defaultExit = (current: Pose): Pose => pushPose(current, 34);

/**
 * Re-skin the scene's atmosphere for a realm. Mutates the existing clear colour and
 * fog objects in place: the render task and the fog UBO writer hold references to them.
 */
export const applyTheme = (scene: SceneContext, theme: RealmTheme) => {
	const [r, g, b] = theme.clearColor;
	Object.assign(scene.clearColor, { r, g, b, a: 1 });
	if (scene.fog) {
		scene.fog.density = theme.fogDensity;
		// the banks of fog ride in `end`, which exp2 fog never reads (`fog.wgsl`)
		scene.fog.end = theme.banks ?? 0;
		scene.fog.color[0] = theme.fogColor[0];
		scene.fog.color[1] = theme.fogColor[1];
		scene.fog.color[2] = theme.fogColor[2];
	}
};
