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
import { pushPose, type Marker, type Realm, type RealmTheme } from '$lib/engine/scene/realm';
import { LatticeSkin } from '$lib/engine/voxels/lattice-skin';
import { PLACE_SCALE } from '$lib/engine/voxels/latticed';
import { VoxelManager } from '$lib/engine/voxels/manager';
import { PlaceSkin } from '$lib/engine/voxels/place-skin';
import { add3, lerp3, norm3, scale3, sub3, type Random } from '$lib/engine/voxels/shapes';
import { surroundings, type Clearing } from '$lib/engine/voxels/surroundings';
import type { Voxel } from '$lib/engine/voxels/block';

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
	/** How many times larger than its own units it is built, where fine things need more cells. */
	scale?: number;
};

export type PlaceOptions = PlaceLayout & {
	scene: SceneContext;
	shaders: ShaderManager;
	theme: RealmTheme;
	/** Edge and circuitry colour of every block: dim, so lamps and lights do the lighting. */
	edge: Rgb;
	lamps?: Lamp[];
	lampTint?: Rgb;
	patrol: Patrol;
	ceiling?: number;
	/** Fog as if distances were scaled by this (lower = clearer). */
	fogScale?: number;
	/** For what grows round the place; the same each visit unless a test says otherwise. */
	random?: Random;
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

/** The ground a place and every stand in it use, in world units: nothing grows inside it. */
export const clearingOf = (layout: PlaceLayout): Clearing => {
	const grown = (v: Vec3Tuple) => scale3(v, layout.scale ?? PLACE_SCALE);
	const points = [
		...layout.props.map((p) => p.at),
		layout.overview.position,
		...(layout.dirView ? layout.props.map((p) => layout.dirView!(p).position) : [])
	].map(grown);
	const middle = (axis: 0 | 2) => {
		const all = points.map((p) => p[axis]);
		return (Math.min(...all) + Math.max(...all)) / 2;
	};
	const [x, z] = [middle(0), middle(2)];
	return { x, z, radius: Math.max(...points.map((p) => Math.hypot(p[0] - x, p[2] - z))) + 30 };
};

/** The same numbers every visit, from a place's name. */
const seeded = (name: string): Random => {
	let state = [...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = Math.imul(state ^ (state >>> 15), 1 | state);
		t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
};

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
	/** World units to one of the place's own. */
	private readonly scale: number;
	readonly id: string;
	readonly theme: RealmTheme;
	readonly patrol: Patrol;
	readonly ceiling?: number;
	readonly layout: PlaceLayout;
	private readonly cells: PlaceSkin;
	private readonly beyond: LatticeSkin;
	/** The group each object's cells are in, so each can flare on its own; the scenery is 0. */
	private readonly things = new Map<string, number>();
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
		const { scene, shaders, theme, root, edge, fogScale = 0.85 } = options;
		this.layout = options;
		this.scale = options.scale ?? PLACE_SCALE;
		this.id = root.slice(1);
		// larger, so the same air is thinner by as much
		this.theme = { ...theme, fogDensity: (theme.fogDensity * fogScale) / this.scale };
		const { centre, radius, height, floor } = options.patrol;
		this.patrol = {
			centre: this.grown(centre),
			radius: radius * this.scale,
			height: height * this.scale,
			floor: floor * this.scale
		};
		this.ceiling = options.ceiling === undefined ? undefined : options.ceiling * this.scale;
		this.dir = root;

		options.props.forEach((prop, i) => {
			if (prop.voxels.length) this.things.set(prop.path, i + 1);
		});
		const numbered = options.props.map((prop, i) => ({ hidden: isHidden(nameOf(prop.path)), i }));
		this.cells = new PlaceSkin({
			scale: this.scale,
			scene,
			shaders,
			name: `${this.id}-cells`,
			groups: [options.scenery, ...options.props.map((p) => p.voxels)],
			// objects first, so the floor never takes a slot of theirs; hidden ones last, so that
			// there is no hole where they are not yet to be seen
			claim: [
				...numbered.filter((p) => !p.hidden).map((p) => p.i + 1),
				0,
				...numbered.filter((p) => p.hidden).map((p) => p.i + 1)
			],
			edge
		});
		this.beyond = new LatticeSkin({
			scene,
			shaders,
			voxelManager: new VoxelManager({ engine: scene.surface.engine }),
			cells: surroundings(clearingOf(options), options.random ?? seeded(this.id)),
			accent: scale3(theme.accent, 0.55),
			name: `${this.id}-beyond`,
			sway: 6,
			ceiling: 230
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

	/** A point or a pose in the place's own units, in the world's. */
	private grown = (v: Vec3Tuple) => scale3(v, this.scale);
	private grownPose = ({ position, target }: Pose): Pose => ({
		position: this.grown(position),
		target: this.grown(target)
	});

	private get goal() {
		return placeView(this.layout, this.dir, this.file, this.aspect);
	}

	rig = (t: number): Pose =>
		this.grownPose({
			position: add3(this.shown.position, [
				Math.sin(t * 0.13) * 0.6,
				Math.sin(t * 0.19) * 0.35,
				Math.sin(t * 0.11) * 0.7
			]),
			target: this.shown.target
		});

	entry = (): Pose => this.grownPose(pushPose(this.goal, -24));
	// the lunge out is as long, for the place's size, as the city's
	exit = (_to: string, current: Pose) => pushPose(current, 34 * this.scale);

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
		this.show(path);
	};

	private show = (path: string) =>
		this.cells.setGroup(this.things.get(path)!, this.heat.get(path) ?? 0, this.present(path));

	markers = (): Marker[] =>
		placeMarkers(this.layout, {
			dir: this.dir,
			file: this.file,
			pinged: new Set(this.pinged.keys()),
			found: this.found
		}).map((marker) => ({ ...marker, at: this.grown(marker.at) }));

	setActive = (active: boolean) => {
		this.active = active;
		for (const path of this.things.keys()) this.show(path);
		this.cells.setActive(active);
		this.beyond.setActive(active);
		if (active) this.shown = this.goal;
		else {
			this.pinged.clear();
			for (const { beam } of this.lamps) beam.set(undefined, 0);
		}
	};

	light = (spots: readonly Spot[]) => this.cells.setSpots(spots);

	/** Come undone round `focus` (a door has been walked through), or be made again. */
	chaos = (amount: number, focus: Vec3Tuple, push = 0) => {
		this.cells.setChaos(amount, focus, push);
		this.beyond.setChaos(amount, focus, push);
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
		for (const path of this.things.keys()) {
			const wanted =
				path === this.file ? 0.8 : this.pinged.has(path) ? 0.65 : path === this.dir ? 0.2 : 0;
			const heat = (this.heat.get(path) ?? 0) + (wanted - (this.heat.get(path) ?? 0)) * a;
			this.heat.set(path, heat);
			this.show(path);
		}
		this.cells.update(dt);
		this.beyond.update(dt);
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
				this.active
					? {
							apex: this.grown(lamp.apex),
							tip: this.grown(lamp.tip),
							radius: lamp.radius * this.scale,
							power
						}
					: undefined,
				dt
			);
		}
	};

	dispose = () => {
		this.cells.dispose();
		this.beyond.dispose();
		for (const { beam } of this.lamps) beam.dispose();
	};
}
