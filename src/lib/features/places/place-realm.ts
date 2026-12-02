/**
 * A realm that is its directory: every file and subdirectory is an object standing in it.
 * The shell moves you about it (`focus`), picks things out (`ping`), and the page labels
 * what can be made out from where you are (`markers`). Each place supplies only its
 * scenery, its objects and where to stand.
 */
import type { Patrol } from '$lib/engine/scene/realm';
import type { SceneContext } from '@babylonjs/lite';
import { isHidden, lookup, parentPath, type FsDir } from '$lib/content/fs';
import type { Rgb } from '$lib/content/locations';
import type { Pose } from '$lib/engine/cameras/director';
import { Beam } from '$lib/engine/effects/beam';
import type { Spot } from '$lib/engine/effects/spotlights';
import type { Vec3Tuple } from '$lib/engine/shared/math';
import type { ShaderManager } from '$lib/engine/shaders/manager';
import {
	defaultExit,
	pushPose,
	type Marker,
	type Realm,
	type RealmTheme
} from '$lib/engine/scene/realm';
import { add3, lerp3, norm3, scale3, sub3 } from '$lib/engine/voxels/shapes';
import { VoxelField, type Voxel } from '$lib/engine/voxels/voxel-field';

/** The thing that stands for one path. */
export type Prop = {
	path: string;
	/** The middle of it. */
	at: Vec3Tuple;
	/** Height its label hangs above. */
	top: number;
	voxels: Voxel[];
};

export type Lamp = {
	/** The path it lights. */
	path: string;
	apex: Vec3Tuple;
	tip: Vec3Tuple;
	radius: number;
};

/** The parts a place is laid out from; all pure, so layouts can be checked without a GPU. */
export type PlaceLayout = {
	/** Its directory, e.g. `/projects`. */
	root: string;
	/** Everything that stands for no path. */
	scenery: Voxel[];
	props: Prop[];
	/** The view of the root from the way in. */
	overview: Pose;
	/** Where to stand for a subdirectory. */
	dirView?: (prop: Prop) => Pose;
};

export type PlaceOptions = PlaceLayout & {
	scene: SceneContext;
	shaders: ShaderManager;
	theme: RealmTheme;
	/** Edge and circuitry colour of every block: dim, so lamps and lights do the lighting. */
	edge: Rgb;
	origin: Vec3Tuple;
	lamps?: Lamp[];
	lampTint?: Rgb;
	patrol: Patrol;
	ceiling?: number;
	breath?: number;
	fogScale?: number;
};

/** Seconds a ping stays lit. */
export const PING_SECONDS = 7;
/** Seconds for the camera to close most of the way to what it is turning to. */
const CAMERA_LAG = 0.7;
const HEAT_LAG = 0.2;
/** The lens an upright screen takes, to get more of a place in. */
const PORTRAIT_FOV = 1.15;
/** How far across the view moves to keep an open record from covering its object. */
const ASIDE = 0.2;
/** Narrower than this, the record opens along the bottom and nothing need move aside. */
const WIDE = 1.2;

const nameOf = (path: string) => path.slice(path.lastIndexOf('/') + 1);

/** Where to stand for `dir`, leaning in on `file` if one is being read. */
export const placeView = (
	layout: PlaceLayout,
	dir: string,
	file?: string,
	aspect = 16 / 9
): Pose => {
	const folder = layout.props.find((p) => p.path === dir);
	const stand = folder && layout.dirView ? layout.dirView(folder) : layout.overview;
	const object = file ? layout.props.find((p) => p.path === file) : undefined;
	if (!object) return stand;
	const pose: Pose = {
		position: lerp3(stand.position, object.at, 0.24),
		target: lerp3(stand.target, object.at, 0.65)
	};
	if (aspect < WIDE) return pose;
	// the record opens on the right: swing so the object sits left of the middle
	const forward = norm3(sub3(pose.target, pose.position));
	const right = norm3([forward[2], 0, -forward[0]]);
	const reach = Math.hypot(...sub3(object.at, pose.position));
	return { ...pose, target: add3(pose.target, scale3(right, reach * ASIDE)) };
};

/** What can be labelled from `dir`: what is in it, the way out, and anything picked out. */
export const placeMarkers = (
	layout: PlaceLayout,
	{
		dir,
		file,
		pinged,
		found
	}: {
		dir: string;
		file?: string;
		pinged: ReadonlySet<string>;
		found: ReadonlySet<string>;
	}
): Marker[] => {
	const present = (path: string) => !isHidden(nameOf(path)) || found.has(path);
	const wanted = [
		...(dir !== layout.root ? [dir] : []),
		...layout.props.map((p) => p.path).filter((p) => parentPath(p) === dir && present(p)),
		// what has been found or pointed at elsewhere is still worth marking
		...[...pinged].filter(present)
	];
	return [...new Set(wanted)].flatMap((path): Marker[] => {
		const prop = layout.props.find((p) => p.path === path);
		const node = lookup(path);
		if (!prop || !node) return [];
		const state = path === dir || path === file ? 'focused' : pinged.has(path) ? 'pinged' : 'idle';
		return [
			{
				path,
				at: [prop.at[0], prop.top, prop.at[2]],
				kind: node.kind,
				label: node.kind === 'dir' ? `${node.name}/` : node.name,
				note: node.kind === 'dir' ? (node as FsDir).note : undefined,
				hidden: isHidden(node.name),
				state
			}
		];
	});
};

export class PlaceRealm implements Realm {
	readonly id: string;
	readonly theme: RealmTheme;
	readonly patrol: Patrol;
	readonly ceiling?: number;
	readonly layout: PlaceLayout;
	private readonly scenery: VoxelField;
	/** A field per object, so each can flare on its own. */
	private readonly things = new Map<string, VoxelField>();
	private readonly lamps: { lamp: Lamp; beam: Beam }[];
	private readonly heat = new Map<string, number>();
	private readonly pinged = new Map<string, number>();
	/** Hidden files that have been turned up. */
	private readonly found = new Set<string>();
	private dir: string;
	private file: string | undefined;
	private shown: Pose;
	private active = false;
	private aspect = 16 / 9;
	fov: number | undefined;

	constructor(options: PlaceOptions) {
		const { scene, shaders, theme, root, edge, origin, breath = 0.02, fogScale = 0.85 } = options;
		this.layout = options;
		this.id = root.slice(1);
		this.theme = theme;
		this.patrol = options.patrol;
		this.ceiling = options.ceiling;
		this.dir = root;
		const look = { accent: edge, origin, breath, fogScale };
		const field = (name: string, voxels: Voxel[]) =>
			new VoxelField({ scene, shaders, name, voxels, look });

		this.scenery = field(`${this.id}-scenery`, options.scenery);
		options.props.forEach((prop, i) => {
			if (prop.voxels.length) this.things.set(prop.path, field(`${this.id}-${i}`, prop.voxels));
		});
		this.lamps = (options.lamps ?? []).map((lamp, i) => ({
			lamp,
			beam: new Beam({
				scene,
				shaders,
				name: `${this.id}-lamp-${i}`,
				tint: options.lampTint ?? theme.accent
			})
		}));
		this.shown = this.goal;
	}

	private get goal() {
		return placeView(this.layout, this.dir, this.file, this.aspect);
	}

	rig = (t: number): Pose => ({
		position: add3(this.shown.position, [
			Math.sin(t * 0.13) * 0.6,
			Math.sin(t * 0.19) * 0.35,
			Math.sin(t * 0.11) * 0.7
		]),
		target: this.shown.target
	});

	entry = (): Pose => pushPose(this.goal, -24);
	exit = (_to: string, current: Pose) => defaultExit(current);

	fit = (aspect: number) => {
		this.aspect = aspect;
		this.fov = aspect < 1 ? PORTRAIT_FOV : undefined;
	};

	focus = (dir: string, file?: string) => {
		this.dir = dir;
		this.file = file;
		if (file && isHidden(nameOf(file))) this.reveal(file);
	};

	ping = (paths: readonly string[]) => {
		for (const path of paths) {
			if (!this.layout.props.some((p) => p.path === path)) continue;
			if (isHidden(nameOf(path))) this.reveal(path);
			this.pinged.set(path, PING_SECONDS);
		}
	};

	private present = (path: string) => !isHidden(nameOf(path)) || this.found.has(path);

	private reveal = (path: string) => {
		if (!this.things.has(path) || this.found.has(path)) return;
		this.found.add(path);
		if (this.active) this.things.get(path)!.setActive(true);
	};

	markers = (): Marker[] =>
		placeMarkers(this.layout, {
			dir: this.dir,
			file: this.file,
			pinged: new Set(this.pinged.keys()),
			found: this.found
		});

	setActive = (active: boolean) => {
		this.active = active;
		this.scenery.setActive(active);
		for (const [path, thing] of this.things) thing.setActive(active && this.present(path));
		if (active) this.shown = this.goal;
		else {
			this.pinged.clear();
			for (const { beam } of this.lamps) beam.set(undefined, 0);
		}
	};

	light = (spots: readonly Spot[]) => {
		this.scenery.setSpots(spots);
		for (const thing of this.things.values()) thing.setSpots(spots);
	};

	/** Come undone round `focus` (a door has been walked through), or be made again. */
	chaos = (amount: number, focus: Vec3Tuple, push = 0) => {
		this.scenery.setChaos(amount, focus, push);
		for (const thing of this.things.values()) thing.setChaos(amount, focus, push);
	};

	update = (dt: number) => {
		const ease = 1 - Math.exp(-dt / CAMERA_LAG);
		const goal = this.goal;
		this.shown = {
			position: lerp3(this.shown.position, goal.position, ease),
			target: lerp3(this.shown.target, goal.target, ease)
		};
		for (const [path, left] of this.pinged) {
			if (left - dt > 0) this.pinged.set(path, left - dt);
			else this.pinged.delete(path);
		}
		const a = 1 - Math.exp(-dt / HEAT_LAG);
		this.scenery.update(dt);
		for (const [path, thing] of this.things) {
			const wanted =
				path === this.file ? 0.8 : this.pinged.has(path) ? 0.65 : path === this.dir ? 0.2 : 0;
			const heat = (this.heat.get(path) ?? 0) + (wanted - (this.heat.get(path) ?? 0)) * a;
			this.heat.set(path, heat);
			thing.setHeat(heat);
			thing.update(dt);
		}
		// brightest on whatever you are at or have picked out
		for (const { lamp, beam } of this.lamps) {
			const here = this.dir === lamp.path || this.file === lamp.path;
			const power = this.pinged.has(lamp.path)
				? 0.3
				: here
					? 0.26
					: this.dir === this.layout.root
						? 0.13
						: 0.06;
			beam.set(
				this.active ? { apex: lamp.apex, tip: lamp.tip, radius: lamp.radius, power } : undefined,
				dt
			);
		}
	};

	dispose = () => {
		this.scenery.dispose();
		for (const thing of this.things.values()) thing.dispose();
		for (const { beam } of this.lamps) beam.dispose();
	};
}
