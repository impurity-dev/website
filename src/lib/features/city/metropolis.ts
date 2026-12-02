/**
 * The city as a place: a megalith for every ward, risen out of a black sea, the sea being the
 * mesh that joins everything. Skyways, pipes and the bridge cross the water high above it,
 * and the water works at the foot of every structure, rubbing against its rock and throwing
 * spray. Each machine is a lit bay set into the west face of its ward's megalith, and the
 * live engine decides what is lit: a dead machine goes dark, a slow one glows, the leader
 * of each group wears a beacon, a skyway goes quiet when either end is gone, and the bridge
 * breaks when it is cut. The camera stands at one ward at a time, low on the water.
 */
import type { SceneContext } from '@babylonjs/lite';
import { getLocation, HUB_ID, type Rgb } from '$lib/content/locations';
import type { Vec3Tuple } from '$lib/engine/shared/math';
import type { Pose } from '$lib/engine/cameras/director';
import type { Spot } from '$lib/engine/effects/spotlights';
import { worldToScreen, type ScreenPoint, type View } from '$lib/engine/scene/framing';
import {
	defaultEntry,
	defaultExit,
	type HostEye,
	type Marker,
	type Patrol,
	type Realm,
	type RealmTheme
} from '$lib/engine/scene/realm';
import { DisposableManager } from '$lib/engine/shared/disposable';
import type { ShaderManager } from '$lib/engine/shaders/manager';
import { VoxelManager } from '$lib/engine/voxels/manager';
import { lerp3, Motion, type Random } from '$lib/engine/voxels/shapes';
import { VoxelField, type Voxel } from '$lib/engine/voxels/voxel-field';
import { allCoverCells } from '$lib/features/opening/world';
import { live, type Live } from '$lib/features/system';
import type { Aim } from '$lib/features/terminal';
import { BUILDINGS as SECTION_BUILDINGS, type WardId } from '$lib/features/topology';
import { eyeMood, huntLevel, type WatcherSnapshot } from '$lib/features/watcher';
import { CitadelManager, generateCitadelVoxels } from './citadel';
import type { DoorLight } from './door-light';
import { OceanManager } from './ocean';
import {
	along,
	BUILDINGS,
	lengthOf,
	MEGALITH,
	neighbours,
	PLACES,
	placeOf,
	STREETS,
	type Street
} from './plan';
import { LatticeSkin } from '$lib/engine/voxels/lattice-skin';
import { DOORS, doorMouth, portalCells } from './portals';
import { pulseHeat, SKYWAY, streetCells, wayPower } from './streets';
import { allPodCells, POD_SLOTS, podWanted } from './pods';
import { homeOf, SLOTS } from '$lib/features/system';
import { allLotCells, lotTargets } from './slots';
import {
	cloudCells,
	colossiCells,
	COLOSSI,
	latticeCells,
	nearCells,
	towerEye,
	wildCells
} from './spires';
import { SprayManager } from './spray';
import { createStormState } from './storm';
import { walker, type Walker } from './walker';
import { avatar, type Avatar } from './avatar';
import type { Cell } from '$lib/engine/voxels/lattice';
import { handCells, HAND_CELL } from '$lib/engine/voxels/hands';
import { landmark, navCells, wayBetween } from './nav';
import { distanceAlong, rising, risenCells, stepRise, wayTiles, type Tile } from './terrain';
import { held } from './hands-state';

export const CITY_THEME: RealmTheme = {
	accent: [0.2, 0.8, 1],
	// a dense crimson smog that takes the far sea and the far country alike
	fogColor: [0.034, 0.01, 0.017],
	fogDensity: 0.0036,
	clearColor: [0.008, 0.012, 0.02]
};

const CANAL: Rgb = [0.1, 0.55, 1];
const BRIDGE: Rgb = [0.78, 0.5, 1];
const ROAD: Rgb = [1, 0.7, 0.3];

const LOOK = { fov: 1.1, portraitFov: 1.45 };
/** How high the visitor's eyes are over their feet: the world is huge on purpose. */
const EYE = 6.4;
/** How near on screen a click must be to a bay (as a share of the screen's height). */
const PICK_RADIUS = 0.2;
const LID_LAG = 0.5;
/** How closely the camera follows the visitor going, and how slowly it settles when it stops (seconds). */
const FOLLOW = 0.28;
const SETTLE = 0.8;
/** How fast a pod's light changes with its machine's state (seconds). */
const POD_EASE = 0.35;
/** How fast a lot of keys crosses between the shards (seconds). */
const LOT_EASE = 0.6;
/** Records the other region may be behind by before its pod looks uneasy. */
const MIRROR_BEHIND = 80;
const REACH_LAG = 0.18;

/** The sea: its voxels are this far apart, over this many cells each way from the centre. */
export const SEA = { spacing: 3, size: 290 } as const;

const insideAMegalith = (x: number, z: number, margin = 0) =>
	PLACES.some(
		(w) =>
			Math.abs(x - w.centre[0]) < MEGALITH.half + margin &&
			Math.abs(z - w.centre[2]) < MEGALITH.half + margin
	);

/** The pulses that run along a skyway, from where it starts to where it ends. */
export const pulseVoxels = (street: Street): Voxel[] => {
	const total = lengthOf(street.path);
	const height = SKYWAY[street.kind] + (street.kind === 'walk' ? 2 : 3.6);
	const kind = street.kind;
	const colour = kind === 'bridge' ? BRIDGE : kind === 'canal' || kind === 'outbox' ? CANAL : ROAD;
	const out: Voxel[] = [];
	for (let d = 0; d <= total; d += 4) {
		const [x, , z] = along(street.path, d);
		if (insideAMegalith(x, z, 2)) continue;
		out.push({
			p: [x, height, z],
			s: kind === 'bridge' ? 2.4 : 1.6,
			c: colour,
			e: 1.6,
			rigid: true,
			m: Motion.Pulse,
			p1: 0.6,
			p2: d * 0.22
		});
	}
	return out;
};

/** Wards this many streets from the camera's are lit and alive; the rest stand as stone. */
export const NEAR_STREETS = 2;

/** The wards within `hops` streets of `from`, the west region included. */
export const wardsNear = (from: WardId, hops = NEAR_STREETS): Set<WardId> => {
	const seen = new Set<WardId>([from]);
	let edge: WardId[] = [from];
	for (let i = 0; i < hops; i++) {
		edge = edge.flatMap((id) => neighbours(id, true)).filter((id) => !seen.has(id));
		edge.forEach((id) => seen.add(id));
	}
	return seen;
};

export class CityRealm implements Realm {
	readonly id = HUB_ID;
	readonly theme = CITY_THEME;
	readonly ceiling = 260;
	/** The tower's eye is the Watcher's, drawn in front of the tower. */
	readonly hostEye: HostEye = (() => {
		// eslint-disable-next-line @typescript-eslint/no-this-alias
		const self = this;
		const eye = towerEye();
		return {
			placement: {
				centre: [eye.x, eye.y, eye.z],
				size: eye.radius,
				right: [0, 0, -1],
				up: [0, 1, 0],
				normal: [-1, 0, 0]
			},
			// the eye looks toward whichever ward is doing worst, and straight out when all is well
			get screen(): [number, number] {
				return self.gaze();
			},
			drawn: true
		};
	})();
	fov: number | undefined = LOOK.fov;

	private readonly disposable = new DisposableManager();
	private readonly citadel: CitadelManager;
	private readonly ocean: OceanManager;
	private readonly spray: SprayManager;
	private readonly lattice: LatticeSkin;
	private readonly wild: LatticeSkin;
	private readonly colossi: LatticeSkin;
	/** The five doors. */
	private readonly portals: LatticeSkin;
	/** The machines as pods, and what each is doing (a vec4 each; eased, so a change is a fade). */
	private readonly pods: LatticeSkin;
	/** The visitor, and the marks of where it can go. */
	private readonly body: Avatar;
	/** The visitor's own hands, in the camera's frame. */
	private readonly hands: LatticeSkin;
	private readonly paths: LatticeSkin;
	/** The way that rises out of the water, and how far up each of its tiles is. */
	private readonly causeway: LatticeSkin;
	private readonly ways: Record<string, { tiles: Tile[]; rise: Float32Array }> = Object.fromEntries(
		Object.entries(wayTiles()).map(([id, tiles]) => [
			id,
			{ tiles, rise: new Float32Array(tiles.length) }
		])
	);
	/** Where the camera ended up this frame: the hands ride on it. */
	private seen: Pose | undefined;
	/** The ward the visitor is nearest to. */
	private nearWard: WardId = 'harbour';
	private camTime = 0;
	/** Seconds the hands still reach out for (a way has just risen). */
	private reachFor = 0;
	private lastRevealed = 0;
	private readonly podStates = new Float32Array(POD_SLOTS * 8);
	/** The slots of keys as lots, on the shard that holds each. */
	private readonly lots: LatticeSkin;
	private readonly lotAt: Vec3Tuple[] = [];
	private lotsDrawn = false;
	/** The wreckage the opening hides behind, out on the water west of the harbour. */
	private readonly cover: LatticeSkin;
	/** The ways between wards, a skin each so one can go dark on its own. */
	private readonly roads: { street: Street; skin: LatticeSkin }[] = [];
	private readonly streets: { street: Street; field: VoxelField }[] = [];
	private readonly fields: VoxelField[];
	private readonly storm = createStormState();
	private readonly engine: Live;
	private readonly legs: Walker;
	private aimed: Aim | undefined;
	/** How lit each section's bay is, as the terminal or the mouse reaches for it. */
	private readonly reach = new Map<string, number>();
	private narrow = false;
	private looking: WardId | undefined;
	private signalled: { from: WardId; to: WardId } | undefined;
	/** The fields of wards too far from the camera to draw. */
	private readonly far = new Set<VoxelField>();
	private near = '';
	private pose: Pose;
	private eye = { lid: 1, stare: 0 };
	private watched = 0;
	/** The arrival's staging: how many wards have lit so far (everything, if not staged). */
	private staged: number | undefined;
	private active = false;

	/** The city takes a few seconds to build: this lets the page paint while it does. */
	static create = async (props: {
		scene: SceneContext;
		shaders: ShaderManager;
		random?: Random;
		engine?: Live;
		legs?: Walker;
		body?: Avatar;
	}) => new CityRealm(props, await generateCitadelVoxels());

	private constructor(
		{
			scene,
			shaders,
			random = Math.random,
			engine = live,
			legs = walker,
			body = avatar
		}: {
			scene: SceneContext;
			shaders: ShaderManager;
			random?: Random;
			engine?: Live;
			legs?: Walker;
			body?: Avatar;
		},
		stone: { matrices: Float32Array; count: number }
	) {
		this.engine = engine;
		this.legs = legs;
		this.body = body;
		const look = { accent: CITY_THEME.accent, origin: [0, 60, 0] as [number, number, number] };
		const field = (name: string, voxels: Voxel[], fogScale = 0.5, breath = 0) =>
			new VoxelField({
				scene,
				shaders,
				name: `city-${name}`,
				voxels,
				look: { ...look, breath, fogScale }
			});

		this.citadel = new CitadelManager({ scene, shaders, voxels: stone });
		this.ocean = new OceanManager({
			scene,
			shaders,
			voxelManager: new VoxelManager({ engine: scene.surface.engine }),
			size: SEA.size,
			spacing: SEA.spacing
		});
		this.spray = new SprayManager({ scene, shaders });
		this.lattice = new LatticeSkin({
			scene,
			shaders,
			voxelManager: new VoxelManager({ engine: scene.surface.engine }),
			cells: latticeCells(),
			accent: [1, 0.04, 0.07],
			name: 'city-lattice'
		});
		this.wild = new LatticeSkin({
			scene,
			shaders,
			voxelManager: new VoxelManager({ engine: scene.surface.engine }),
			cells: [...wildCells(), ...nearCells()],
			accent: [1, 0.04, 0.07],
			name: 'city-wild',
			sway: 26
		});
		this.colossi = new LatticeSkin({
			scene,
			shaders,
			voxelManager: new VoxelManager({ engine: scene.surface.engine }),
			cells: [...colossiCells(), ...cloudCells()],
			accent: [1, 0.04, 0.07],
			name: 'city-colossi',
			sway: 40,
			ceiling: COLOSSI.ceiling
		});
		this.portals = new LatticeSkin({
			scene,
			shaders,
			voxelManager: new VoxelManager({ engine: scene.surface.engine }),
			cells: portalCells(),
			accent: [1, 0.04, 0.07],
			name: 'city-portals',
			sway: 4
		});
		this.pods = new LatticeSkin({
			scene,
			shaders,
			voxelManager: new VoxelManager({ engine: scene.surface.engine }),
			cells: allPodCells(),
			accent: [1, 0.04, 0.07],
			name: 'city-pods',
			shader: 'pods',
			states: POD_SLOTS * 2
		});
		this.podStates.fill(0);
		const owners = Array.from({ length: SLOTS }, (_, slot) => homeOf(slot));
		const start = lotTargets(owners).map((p) => [...p] as Vec3Tuple);
		this.lots = new LatticeSkin({
			scene,
			shaders,
			voxelManager: new VoxelManager({ engine: scene.surface.engine }),
			cells: allLotCells(start, owners),
			accent: [1, 0.04, 0.07],
			name: 'city-lots',
			sway: 2
		});
		this.hands = new LatticeSkin({
			scene,
			shaders,
			voxelManager: new VoxelManager({ engine: scene.surface.engine }),
			cells: [],
			accent: [1, 0.04, 0.07],
			name: 'city-hands',
			sway: 0,
			room: 1000
		});
		this.hands.setTints([[0.35, 0.9, 1, 0]]);
		this.causeway = new LatticeSkin({
			scene,
			shaders,
			voxelManager: new VoxelManager({ engine: scene.surface.engine }),
			cells: Object.values(this.ways).flatMap((w) => w.tiles.map((t) => t.cell)),
			accent: [1, 0.04, 0.07],
			name: 'city-causeway',
			sway: 0,
			room: Object.values(this.ways).reduce((n, w) => n + w.tiles.length, 0)
		});
		this.paths = new LatticeSkin({
			scene,
			shaders,
			voxelManager: new VoxelManager({ engine: scene.surface.engine }),
			cells: navCells(),
			accent: [1, 0.04, 0.07],
			name: 'city-paths',
			sway: 0
		});
		this.cover = new LatticeSkin({
			scene,
			shaders,
			voxelManager: new VoxelManager({ engine: scene.surface.engine }),
			cells: allCoverCells(random),
			accent: [1, 0.04, 0.07],
			name: 'city-cover',
			sway: 3
		});
		// the way from the harbour to Edge is the causeway, which rises out of the water: it is not drawn here
		const shown = STREETS.filter((street) => !isCauseway(street));
		for (const street of shown)
			this.roads.push({
				street,
				skin: new LatticeSkin({
					scene,
					shaders,
					voxelManager: new VoxelManager({ engine: scene.surface.engine }),
					cells: streetCells(street),
					accent: [1, 0.04, 0.07],
					name: `way-${street.from}-${street.to}`,
					sway: 3
				})
			});
		for (const street of shown) {
			if (!street.carries.length && street.kind === 'walk') continue;
			this.streets.push({
				street,
				field: field(`pulse-${street.from}-${street.to}`, pulseVoxels(street), 0.35)
			});
		}

		this.fields = this.streets.map((s) => s.field);
		for (const part of [
			this.citadel,
			this.ocean,
			this.spray,
			this.lattice,
			this.wild,
			this.colossi,
			this.portals,
			this.pods,
			this.hands,
			this.causeway,
			this.paths,
			this.lots,
			this.cover,
			...this.roads.map((r) => r.skin),
			...this.fields
		])
			this.disposable.add(part);
		this.pose = this.wanted();
	}

	get patrol(): Patrol {
		const [x, , z] = PLACES.find((p) => p.id === this.here)!.centre;
		return { centre: [x - 70, 0, z], radius: 120, height: 70, floor: 1 };
	}

	/** The ward the camera is at. */
	get here(): WardId {
		return this.looking ?? this.nearWard;
	}

	/** Make the street a search's signal runs along throb brightly, or (with nothing) stop. */
	signal = (way: { from: WardId; to: WardId } | undefined) => {
		this.signalled = way;
	};

	/** Look at a ward from where you stand (the west region is only ever looked at). */
	view = (target: WardId | undefined) => {
		this.looking = target;
	};

	/**
	 * Where the camera wants to be: the visitor's own eyes. Walking, they look ahead; standing at a
	 * landmark, at what it is for; and a ward asked for with `look` is turned to.
	 */
	private wanted = (): Pose => {
		const { body } = this;
		const bob =
			body.state === 'walking' ? Math.sin(body.phase * 2) * 0.28 * Math.min(1, body.pace) : 0;
		const eye: Vec3Tuple = [body.at[0], body.at[1] + EYE + bob, body.at[2]];
		const node = body.node ? landmark(body.node) : undefined;
		// what the terminal covers is not seen: the view is tipped down so that the scene sits above it
		const drop = (to: Vec3Tuple): Vec3Tuple => {
			const flat = Math.hypot(to[0] - eye[0], to[2] - eye[2]) || 1;
			return [to[0], to[1] - Math.tan((held.cover * (this.fov ?? LOOK.fov)) / 2) * flat, to[2]];
		};
		if (this.looking) {
			const [x, , z] = placeOf(this.looking).centre;
			return { position: eye, target: drop([x, 40, z]) };
		}
		if (body.state === 'idle' && node) return { position: eye, target: drop(node.look) };
		// on the move: ahead, and a little up, since the city is above you
		const [fx, fz] = [Math.sin(body.heading), Math.cos(body.heading)];
		return {
			position: eye,
			target: drop([eye[0] + fx * 60, eye[1] + 3, eye[2] + fz * 60])
		};
	};

	/** The eyes are the camera: there is no drift to add to them. */
	rig = (t: number): Pose => {
		void t;
		return this.pose;
	};

	readonly firstPerson = true;

	entry = (from: string): Pose => {
		void from;
		return defaultEntry(this.wanted());
	};
	/**
	 * Toward a place, the way out is through its door: the camera is carried through the mouth
	 * and on. Anywhere else, the usual lunge.
	 */
	exit = (to: string, current: Pose): Pose => {
		const door = DOORS.includes(to) ? doorMouth(to) : undefined;
		if (!door) return defaultExit(current);
		const [x, y, z] = door;
		return { position: [x + 6, y, z], target: [x + 90, y + 4, z] };
	};

	chaos = (amount: number, focus: Vec3Tuple, push = 0) => {
		for (const skin of [
			this.cover,
			this.lattice,
			this.wild,
			this.colossi,
			this.portals,
			this.pods,
			this.hands,
			this.causeway,
			this.paths,
			this.lots,
			...this.roads.map((r) => r.skin)
		])
			skin.setChaos(amount, focus, push);
		this.fields.forEach((f) => f.setChaos(amount, focus, push));
		this.ocean.setChaos(amount, focus, push);
		this.citadel.setChaos(amount, focus, push);
	};

	fit = (aspect: number) => {
		this.narrow = aspect < 1;
		this.fov = this.narrow ? LOOK.portraitFov : LOOK.fov;
	};

	aim = (aim: Aim | undefined) => {
		this.aimed = aim;
	};

	light = (spots: readonly Spot[]) => {
		this.ocean.setSpots(spots);
		this.citadel.setSpots(spots);
		this.fields.forEach((f) => f.setSpots(spots));
	};

	/** Labels only for the megaliths of this ward and the next: a whole city of names is noise. */
	markers = (): Marker[] =>
		Object.entries(SECTION_BUILDINGS)
			.filter(([, b]) => {
				const ward = BUILDINGS.find((x) => x.machine === b.machine)!.ward;
				return ward === this.here || neighbours(this.here, true).includes(ward);
			})
			.map(([section, b]) => {
				const bay = BUILDINGS.find((x) => x.machine === b.machine)!;
				return {
					path: `/${section}`,
					at: [bay.at[0] - 2, bay.at[1] + 14, bay.at[2]],
					kind: 'dir',
					label: `${section}/`,
					note: b.name,
					hidden: false,
					state: this.aimed?.to === section ? 'focused' : 'idle',
					listOnly: false
				};
			});

	/** The section whose bay is under a point on screen. */
	pick = (view: View, at: ScreenPoint): string | undefined => {
		let best: { section: string; d: number } | undefined;
		for (const [section, b] of Object.entries(SECTION_BUILDINGS)) {
			const bay = BUILDINGS.find((x) => x.machine === b.machine)!;
			const there = worldToScreen(view, bay.at);
			if (there.depth <= 0) continue;
			const d = Math.hypot((there.at[0] - at[0]) * view.aspect, there.at[1] - at[1]);
			if (d < PICK_RADIUS * 2 && (!best || d < best.d)) best = { section, d };
		}
		return best?.section;
	};

	/** The sky is still and heavy: no lightning in the city's weather yet. */
	strike = () => {};

	/** React to what the Watcher is doing: the tower's eye follows it. */
	watch = (snapshot: WatcherSnapshot, dt: number) => {
		this.watched = huntLevel(snapshot);
		const idle = snapshot.phase === 'dormant' && !snapshot.encounter && !snapshot.traced;
		const wanted = idle ? { lid: 1, stare: 0 } : eyeMood(snapshot);
		const a = 1 - Math.exp(-dt / LID_LAG);
		this.eye = {
			lid: this.eye.lid + (Math.max(idle ? 1 : 0.3, wanted.lid) - this.eye.lid) * a,
			stare: this.eye.stare + (wanted.stare - this.eye.stare) * a
		};
	};

	/** Hold the city in a staged state for the arrival: wards lighting one by one. */
	cinematic = (stage?: { lid: number; stare: number; portals: number }) => {
		this.staged = stage?.portals;
		if (stage) {
			this.eye = { lid: stage.lid, stare: stage.stare };
		}
	};

	setActive = (active: boolean) => {
		// the eye was away while you were: it opens again as you come home
		if (active && !this.active) this.eye = { lid: 0, stare: 0 };
		this.active = active;
		this.citadel.setActive(active);
		this.ocean.setActive(active);
		this.spray.setActive(active);
		this.lattice.setActive(active);
		this.wild.setActive(active);
		this.colossi.setActive(active);
		this.portals.setActive(active);
		this.pods.setActive(active);
		this.hands.setActive(active);
		this.causeway.setActive(active);
		this.paths.setActive(active);
		this.lots.setActive(active);
		this.cover.setActive(active && wardsNear(this.here).has('harbour'));
		this.roads.forEach((r) => r.skin.setActive(active));
		this.near = '';
		this.fields.forEach((f) => f.setActive(active && !this.far.has(f)));
		this.staged = undefined;
		this.aimed = undefined;
		this.reach.clear();
	};

	/** Whether the ward's lights are on in the arrival's staging. */
	private lit = (ward: WardId) => {
		if (this.staged === undefined) return true;
		const order = PLACES.map((p) => p.id);
		return order.indexOf(ward) < (this.staged / 5) * order.length;
	};

	/** The light each section's bay throws on the water, as bright as it is reached for. */
	private doorLight = (): DoorLight => ({
		doors: Object.entries(SECTION_BUILDINGS)
			.slice(0, 5)
			.map(([section, b]) => {
				const bay = BUILDINGS.find((x) => x.machine === b.machine)!;
				const [r, g, bl] = getLocation(section)?.accent ?? [1, 1, 1];
				const luma = r * 0.2126 + g * 0.7152 + bl * 0.0722;
				const shown = this.lit(bay.ward) && this.engine.isUp(bay.machine);
				const k = shown
					? ((0.4 + (this.reach.get(section) ?? 0) * 0.9) * 0.8) / Math.max(luma, 0.35)
					: 0;
				return { colour: [r * k, g * k, bl * k] as Rgb, x: bay.at[0] - 8, z: bay.at[2] };
			}),
		eye: this.eye.lid
	});

	/** The ways that rise: tiles near the visitor stand, the rest lie under the water. */
	private stepWay = (dt: number) => {
		const cells: Cell[] = [];
		let revealed = 0;
		for (const [id, way] of Object.entries(this.ways)) {
			const state = rising[id];
			revealed = Math.max(revealed, state.revealed);
			// the visitor is only on a way if they are near one of its tiles
			const along = distanceAlong(way.tiles, this.body.at);
			const near = way.tiles.some(
				(t) => Math.hypot(t.cell.at[0] - this.body.at[0], t.cell.at[2] - this.body.at[2]) < 70
			);
			stepRise(way.rise, way.tiles, { ...state, player: near ? along : -1e9 }, dt);
			cells.push(...risenCells(way.tiles, way.rise));
		}
		// the hands reach out as a way begins to rise
		if (revealed > 0 && this.lastRevealed === 0) this.reachFor = 1.6;
		this.lastRevealed = revealed;
		this.causeway.setCells(cells);
	};

	/** Told where the camera ended up, so that the hands go where the eyes are looking. */
	eyes = (pose: Pose) => {
		this.seen = pose;
	};

	private drawHands = (dt: number) => {
		const pose = this.seen;
		if (!pose) return;
		const f = [0, 1, 2].map((i) => pose.target[i] - pose.position[i]);
		const len = Math.hypot(f[0], f[1], f[2]) || 1;
		const forward: Vec3Tuple = [f[0] / len, f[1] / len, f[2] / len];
		// right = up x forward in this left-handed frame, then the true up from it
		const flat = Math.hypot(forward[0], forward[2]) || 1;
		const right: Vec3Tuple = [forward[2] / flat, 0, -forward[0] / flat];
		const up: Vec3Tuple = [
			forward[1] * right[2] - forward[2] * right[1],
			forward[2] * right[0] - forward[0] * right[2],
			forward[0] * right[1] - forward[1] * right[0]
		];
		this.reachFor = Math.max(0, this.reachFor - dt);
		held.typing = Math.max(0, held.typing - dt);
		this.hands.setCells(
			handCells({
				eye: pose.position,
				forward,
				right,
				up,
				time: this.camTime,
				phase: this.body.phase,
				pace: this.body.pace,
				typing: Math.min(1, held.typing / 0.25),
				tapTime: this.camTime,
				reach: Math.min(1, this.reachFor),
				// rest where the terminal leaves room: low when it is folded away, near the middle when it is open
				lower:
					Math.min(0.08, -1 + 2 * (held.cover + 0.1) + 0.18) * Math.tan((this.fov ?? LOOK.fov) / 2)
			}),
			HAND_CELL
		);
	};

	update = (dt: number) => {
		if (!this.active) return;
		this.engine.step(dt);
		// the visitor goes where it was told, and the camera follows
		this.camTime += dt;
		this.body.step(dt);
		this.nearWard = nearestWard(this.body.at);
		// the eyes go with the feet; the way's target (what they look at) eases
		const wanted = this.wanted();
		const k = 1 - Math.exp(-dt / (this.body.state === 'idle' ? SETTLE : FOLLOW));
		this.pose = {
			position: wanted.position,
			target: lerp3(this.pose.target, wanted.target, k)
		};
		this.stepWay(dt);
		this.drawHands(dt);
		// the section being reached for lights up
		const a = 1 - Math.exp(-dt / REACH_LAG);
		for (const section of Object.keys(SECTION_BUILDINGS)) {
			const target = this.aimed?.to === section ? this.aimed.strength : 0;
			const before = this.reach.get(section) ?? 0;
			this.reach.set(
				section,
				Math.abs(target - before) < 0.002 ? target : before + (target - before) * a
			);
		}
		const light = this.doorLight();
		this.ocean.setLight(light);
		this.citadel.setLight(light);
		this.ocean.update(dt, this.storm);
		this.citadel.update(dt, this.storm);
		this.spray.update(dt, this.storm);
		this.lattice.update(dt);
		this.wild.update(dt);
		this.colossi.update(dt);
		this.portals.update(dt);
		this.pods.update(dt);
		this.hands.update(dt);
		this.causeway.update(dt);
		this.paths.update(dt);
		this.lots.update(dt);
		this.showLots(dt);
		this.cover.update(dt);
		for (const { skin } of this.roads) skin.update(dt);
		this.portals.setTints(
			DOORS.map((section) => {
				const [r, g, b] = getLocation(section)?.accent ?? [1, 1, 1];
				const up = this.engine.isUp(SECTION_BUILDINGS[section].machine);
				return [r, g, b, up ? (this.reach.get(section) ?? 0) : -0.8];
			})
		);
		this.cull();
		this.fields.forEach((f) => !this.far.has(f) && f.update(dt));
		this.showPods(dt);
		const { city } = this.engine;
		const lag = Math.max(0, ...city.of('graph').map((id) => city.lag(id)));
		for (const { street, field } of this.streets) {
			const [a, b] = [street.from, street.to];
			const rate = city.telemetry.rate(a, b, city.now);
			const cut = street.kind === 'bridge' && this.engine.bridgeCut;
			const canal = street.kind === 'canal' || street.kind === 'outbox';
			field.setPower(cut || !this.streetAlive(street) ? 0.03 : 1);
			const signalled =
				this.signalled &&
				((a === this.signalled.from && b === this.signalled.to) ||
					(a === this.signalled.to && b === this.signalled.from));
			if (signalled) {
				field.setPower(1);
				field.setHeat(1);
				continue;
			}
			field.setHeat(
				pulseHeat({ rate, failures: city.telemetry.failures(a, b, city.now), lag: canal ? lag : 0 })
			);
		}
		for (const { street, skin } of this.roads) {
			const rate = city.telemetry.rate(street.from, street.to, city.now);
			skin.setPower(
				wayPower({
					alive: this.streetAlive(street),
					cut: street.kind === 'bridge' && this.engine.bridgeCut,
					rate
				})
			);
		}
	};

	/** Draw only what is near the camera's ward: its pulses. */
	private cull = () => {
		const near = wardsNear(this.here);
		const key = [...near].sort().join();
		if (key === this.near) return;
		this.near = key;
		// the wreckage is only there to hide behind on the way in
		this.cover.setActive(this.active && near.has('harbour'));
		const wanted = (field: VoxelField, ...wards: WardId[]) => {
			const drawn = wards.some((w) => near.has(w));
			if (drawn === !this.far.has(field)) return;
			if (drawn) this.far.delete(field);
			else this.far.add(field);
			field.setActive(drawn);
		};
		for (const { street, field } of this.streets) wanted(field, street.from, street.to);
	};

	/** What each pod shows: how its machine is doing, its heartbeat, its job, and how busy it is. */
	private showPods = (dt: number) => {
		const ease = 1 - Math.exp(-dt / POD_EASE);
		const { city } = this.engine;
		const nodes = city.controlView()?.orchestrator.nodes;
		BUILDINGS.forEach((building, i) => {
			const { machine, ward } = building;
			const behind = building.service === 'mirror' && city.lag(machine) > MIRROR_BEHIND;
			const wanted = podWanted({
				up: this.engine.isUp(machine),
				slow: this.engine.isSlow(machine) || behind,
				cordoned: city.isCordoned(machine),
				unheard: !!nodes && nodes.get(machine)?.ready === false,
				lit: this.lit(ward),
				leads: this.engine.isLeader(machine),
				sinceBeat: city.sinceBeat(machine),
				job: city.jobOn(machine)?.progress ?? 0,
				load: city.telemetry.load(machine, city.now)
			});
			// two entries for each machine; a heartbeat and a job's progress are shown as they are
			wanted.forEach((target, k) => {
				const at = i * 8 + k;
				this.podStates[at] =
					k === 5 || k === 6 ? target : this.podStates[at] + (target - this.podStates[at]) * ease;
			});
		});
		this.pods.setStates(this.podStates);
	};

	/** Where the eye looks: toward the ward with the most machines in trouble, if any. */
	gaze = (): [number, number] => {
		const trouble = new Map<WardId, number>();
		for (const b of BUILDINGS) {
			const bad = !this.engine.isUp(b.machine) ? 1 : this.engine.isSlow(b.machine) ? 0.5 : 0;
			if (bad) trouble.set(b.ward, (trouble.get(b.ward) ?? 0) + bad);
		}
		const [worst] = [...trouble].sort((a, b) => b[1] - a[1])[0] ?? [];
		if (!worst) return [0, 0.3];
		const away = placeOf(worst).centre[0] - placeOf(this.here).centre[0];
		return [Math.max(-1, Math.min(1, away / 500)) * 0.9, 0.3];
	};

	/** The lots of slots follow what the control plane has decided about them. */
	private showLots = (dt: number) => {
		const slots = this.engine.city.controlView()?.slots;
		if (!slots) return;
		const targets = lotTargets(slots.owners, slots.move);
		const ease = 1 - Math.exp(-dt / LOT_EASE);
		let moved = false;
		targets.forEach((to, i) => {
			const at = this.lotAt[i] ?? (this.lotAt[i] = [...to] as Vec3Tuple);
			for (let k = 0; k < 3; k++) {
				const next = at[k] + (to[k] - at[k]) * ease;
				if (Math.abs(next - at[k]) > 0.01) moved = true;
				at[k] = Math.abs(to[k] - next) < 0.05 ? to[k] : next;
			}
		});
		if (moved || !this.lotsDrawn) {
			this.lotsDrawn = true;
			this.lots.setCells(allLotCells(this.lotAt, slots.owners, slots.move?.slot));
		}
	};

	/** A street is alive while some machine at each end is running. */
	private streetAlive = (street: Street) => {
		const upIn = (id: WardId) =>
			BUILDINGS.some((b) => b.ward === id && this.engine.isUp(b.machine));
		const bare = (id: WardId) => !BUILDINGS.some((b) => b.ward === id);
		return (bare(street.from) || upIn(street.from)) && (bare(street.to) || upIn(street.to));
	};

	dispose = () => this.disposable.dispose();
}

/** The ward whose centre is nearest a point. */
/** A street that is one of the shut ways: it rises out of the water instead of being drawn. */
const isCauseway = (street: Street) => !!wayBetween(`plaza:${street.from}`, `plaza:${street.to}`);

export const nearestWard = (at: readonly number[]): WardId =>
	PLACES.reduce((best, p) =>
		Math.hypot(p.centre[0] - at[0], p.centre[2] - at[2]) <
		Math.hypot(best.centre[0] - at[0], best.centre[2] - at[2])
			? p
			: best
	).id;
