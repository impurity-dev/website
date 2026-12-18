/**
 * The city as a place: a megalith for every ward, risen out of a black sea, the sea being the
 * mesh that joins everything. Skyways, pipes and the bridge cross the water high above it,
 * and the water works at the foot of every structure, rubbing against its rock and throwing
 * spray. Each machine is a lit bay set into the west face of its ward's megalith, and the
 * live engine decides what is lit: a dead machine goes dark, a slow one glows, the leader
 * of each group wears a beacon, a skyway goes quiet when either end is gone, and the bridge
 * breaks when it is cut. The camera stands at one ward at a time, low on the water.
 */
import { Lifecycle } from '#lib/core/lifecycle';
import { buildScenery, scenery, type Scenery } from './scenery';
import { LENS, lensFor, level } from '#lib/engine/cameras/head';
import type { SceneContext } from '@babylonjs/lite';
import { HUB_ID, type Rgb } from '#lib/content/locations';
import type { Vec3Tuple } from '#lib/engine/shared/math';
import type { Pose } from '#lib/engine/cameras/director';
import type { Spot } from '#lib/engine/effects/spotlights';
import { worldToScreen, type ScreenPoint, type View } from '#lib/engine/scene/framing';
import {
	defaultEntry,
	defaultExit,
	type Actable,
	type Aged,
	type Beatable,
	type Buildable,
	type Dryable,
	type Fitting,
	type Framed,
	type Glimpsing,
	type HostEye,
	type Hosting,
	type Locatable,
	type Marked,
	type Marker,
	type Moody,
	type Patrol,
	type Patrolled,
	type Quiet,
	type RealmCore,
	type RealmTheme,
	type Safe,
	type Seeing,
	type Sight,
	type Sighted,
	type Skied,
	type Threatened,
	type Warpable,
	type Watching
} from '#lib/engine/scene/realm';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import { VoxelFactory } from '#lib/engine/voxels/factory';
import { lerp3, type Random } from '#lib/engine/voxels/shapes';
import { groundCells, wreckCells } from '#lib/visit/later/world';
import {
	HARBOUR as HARBOUR_AT,
	TOLD_BY_ATTACK,
	aheadOf,
	droneCells,
	droneShafts,
	eyeShaft,
	toldPhase,
	waveCells,
	type Along,
	type Told
} from '#lib/visit/later';
import { TOWNS, lanternsOf, townCubes } from '#lib/visit/city/metropolis/wards/towns';
import { LAMP_COUNT } from '#lib/engine/effects/lamps';
import { rampartCubes } from '#lib/visit/city/metropolis/skyline/rampart';
import { OURS, Turn, type Mood } from '#lib/engine/effects/turn';
import { SystemList, type TickTimer } from '#lib/core/tickable';
import { StateMachine } from '#lib/core/state-machine';
import type { Era } from '#lib/engine/scene/realm';
import type { Live } from '#lib/sims/system';
import type { Aim } from '#lib/kit/shell';
import { BUILDINGS as SECTION_BUILDINGS, type WardId } from '#lib/sims/topology';
import { eyeMood, huntLevel, type WatcherSnapshot } from '#lib/kit/watcher';
import { Citadel, buildCitadelVoxels } from '#lib/visit/city/metropolis/skyline/citadel';
import type { DoorLight } from './door-light';
import { Ocean, type Hole } from '#lib/visit/city/metropolis/weather/ocean';
import { BUILD, BUILT, builtAt, type BuildShape } from '#lib/engine/effects/build';
import { Portal } from '#lib/engine/scene/portal';
import { BUILDINGS, neighbours, PLACES, placeOf, STREETS, type Street, nearestWard } from './plan';
import { LatticeSkin } from '#lib/engine/voxels/lattice-skin';
import { CELL } from '#lib/engine/voxels/lattice';
import { Skyline, type PackedCubes } from '#lib/engine/scene/skyline';
import { DOORS, doorMouth, MOUTHS, portalCells } from './portals';
import {
	pulseCells,
	pulseHeat,
	pulsePower,
	streetCells,
	wayPower
} from '#lib/visit/city/metropolis/wards/streets';
import { allPodCells, POD_SLOTS, POD_STRIDE, podWanted, ringWanted, SIGN_SLOT } from './pods';
import { homeOf, PARTITIONS, SLOTS, STUCK } from '#lib/sims/system';
import { allLotCells, lotTargets } from './slots';
import { COLOSSI, latticeCells, towerEye } from '#lib/visit/city/metropolis/skyline/spires';
import { SprayEmitter } from '#lib/visit/city/metropolis/weather/spray';
import { RainEmitter, type Roof } from '#lib/visit/city/metropolis/weather/rain';
import { createStormState } from '#lib/visit/city/metropolis/weather/storm';
import { ASIDE, BargeFleet, bargeWays, boats, roadCars } from './traffic';
import { CITY_HOLOGRAMS } from './holograms';
import { WATERFRONT_BUILD, waterfrontCubes } from '#lib/visit/city/metropolis/skyline/waterfront';
import { circuitCubes } from './circuits';
import { Holograms } from '#lib/engine/effects/holograms';
import { SEARCHLIGHTS, searchlightsAt } from '#lib/visit/city/metropolis/weather/searchlights';
import { Beam, type BeamShape } from '#lib/engine/effects/beam';
import { MoverSwarm } from '#lib/engine/voxels/movers';
import type { Avatar } from './avatar';
import type { Cell } from '#lib/engine/voxels/lattice';
import {
	EYE_HEIGHT,
	findLandmark,
	landmark,
	LANDMARKS,
	navCells,
	onFoot,
	primeLinks,
	wayBetween
} from './nav';
import { exposure, WATCH_GLOW, WATCH_ROOM, watchedCells, type Exposure } from './exposure';
import {
	distanceAlong,
	RiseThrottle,
	riseEvents,
	rising,
	risenCells,
	stepRise,
	wayTiles,
	type Rose,
	type Tile
} from './terrain';
import type { Settings } from '#lib/core/settings';
import { withDefaults } from '#lib/core/props';

export const CITY_THEME: RealmTheme = {
	accent: [1, 0.82, 0.6],
	// a dense crimson smog that takes the far sea and the far country alike
	fogColor: [0.034, 0.01, 0.017],
	fogDensity: 0.0054,
	banks: 1,
	clearColor: [0.008, 0.012, 0.02]
};

/**
 * A part of the world drawn in the city's but made elsewhere (the street you arrive in): the
 * city shows it while the ward it lies by is near, turns and builds its skins with its own,
 * has its signs hung, and judges its air where it says.
 */
/** Where the air is judged when no district says. */
const HARBOUR_AIR: Vec3Tuple = [-624, 0, -8];

/** How far a lantern lights what is round it, the farthest from the eyes that one is lit, and its colour. */
const LANTERN = { reach: 20, far: 120, dim: 0.12, colour: [1, 0.55, 0.2] } as const satisfies {
	reach: number;
	far: number;
	dim: number;
	colour: Rgb;
};

export type Staging = {
	focus: Vec3Tuple;
	shape: BuildShape;
	elapsed: number;
	/** Seconds since the watcher came up on what stands near them (negative: not yet). */
	beside: number;
};

export type District = {
	readonly ward: WardId;
	readonly airAt: Vec3Tuple;
	skins(): LatticeSkin[];
	setActive(active: boolean): void;
	update(dt: number): void;
	/** Skins built and undone with the city's, but never turned. */
	steady?(): LatticeSkin[];
	/** Where the eyes are this frame. */
	seenFrom?(eye: Vec3Tuple, target?: Vec3Tuple): void;
	/** No sky at all (the street's fall). */
	noSky?(): boolean;
	/** Whether the eyes are under its roof: nothing hunts there. */
	indoors?(): boolean;
	/** Where no rain falls. */
	roof?(): Roof | undefined;
	/** Where a thing named at the prompt is, and what can be looked at from here. */
	locate?(what: string): Vec3Tuple | undefined;
	sights?(): Sight[];
	glimpsed?(what: string): void;
	/** Hang its signs, red as far as the change has reached each, those the build has got to. */
	hang?(turn: Turn, building: { elapsed: number; focus: Vec3Tuple } | undefined): void;
	/** The opening is at `beat` (none: not running): for what it has done to the district. */
	beat?(beat: string | undefined): void;
	/** Calm, turning or angry, as the city is. */
	mood?(mood: Mood): void;
	era?(era: Era): void;
	/** Something done in the opening, for the district to show (the city lashing at you). */
	acted?(deed: { verb: string; thing: string; detail?: number }): void;
	/** Where no sea is drawn under it, if it stands over the dark. */
	hole?(): Hole | undefined;
	/** The ground that has come up out of the water since last asked, for its sound. */
	rose?(): Rose[];
	/** Its cubes as they are drawn, for how low something flying over it may go. */
	solids?(): readonly PackedCubes[];
	/**
	 * While the city is watched from it as it is built: where the city rises from, how fast, and
	 * how far it has got (its own to say, whatever the arrival's build is doing).
	 */
	staging?(): Staging | undefined;
	/** How thick the air is while it is the district's own (a long view), if not the city's. */
	air?(): number | undefined;
	/** And how thick the banks of fog are then. */
	banks?(): number | undefined;
	/** How far into the world's build (none: whole), for what it places itself. */
	build?(elapsed: number | undefined, focus: Vec3Tuple): void;
	dispose(): void;
};

/** The calm world's air: a wet, dreary haze, lit faintly by the neon it hangs in. */
const CALM_FOG = [0.02, 0.034, 0.05] as const;
const CALM_FOG_DENSITY = 0.0115;

/** How near on screen a click must be to a bay (as a share of the screen's height). */
const PICK_RADIUS = 0.2;
const LID_LAG = 0.5;
/** How closely the camera follows the visitor going, and how slowly it settles when it stops (seconds). */
const FOLLOW = 0.28;
const SETTLE = 0.8;
/** Further than anyone goes in a frame: they have been moved, and the view cuts to the new place. */
const MOVED = 20;
export const moved = (from: Vec3Tuple, to: Vec3Tuple) =>
	Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) > MOVED;
/** How fast a pod's light changes with its machine's state (seconds). */
const POD_EASE = 0.35;
/** How fast a lot of keys crosses between the shards (seconds). */
const LOT_EASE = 0.6;
/** Records the other region may be behind by before its pod looks uneasy. */
const MIRROR_BEHIND = 80;
const REACH_LAG = 0.18;
/** The sections a door opens to, and where each door's mouth is (both fixed, so made once). */
const SECTIONS = Object.keys(SECTION_BUILDINGS);
const MOUTH_AT = DOORS.map((section) => doorMouth(section));

/** The sea: its voxels are this far apart, over this many cells each way from the centre. */
export const SEA = { spacing: 3, size: 290 } as const;

/** Wards this many streets from the camera's are lit and alive; the rest stand as stone. */
export const NEAR_STREETS = 2;

/** The wards within `hops` streets of `from`, the west region included. */
const walkWards = (from: WardId, hops: number): Set<WardId> => {
	const seen = new Set<WardId>([from]);
	let edge: WardId[] = [from];
	for (let i = 0; i < hops; i++) {
		edge = edge.flatMap((id) => neighbours(id, true)).filter((id) => !seen.has(id));
		edge.forEach((id) => seen.add(id));
	}
	return seen;
};

const NEAR_OF = new Map<WardId, ReadonlySet<WardId>>();

/**
 * The wards within `hops` streets of one. The usual reach is asked for every frame and changes
 * only with the ward, so it is worked out once per ward and the same set handed back.
 */
export const wardsNear = (from: WardId, hops = NEAR_STREETS): ReadonlySet<WardId> => {
	if (hops !== NEAR_STREETS) return walkWards(from, hops);
	let set = NEAR_OF.get(from);
	if (!set) NEAR_OF.set(from, (set = walkWards(from, hops)));
	return set;
};

/** What the city is made from. */
export type CityRealmProps = {
	/** The citadel's stone, packed (`buildCitadelVoxels`). */
	stone: { matrices: Float32Array; count: number };
	/** The city's scenery; made here when not handed in. */
	built?: Scenery;
	scene: SceneContext;
	shaders: ShaderLibrary;
	random?: Random;
	/** The live system the city shows. */
	engine: Live;
	/** The visitor's body. */
	body: Avatar;
	/** Times the city's systems (the world's frame profiler), so they show in its list. */
	time?: TickTimer;
	districts?: readonly District[];
	/** What the visitor asked of the page. */
	settings: Settings;
};

const DEFAULTS = {
	random: Math.random as Random,
	districts: [] as readonly District[]
} satisfies Partial<CityRealmProps>;

type TowerHostProps = { gaze: () => [number, number] };

/** The tower's eye as the Watcher's host: placed on the tower, looking where the city says. */
class TowerHost implements HostEye {
	readonly placement: HostEye['placement'];
	readonly drawn = true;

	constructor(private readonly props: TowerHostProps) {
		const eye = towerEye();
		this.placement = {
			centre: [eye.x, eye.y, eye.z],
			size: eye.radius,
			right: [0, 0, -1],
			up: [0, 1, 0],
			normal: [-1, 0, 0]
		};
	}

	// the eye looks toward whichever ward is doing worst, and straight out when all is well
	get screen(): [number, number] {
		return this.props.gaze();
	}
}

export class CityRealm
	extends Lifecycle
	implements
		RealmCore,
		Warpable,
		Dryable,
		Buildable,
		Framed,
		Fitting,
		Seeing,
		Locatable,
		Sighted,
		Marked,
		Actable,
		Glimpsing,
		Threatened,
		Beatable,
		Quiet,
		Skied,
		Safe,
		Hosting,
		Patrolled,
		Moody,
		Aged,
		Watching<WatcherSnapshot>
{
	readonly id = HUB_ID;
	readonly theme = CITY_THEME;
	readonly ceiling = 260;
	/** The tower's eye is the Watcher's, drawn in front of the tower: the necropolis's, not the metropolis's. */
	private readonly towerHost = new TowerHost({ gaze: () => this.gaze() });
	get hostEye(): HostEye | undefined {
		return this.standing.is('necropolis') ? this.towerHost : undefined;
	}
	fov: number | undefined = LENS.wide;

	private readonly citadel: Citadel;
	private readonly ocean: Ocean;
	private readonly spray: SprayEmitter;
	/** Rain, falling round the eyes wherever they are. */
	private readonly rain: RainEmitter;
	/** What is drawn here but made elsewhere: the street you arrive in. */
	private readonly districts: readonly District[];
	private readonly lattice: LatticeSkin;
	private readonly wild: LatticeSkin;
	private readonly colossi: LatticeSkin;
	/**
	 * Which city stands. The tendrils and the far country are the necropolis's: the metropolis
	 * has none, and the swap is made while the safehouse is shown, so the warp back finds it built.
	 */
	private readonly standing = new StateMachine<Era, { type: Era }>({
		id: 'era',
		initial: 'metropolis',
		states: {
			metropolis: { to: ['necropolis'], on: { necropolis: () => 'necropolis' } },
			necropolis: { to: ['metropolis'], on: { metropolis: () => 'metropolis' } }
		}
	});
	/** The five doors. */
	private readonly portals: LatticeSkin;
	/** The light in each door's mouth, in the order of `DOORS`. */
	private readonly mouths: Portal[];
	/** Whether the eyes are under a district's roof. */
	private sheltered = false;
	/** Seen from inside a warp's tunnel: no rain. */
	private dried = false;
	/** How far the world is broken apart by a trip (0 to 1). */
	private undone = 0;
	/** The machines as pods, and what each is doing (a vec4 each; eased, so a change is a fade). */
	private readonly pods: LatticeSkin;
	/** The visitor, and the marks of where it can go. */
	private readonly body: Avatar;
	private readonly paths: LatticeSkin;
	/** The rails and posts round a watched stretch, and which stretch they are round. */
	private readonly marks: LatticeSkin;
	/** The attack the causeway's run is drawing (the wave, the drones, the eye's beam), and how long since it began. */
	private told: { kind: Told; seconds: number } | undefined;
	private readonly toldSkin: LatticeSkin;
	private readonly toldBeams: Beam[];
	/** Where the eyes were last, for what comes at them. */
	private seen: Vec3Tuple = [0, 0, 0];
	private marked: Exposure['line'] = [];
	/** The way that rises out of the water, and how far up each of its tiles is. */
	private readonly causeway: LatticeSkin;
	private readonly ways: Record<string, { tiles: Tile[]; rise: Float32Array }> =
		Object.fromEntries(
			Object.entries(wayTiles()).map(([id, tiles]) => [
				id,
				{ tiles, rise: new Float32Array(tiles.length) }
			])
		);
	private readonly throttle = new RiseThrottle();
	private roses: Rose[] = [];
	/** The ward the visitor is nearest to. */
	private nearWard: WardId = 'harbour';
	private camTime = 0;
	private readonly podStates = new Float32Array(POD_SLOTS * POD_STRIDE);
	/** The slots of keys as lots, on the shard that holds each. */
	private readonly lots: LatticeSkin;
	private readonly lotAt: Vec3Tuple[] = [];
	private lotsDrawn = false;
	/** The wreckage the opening hides behind, out on the water west of the harbour. */
	private readonly cover: LatticeSkin;
	/** Every ward's buildings (`towns.ts`). */
	private readonly towns: { skin: LatticeSkin }[];
	/** The platform and causeway: ground we made, drawn in our colour. */
	private readonly ground: LatticeSkin;
	/** Cars on the roads, boats on the water, and the shafts of light over the roofs. */
	private readonly cars: MoverSwarm;
	private readonly boats: MoverSwarm;
	/** The log's barges on the canals: a state of the log, drawn only while the city is shown. */
	private readonly barges: MoverSwarm;
	private readonly fleet: BargeFleet;
	private readonly searchlights: Beam[];
	private lightClock = 0;
	/** The holograms of the calm night. */
	private readonly holograms: Holograms;
	/** Whether it is the calm night: boats out, holograms over the roofs. */
	private afloat = false;

	/** The calm night's things: nothing is out on an angry sea. */
	private showCalm = () => {
		this.boats.skin.setActive(this.active && this.afloat);
		this.holograms.setActive(this.active && this.afloat);
	};

	/** The boats and the holograms are the calm night's; so are the swinging shafts. */
	private enliven = (dt: number) => {
		this.lightClock += dt;
		const still = this.turn.mood === 'calm';
		if (still !== this.afloat) {
			this.afloat = still;
			this.showCalm();
		}
		this.raise();
		// each of the city's holograms comes on as the build reaches where it hangs
		this.holograms.power((i) => this.sinceBuilt(CITY_HOLOGRAMS[i].at));
		this.holograms.update(dt);
		this.cars.update(dt);
		this.boats.update(dt);
		const { vitals: signs } = this.engine;
		this.fleet.step(dt, signs.partitions(), STUCK);
		this.barges.update(dt, this.fleet.hidden(Math.min(ASIDE, signs.deadLetters())));
		searchlightsAt(this.lightClock).forEach((shaft, i) => {
			const power = shaft.power * (still ? this.solid(shaft.apex) : 0);
			this.searchlights[i].set(power > 0 ? { ...shaft, power } : undefined, dt);
		});
	};
	/** How far the world has turned, from the tower out. */
	private readonly turn = new Turn({ origin: placeOf('tower').centre });
	private readonly scene: SceneContext;
	/** The ways between wards, a skin each so one can go dark on its own. */
	private readonly roads: { street: Street; skin: LatticeSkin }[] = [];
	/** The pulses above each way that carries something, a skin each. */
	private readonly streets: { street: Street; pulses: LatticeSkin }[] = [];
	private readonly storm = createStormState();
	private readonly engine: Live;
	private aimed: Aim | undefined;
	/** How lit each section's bay is, as the terminal or the mouse reaches for it. */
	private readonly reach = new Map<string, number>();
	private narrow = false;
	private looking: WardId | undefined;
	private signalled: { from: WardId; to: WardId } | undefined;
	/** The fields of wards too far from the camera to draw. */
	private readonly far = new Set<LatticeSkin>();
	private clock = 0;
	private near = '';
	private pose: Pose;
	private eye = { lid: 1, stare: 0 };
	private watched = 0;
	/** The arrival's staging: how many wards have lit so far (everything, if not staged). */
	private staged: number | undefined;
	private active = false;

	/** The city takes a few seconds to build: this lets the page paint while it does. */
	static create = async (props: Omit<CityRealmProps, 'stone' | 'built'>) => {
		const [stone, built] = await Promise.all([buildCitadelVoxels(), scenery()]);
		primeLinks(built.links);
		return new CityRealm({ ...props, stone, built });
	};

	constructor(private readonly props: CityRealmProps) {
		super();
		const {
			scene,
			shaders,
			random,
			engine,
			body,
			districts,
			stone,
			built = buildScenery()
		} = withDefaults(props, DEFAULTS);
		this.engine = engine;
		if (props.time) this.list.timeWith(props.time);
		this.body = body;
		this.districts = districts;
		this.scene = scene;

		this.citadel = new Citadel({ scene, shaders, voxels: stone });
		this.ocean = new Ocean({
			scene,
			shaders,
			voxelManager: new VoxelFactory({ engine: scene.surface.engine }),
			size: SEA.size,
			spacing: SEA.spacing
		});
		this.spray = new SprayEmitter({ scene, shaders });
		this.rain = new RainEmitter({ scene, shaders });
		const lattice = latticeCells();
		this.lattice = new LatticeSkin({
			scene,
			shaders,
			voxelManager: new VoxelFactory({ engine: scene.surface.engine }),
			cells: lattice,
			accent: [1, 0.04, 0.07],
			name: 'city-lattice'
		});
		this.wild = new LatticeSkin({
			scene,
			shaders,
			voxelManager: new VoxelFactory({ engine: scene.surface.engine }),
			cells: built.wild,
			accent: [1, 0.04, 0.07],
			name: 'city-wild',
			sway: 26
		});
		this.colossi = new LatticeSkin({
			scene,
			shaders,
			voxelManager: new VoxelFactory({ engine: scene.surface.engine }),
			cells: built.colossi,
			accent: [1, 0.04, 0.07],
			name: 'city-colossi',
			sway: 40,
			ceiling: COLOSSI.ceiling
		});
		this.portals = new LatticeSkin({
			scene,
			shaders,
			voxelManager: new VoxelFactory({ engine: scene.surface.engine }),
			cells: portalCells(),
			accent: [1, 0.04, 0.07],
			name: 'city-portals',
			sway: 4
		});
		this.mouths = DOORS.map(
			(section) =>
				new Portal({
					scene,
					shaders,
					spec: {
						at: doorMouth(section),
						facing: [-1, 0, 0],
						tint: OURS,
						...MOUTHS[section]
					}
				})
		);
		for (const mouth of this.mouths) this.own(mouth);
		this.pods = new LatticeSkin({
			scene,
			shaders,
			voxelManager: new VoxelFactory({ engine: scene.surface.engine }),
			cells: allPodCells(),
			accent: [1, 0.04, 0.07],
			name: 'city-pods',
			shader: 'pods',
			states: POD_SLOTS * 3
		});
		this.podStates.fill(0);
		const owners = Array.from({ length: SLOTS }, (_, slot) => homeOf(slot));
		const start = lotTargets(owners).map((p) => [...p] as Vec3Tuple);
		this.lots = new LatticeSkin({
			scene,
			shaders,
			voxelManager: new VoxelFactory({ engine: scene.surface.engine }),
			cells: allLotCells(start, owners),
			accent: [1, 0.04, 0.07],
			name: 'city-lots',
			sway: 2
		});
		this.causeway = new LatticeSkin({
			scene,
			shaders,
			voxelManager: new VoxelFactory({ engine: scene.surface.engine }),
			cells: Object.values(this.ways).flatMap((w) => w.tiles.map((t) => t.cell)),
			accent: OURS,
			calm: OURS,
			name: 'city-causeway',
			sway: 0,
			room: Object.values(this.ways).reduce((n, w) => n + w.tiles.length, 0)
		});
		this.paths = new LatticeSkin({
			scene,
			shaders,
			voxelManager: new VoxelFactory({ engine: scene.surface.engine }),
			cells: navCells(),
			accent: OURS,
			calm: OURS,
			name: 'city-paths',
			sway: 0
		});
		this.marks = new LatticeSkin({
			scene,
			shaders,
			voxelManager: new VoxelFactory({ engine: scene.surface.engine }),
			cells: [],
			accent: WATCH_GLOW.clear,
			name: 'city-watched',
			sway: 0,
			room: WATCH_ROOM
		});
		this.toldSkin = new LatticeSkin({
			scene,
			shaders,
			voxelManager: new VoxelFactory({ engine: scene.surface.engine }),
			cells: [],
			accent: [1, 0.04, 0.07],
			name: 'city-told',
			sway: 2,
			room: 700
		});
		this.toldBeams = Array.from(
			{ length: 3 },
			(_, i) => new Beam({ scene, shaders, name: `city-told-${i}`, tint: [1, 0.1, 0.08] })
		);
		this.cover = new LatticeSkin({
			scene,
			shaders,
			voxelManager: new VoxelFactory({ engine: scene.surface.engine }),
			cells: wreckCells(random),
			accent: [1, 0.04, 0.07],
			name: 'city-cover',
			sway: 3
		});
		this.towns = [
			...TOWNS.map((town) => ({ name: town.ward, cubes: townCubes(town) })),
			// the outer wall round the side we walk, made and lit as the wards are
			{ name: 'rampart', cubes: rampartCubes() },
			// the giant parts of a computer that stand beyond them
			{ name: 'circuits', cubes: circuitCubes() },
			// the bridge and the tall towers the ride in looks at across the water
			{ name: 'waterfront', cubes: waterfrontCubes() }
		].map(({ name, cubes }) => ({
			skin: new LatticeSkin({
				scene,
				shaders,
				voxelManager: new VoxelFactory({ engine: scene.surface.engine }),
				cells: cubes,
				accent: [1, 0.04, 0.07],
				calm: [0.25, 0.85, 1],
				name: `city-town-${name}`,
				shader: 'town',
				sway: 4
			})
		}));
		this.ground = new LatticeSkin({
			scene,
			shaders,
			voxelManager: new VoxelFactory({ engine: scene.surface.engine }),
			cells: groundCells(),
			accent: OURS,
			calm: OURS,
			name: 'city-ground',
			sway: 0
		});
		// the way from the harbour to Edge is the causeway, which rises out of the water: it is not drawn here
		const shown = STREETS.filter((street) => !isCauseway(street));
		for (const street of shown)
			this.roads.push({
				street,
				skin: new LatticeSkin({
					scene,
					shaders,
					voxelManager: new VoxelFactory({ engine: scene.surface.engine }),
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
				pulses: new LatticeSkin({
					scene,
					shaders,
					voxelManager: new VoxelFactory({ engine: scene.surface.engine }),
					cells: pulseCells(street),
					accent: [1, 0.04, 0.07],
					name: `pulse-${street.from}-${street.to}`,
					sway: 3
				})
			});
		}

		// what goes about: cars on the roads, boats on the water, and the lights over the roofs
		this.cars = new MoverSwarm({ scene, shaders, name: 'city-cars', movers: roadCars(shown) });
		this.boats = new MoverSwarm({ scene, shaders, name: 'city-boats', movers: boats() });
		this.fleet = new BargeFleet({ ways: bargeWays(shown), partitions: PARTITIONS });
		this.barges = new MoverSwarm({
			scene,
			shaders,
			name: 'city-barges',
			movers: this.fleet.movers
		});
		this.searchlights = Array.from(
			{ length: SEARCHLIGHTS },
			(_, i) => new Beam({ scene, shaders, name: `searchlight-${i}`, tint: [0.2, 0.8, 1] })
		);

		this.holograms = new Holograms({
			scene,
			shaders,
			name: 'city-holograms',
			holograms: CITY_HOLOGRAMS
		});
		this.holograms.setActive(false);

		for (const part of [
			this.holograms,
			this.cars,
			this.boats,
			this.barges,
			...this.searchlights,
			this.citadel,
			this.ocean,
			this.spray,
			this.lattice,
			this.wild,
			this.colossi,
			this.portals,
			this.pods,
			this.causeway,
			this.paths,
			this.marks,
			this.lots,
			this.cover,
			this.toldSkin,
			...this.toldBeams,
			...this.towns.map((t) => t.skin),
			this.ground,
			this.rain,
			...this.districts,
			...this.roads.map((r) => r.skin),
			...this.streets.map((s) => s.pulses)
		])
			this.own(part);
		this.standing.start();
		this.citadel.setNecropolis(false);
		this.ownSubscriber(() => void this.standing.stop());
		this.pose = this.wanted();
		// how low the drones may fly: over every building, spire, pod and door, and the districts
		for (const town of TOWNS) this.skyline.addPacked(townCubes(town));
		this.skyline.addPacked(rampartCubes());
		for (const cells of [lattice, built.wild, built.colossi, portalCells(), allPodCells()])
			if ('matrices' in cells) this.skyline.addPacked(cells);
			else
				this.skyline.addCubes(
					cells.map((c) => c.at),
					CELL
				);
		for (const district of districts)
			for (const packed of district.solids?.() ?? []) this.skyline.addPacked(packed);
		this.registerSystems();
	}

	/** The top of whatever stands under a flier anywhere in the city (`radius` round it). */
	private readonly skyline = new Skyline();

	/** How low something flying at `x, z` may go: over whatever stands within `radius`. */
	air = (x: number, z: number, radius: number) => this.skyline.topAt(x, z, radius);

	get patrol(): Patrol {
		const [x, , z] = PLACES.find((p) => p.id === this.here)!.centre;
		return { centre: [x - 70, 0, z], radius: 120, height: 70, floor: 1 };
	}

	/** The ward the camera is at. */
	get here(): WardId {
		return this.looking ?? this.nearWard;
	}

	/** Make the street the signal runs along throb brightly, or (with nothing) stop. */
	signal = (way: { from: WardId; to: WardId } | undefined) => {
		this.signalled = way;
	};

	/** Look at a ward from where you stand (the west region is only ever looked at). */
	view = (target: WardId | undefined) => {
		this.looking = target;
	};

	/**
	 * Where the camera wants to be: the visitor's own eyes. Walking, they look ahead; standing at a
	 * landmark, toward what it is for, without craning; and a ward asked for with `look` is turned to.
	 */
	private wanted = (): Pose => {
		const { body } = this;
		const bob =
			body.state === 'walking' ? Math.sin(body.phase * 2) * 0.28 * Math.min(1, body.pace) : 0;
		const eye: Vec3Tuple = [body.at[0], body.at[1] + EYE_HEIGHT + bob, body.at[2]];
		const node = body.node ? landmark(body.node) : undefined;
		if (this.looking) {
			const [x, , z] = placeOf(this.looking).centre;
			return level(eye, [x, 40, z]);
		}
		if (body.state === 'idle' && node) return level(eye, node.look);
		// on the move: ahead, and a little up, since the city is above you
		const [fx, fz] = [Math.sin(body.heading), Math.cos(body.heading)];
		return { position: eye, target: [eye[0] + fx * 60, eye[1] + 3, eye[2] + fz * 60] };
	};

	/** Where something named at the prompt is: a door, or somewhere you can walk to. */
	locate = (what: string): Vec3Tuple | undefined => {
		const theirs = this.districts.map((d) => d.locate?.(what)).find((at) => at);
		if (theirs) return theirs;
		if (DOORS.includes(what)) return doorMouth(what);
		const to = findLandmark(what);
		if (!to) return undefined;
		if (to.kind === 'door') return doorMouth(to.section!);
		const [x, y, z] = to.at;
		return to.id === this.body.node ? undefined : [x, y + EYE_HEIGHT + 6, z];
	};

	/** The doors and the plazas that can be made out from here, and the walk to each. */
	sights = (): Sight[] => {
		const theirs = this.districts.flatMap((d) => d.sights?.() ?? []);
		return theirs.length ? theirs : this.ownSights();
	};

	private ownSights = (): Sight[] =>
		LANDMARKS.filter(onFoot)
			.filter((l) => l.id !== this.body.node && wardsNear(this.here).has(l.ward))
			.map((l) => ({
				key: l.kind === 'door' ? `/${l.section}` : l.id,
				at: this.locate(l.names[0])!,
				label: l.names[0],
				command: `go ${l.names[0]}`
			}));

	/** The eyes are the camera: there is no drift to add to them. */
	rig = (t: number): Pose => {
		void t;
		return this.pose;
	};

	readonly firstPerson = true;
	readonly stature = EYE_HEIGHT;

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

	/**
	 * The air where we stand out on the water: a thick, rain-soaked haze while the world is calm,
	 * lit by the street's neon, the thinner crimson smog once the change has reached it.
	 */
	private tintFog = () => {
		if (!this.active || !this.scene.fog) return;
		const [x, , z] = this.districts[0]?.airAt ?? HARBOUR_AIR;
		const anger = this.turn.angerAt(x, z);
		CITY_THEME.fogColor.forEach((angry, i) => {
			this.scene.fog!.color[i] = CALM_FOG[i] + (angry - CALM_FOG[i]) * anger;
		});
		this.scene.fog.density =
			this.districts.map((d) => d.air?.()).find((a) => a !== undefined) ??
			CALM_FOG_DENSITY + (CITY_THEME.fogDensity - CALM_FOG_DENSITY) * anger;
		// the banks ride in the fog's `end` (`fog.wgsl`)
		this.scene.fog.end =
			this.districts.map((d) => d.banks?.()).find((b) => b !== undefined) ??
			CITY_THEME.banks!;
	};

	/** Every lattice skin of the city: what is undone together and turns together. */
	private skins = (): LatticeSkin[] => [
		this.cover,
		...this.towns.map((t) => t.skin),
		this.ground,
		...this.districts.flatMap((d) => d.skins()),
		this.lattice,
		this.wild,
		this.colossi,
		this.portals,
		this.pods,
		this.causeway,
		this.paths,
		this.marks,
		this.lots,
		this.cars.skin,
		this.boats.skin,
		this.barges.skin,
		...this.roads.map((r) => r.skin),
		...this.streets.map((s) => s.pulses)
	];

	/**
	 * Calm (a clean, still world), turning (the change spreading out from the tower) or angry
	 * (the world as the Watcher keeps it). Our own ground stays ours either way.
	 */
	mood = (mood: Mood) => {
		this.turn.set(mood);
		for (const d of this.districts) d.mood?.(mood);
	};

	acted = (deed: { verb: string; thing: string; detail?: number }) => {
		for (const d of this.districts) d.acted?.(deed);
	};

	beat = (beat: string | undefined) => {
		// a skip, or the next leg, leaves none of the last one's attack behind
		this.told = undefined;
		for (const d of this.districts) d.beat?.(beat);
	};

	/** The metropolis stands, or the necropolis that replaces it: set while unseen. */
	era = (era: Era) => {
		this.standing.send({ type: era });
		this.citadel.setNecropolis(this.standing.is('necropolis'));
		this.showOurs();
		this.showOmens();
	};

	get turned(): Mood {
		return this.turn.mood;
	}

	/** No sky while any part of it says so: the fall into the dark. */
	noSky = () => this.districts.some((d) => d.noSky?.());

	/** The sky is as calm as the air is, where the air is judged. */
	calm = () => {
		const [x, , z] = this.districts[0]?.airAt ?? HARBOUR_AIR;
		return 1 - this.turn.angerAt(x, z);
	};

	/** How much of what stands at `at` is there: not before the build reaches it, nor undone. */
	private solid = (at: Vec3Tuple) => {
		const build = this.staging() ?? this.building;
		const shape = this.staging()?.shape;
		return build && build.elapsed <= builtAt(build.focus, at, shape) + BUILD.pop
			? 0
			: Math.max(0, 1 - this.undone);
	};

	/** Seconds since the build reached `at` (negative: not yet; endless once all is built). */
	private sinceBuilt = (at: Vec3Tuple) => {
		const stage = this.staging();
		const build = stage ?? this.building;
		return build
			? build.elapsed - builtAt(build.focus, at, stage?.shape) - BUILD.pop
			: Infinity;
	};

	/** How a district would have the city built, while it is watched from there. */
	private staging = () => this.districts.map((d) => d.staging?.()).find((s) => s);

	private readonly lanterns: readonly Vec3Tuple[] = TOWNS.flatMap(lanternsOf);
	private lanternClock = 0;

	/** The lanterns nearest the eyes (those the build has reached) light what is round them. */
	private lightLanterns = (dt: number) => {
		this.lanternClock += dt;
		if (this.lanternClock < 0.1) return;
		this.lanternClock = 0;
		const [ex, ey, ez] = this.pose.position;
		const near: { at: Vec3Tuple; d: number }[] = [];
		for (const at of this.lanterns) {
			const d = (at[0] - ex) ** 2 + (at[1] - ey) ** 2 + (at[2] - ez) ** 2;
			if (d < LANTERN.far ** 2 && this.sinceBuilt(at) > 0) near.push({ at, d });
		}
		near.sort((a, b) => a.d - b.d);
		const lamps: Spot[] = near
			.slice(0, LAMP_COUNT)
			.map(({ at }) => ({ at, radius: LANTERN.reach, colour: LANTERN.colour }));
		for (const t of this.towns) t.skin.setLamps(lamps, lamps.length ? LANTERN.dim : 0);
	};

	/** The city itself: what rises as it is staged (not the districts, nor the far country). */
	private cityProper = () => {
		const others = new Set([
			this.wild,
			this.colossi,
			...this.districts.flatMap((d) => [...d.skins(), ...(d.steady?.() ?? [])])
		]);
		return this.made().filter((skin) => !others.has(skin));
	};

	private wasStaged = false;

	/** While staged, the city is as far on as its watcher says; after, as the arrival has it. */
	private raise = () => {
		const stage = this.staging();
		if (!stage && !this.wasStaged) return;
		this.wasStaged = !!stage;
		const now = stage ?? this.building;
		const ours = new Set(this.ours());
		const bridge = this.towns.at(-1)!.skin;
		for (const skin of this.cityProper()) {
			// the bridge waits for the train to come up on it, then builds out from its near end
			if (stage && skin === bridge) {
				skin.setBuild(
					Math.max(0, stage.beside),
					WATERFRONT_BUILD.focus,
					WATERFRONT_BUILD.shape
				);
				continue;
			}
			// what is there for the game (walked on, mounted, entered) is not part of the view
			const elapsed = stage && ours.has(skin) ? 0 : (now?.elapsed ?? BUILT);
			skin.setBuild(elapsed, now?.focus ?? [0, 0, 0], stage?.shape);
		}
		for (const mouth of this.mouths)
			mouth.setActive(this.active && !stage && this.standing.is('necropolis'));
	};

	/**
	 * The game's own pieces: our green ground and ways, the doors' coloured frames, the pods and
	 * lots. Seen from far off they are not a city, so the ride in does without them (owner,
	 * 2026-12-10).
	 */
	private ours = (): LatticeSkin[] => [
		this.causeway,
		this.paths,
		this.ground,
		this.marks,
		this.portals,
		this.pods,
		this.lots,
		this.lattice,
		...this.roads.map((r) => r.skin),
		...this.streets.map((s) => s.pulses)
	];

	chaos = (amount: number, focus: Vec3Tuple, push = 0) => {
		this.undone = amount;
		for (const skin of this.made()) skin.setChaos(amount, focus, push);
		this.ocean.setChaos(amount, focus, push);
		this.citadel.setChaos(amount, focus, push);
	};

	/** Every skin that is built and undone: those that turn, and those that never do. */
	private made = () => [...this.skins(), ...this.districts.flatMap((d) => d.steady?.() ?? [])];

	/** Nothing of the Watcher's comes in under a roof. */
	get safe() {
		return this.sheltered;
	}

	dry = (on: boolean) => {
		if (on === this.dried) return;
		this.dried = on;
		this.rain.setActive(this.active && !on);
	};

	/** A quick-time event opens on the causeway: draw what is coming, once. */
	threatened = (attack: string) => {
		const kind = TOLD_BY_ATTACK[attack];
		this.told = kind && { kind, seconds: 0 };
	};

	/** What the causeway run is being hit with, this frame: cells and lamps, none once it is over. */
	private drawTold = (dt: number) => {
		const lamps: (BeamShape | undefined)[] = [undefined, undefined, undefined];
		let cells: Cell[] = [];
		const told = this.told;
		if (told) {
			told.seconds += dt;
			const phase = toldPhase(told.kind, told.seconds);
			if (phase === undefined) this.told = undefined;
			else {
				// reduced motion: one still frame, held while it lasts
				const shown = this.props.settings.reducedMotion ? 0.5 : phase;
				const along: Along = { eye: this.seen, ahead: aheadOf(this.seen, HARBOUR_AT) };
				if (told.kind === 'wave') cells = waveCells(shown, along);
				else if (told.kind === 'drones') {
					cells = droneCells(shown, along);
					droneShafts(shown, along).forEach((s, i) => (lamps[i] = s));
				} else lamps[0] = eyeShaft(shown, along, this.towerAt());
			}
		}
		if (cells.length || this.shownCells) this.toldSkin.setCells(cells);
		this.shownCells = cells.length;
		this.toldBeams.forEach((beam, i) => beam.set(lamps[i], dt));
	};
	private shownCells = 0;
	private towerAt = (): Vec3Tuple => {
		const { x, y, z } = towerEye();
		return [x, y, z];
	};

	seenFrom = (eye: Vec3Tuple, target?: Vec3Tuple) => {
		this.seen = eye;
		for (const d of this.districts) d.seenFrom?.(eye, target);
	};

	glimpsed = (what: string) => {
		for (const d of this.districts) d.glimpsed?.(what);
	};

	/** How far into being built round `building.focus`, or nothing once whole. */
	private building: { elapsed: number; focus: Vec3Tuple } | undefined;

	build = (elapsed: number | undefined, focus: Vec3Tuple) => {
		this.building = elapsed === undefined ? undefined : { elapsed, focus };
		for (const d of this.districts) d.build?.(elapsed, focus);
		// the far country is there from the first: it is what you see the world being built against
		const far: LatticeSkin[] = [this.wild, this.colossi];
		// what a district is made of rises round you; a staged city is raised as `raise` has it
		const staged = new Set(this.staging() ? this.cityProper() : []);
		for (const skin of this.made())
			if (!far.includes(skin) && !staged.has(skin)) skin.setBuild(elapsed ?? BUILT, focus);
	};

	fit = (aspect: number) => {
		this.narrow = aspect < 1;
		this.fov = lensFor(aspect);
	};

	aim = (aim: Aim | undefined) => {
		this.aimed = aim;
	};

	light = (spots: readonly Spot[]) => {
		this.ocean.setSpots(spots);
		this.citadel.setSpots(spots);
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
		this.lattice.setMenace(this.watched);
		this.wild.setMenace(this.watched);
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

	/** Whether only the city is to be seen (`quiet`). */
	private calmed = false;

	/**
	 * What the game walks and reads the city by (its ground and ways, the doors, the pods, lots,
	 * and the wrecks and buoy on the water) is the necropolis's: the metropolis is only a view.
	 */
	private showOurs = () => {
		const mine = this.active && this.standing.is('necropolis');
		// the rock every ward stands on, and the tower, are the necropolis's floor and landmark
		this.citadel.setActive(mine);
		const harbour = mine && wardsNear(this.here).has('harbour');
		this.cover.setActive(harbour);
		this.ground.setActive(harbour);
		for (const skin of [
			this.portals,
			this.pods,
			this.causeway,
			this.paths,
			this.marks,
			this.lots
		])
			skin.setActive(mine);
		for (const mouth of this.mouths) mouth.setActive(mine && !this.staging());
		this.roads.forEach((r) => r.skin.setActive(mine));
		this.streets.forEach(({ pulses }) => pulses.setActive(mine && !this.far.has(pulses)));
	};

	/** The tendrils and the country round: nothing of them while the city is all there is. */
	private showOmens = () => {
		const shown = this.active && !this.calmed && this.standing.is('necropolis');
		for (const skin of [this.lattice, this.wild, this.colossi]) skin.setActive(shown);
	};

	/** The log's barges: the city's own signs, none of them while only the city is shown. */
	private showSigns = () => this.barges.skin.setActive(this.active && !this.calmed);

	quiet = (quiet: boolean) => {
		this.calmed = quiet;
		this.showOmens();
		this.showSigns();
	};

	setActive = (active: boolean) => {
		// the eye was away while you were: it opens again as you come home
		if (active && !this.active) this.eye = { lid: 0, stare: 0 };
		this.active = active;
		this.spray.setActive(active);
		this.rain.setActive(active && !this.dried);
		this.showOmens();
		this.cars.skin.setActive(active);
		this.showSigns();
		this.ocean.setActive(active);
		this.showCalm();
		if (!active) {
			for (const light of [...this.searchlights, ...this.toldBeams]) light.set(undefined, 0);
			this.told = undefined;
		}
		this.toldSkin.setActive(active);
		// every ward's buildings, however far: they are the city's skyline
		for (const t of this.towns) t.skin.setActive(active);
		for (const d of this.districts) d.setActive(active && wardsNear(this.here).has(d.ward));
		this.near = '';
		this.showOurs();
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
				const [r, g, bl] = OURS;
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
		let heard: Rose | undefined;
		for (const { id, way, before } of this.wayList) {
			const state = rising[id];
			// the visitor is only on a way if they are near one of its tiles
			const along = distanceAlong(way.tiles, this.body.at);
			const near = way.tiles.some(
				(t) =>
					Math.hypot(t.cell.at[0] - this.body.at[0], t.cell.at[2] - this.body.at[2]) < 70
			);
			before.set(way.rise);
			stepRise(way.rise, way.tiles, { ...state, player: near ? along : -1e9 }, dt);
			const rose = riseEvents(id, way.tiles, before, way.rise, this.body.at);
			if (rose && (!heard || rose.distance < heard.distance)) heard = rose;
			cells.push(...risenCells(way.tiles, way.rise));
		}
		if (this.throttle.allow(dt, !!heard) && heard) {
			this.roses.push(heard);
			const still = this.props.settings.reducedMotion;
			this.spray.splash(heard.at, heard.rise, still);
		}
		this.causeway.setCells(cells);
	};

	/** Mark out the stretch being watched, in the colour of what the eye is doing. */
	private markStretch = (dt: number) => {
		if (exposure.line !== this.marked) {
			this.marked = exposure.line;
			this.marks.setCells(watchedCells(this.marked));
		}
		this.marks.setAccent(WATCH_GLOW[exposure.sight]);
		this.marks.update(dt);
	};

	/** Run the city's systems, in the order they were registered. */
	update = (dt: number) => {
		if (this.active) this.list.update(dt);
	};

	/** The city's systems of a frame; each is one thing the city does in time. */
	private readonly list = new SystemList();

	/** The names of the city's systems, in the order they run. */
	systems = () => this.list.names();

	/** The ways, each with the buffer its rise is copied to before it moves (made once). */
	private readonly wayList = Object.entries(this.ways).map(([id, way]) => ({
		id,
		way,
		before: new Float32Array(way.rise.length)
	}));

	/** What the doors' mouths are lit with, rewritten every frame. */
	private readonly doorTints: [number, number, number, number][] = DOORS.map(() => [0, 0, 0, 0]);

	/** The skins that turn with the city, listed once they are all built. */
	private turnSkins: readonly LatticeSkin[] | undefined;

	/** For each street, the machines of the caches at its ends: a hot key there thickens its pulses. */
	private cachesOf: string[][] = [];

	/**
	 * Register everything the city does each frame, in the order it must: the world's own state
	 * first, then the visitor and what follows them, then each skin and effect, then what is told
	 * of the machines. A skin or effect adds itself here; nothing else lists them.
	 */
	private registerSystems = () => {
		const { add } = this.list;
		let order = 0;
		const system = (name: string, run: (dt: number) => void) => add(name, run, order++);
		const storm = () => this.storm;
		this.cachesOf = this.streets.map(({ street }) =>
			BUILDINGS.filter(
				(b) => b.service === 'cache' && (b.ward === street.from || b.ward === street.to)
			).map((b) => b.machine)
		);

		system('engine', (dt) => this.engine.step(dt));
		system('visitor', this.follow);
		system('ways', this.stepWay);
		system('reach', this.easeReach);
		system('doorLight', () => {
			const light = this.doorLight();
			this.ocean.setLight(light);
			this.citadel.setLight(light);
		});
		system('hang', () => {
			const near = wardsNear(this.here);
			for (const d of this.districts)
				if (near.has(d.ward)) d.hang?.(this.turn, this.building);
		});
		system('ocean', (dt) => this.ocean.update(dt, storm()));
		system('citadel', (dt) => this.citadel.update(dt, storm()));
		system('spray', (dt) => this.spray.update(dt, storm()));
		system('rain', (dt) => this.rain.update(dt, storm()));
		system('lattice', (dt) => this.lattice.update(dt));
		system('wild', (dt) => this.wild.update(dt));
		system('colossi', (dt) => this.colossi.update(dt));
		system('portals', (dt) => this.portals.update(dt));
		system('mouths', this.lightMouths);
		system('pods', (dt) => this.pods.update(dt));
		system('lanterns', this.lightLanterns);
		system('causeway', (dt) => this.causeway.update(dt));
		system('paths', (dt) => this.paths.update(dt));
		system('watched', this.markStretch);
		system('lots', (dt) => this.lots.update(dt));
		system('lotMoves', this.showLots);
		system('cover', (dt) => this.cover.update(dt));
		system('life', this.enliven);
		system('told', this.drawTold);
		system('towns', (dt) => this.towns.forEach((t) => t.skin.update(dt)));
		system('ground', (dt) => this.ground.update(dt));
		system('districts', (dt) => this.districts.forEach((d) => d.update(dt)));
		system('shelter', this.shelter);
		system('turn', this.turnTheSkins);
		system('fog', () => this.tintFog());
		system('roads', (dt) => this.roads.forEach(({ skin }) => skin.update(dt)));
		system('portalTints', this.tintPortals);
		system('cull', () => this.cull());
		system('pulses', (dt) =>
			this.streets.forEach(({ pulses }) => !this.far.has(pulses) && pulses.update(dt))
		);
		system('clock', (dt) => (this.clock += dt));
		system('podStates', this.showPods);
		system('pulsePower', this.powerPulses);
		system('roadPower', this.powerRoads);
	};

	/** The visitor goes where it was told, and the camera follows. */
	private follow = (dt: number) => {
		this.camTime += dt;
		this.body.step(dt);
		this.nearWard = nearestWard(this.body.at);
		// the eyes go with the feet; the way's target (what they look at) eases
		const wanted = this.wanted();
		const k = moved(this.pose.position, wanted.position)
			? 1
			: 1 - Math.exp(-dt / (this.body.state === 'idle' ? SETTLE : FOLLOW));
		this.pose = {
			position: wanted.position,
			target: lerp3(this.pose.target, wanted.target, k)
		};
	};

	/** The section being reached for lights up. */
	private easeReach = (dt: number) => {
		const a = 1 - Math.exp(-dt / REACH_LAG);
		for (const section of SECTIONS) {
			const target = this.aimed?.to === section ? this.aimed.strength : 0;
			const before = this.reach.get(section) ?? 0;
			this.reach.set(
				section,
				Math.abs(target - before) < 0.002 ? target : before + (target - before) * a
			);
		}
	};

	/** Dark while a door's machine is down; brighter as it is reached for. */
	private lightMouths = (dt: number) => {
		DOORS.forEach((section, i) => {
			const up = this.engine.isUp(SECTION_BUILDINGS[section].machine);
			const power = up ? 0.75 + (this.reach.get(section) ?? 0) * 0.5 : 0;
			this.mouths[i].update(dt, power * this.solid(MOUTH_AT[i]));
		});
	};

	/** Under a district's roof there is no rain, and the sea has a hole where it says. */
	private shelter = () => {
		let roof: Roof | undefined;
		let hole: ReturnType<NonNullable<District['hole']>>;
		let sheltered = false;
		for (const d of this.districts) {
			sheltered ||= !!d.indoors?.();
			roof ||= d.roof?.();
			hole ||= d.hole?.();
		}
		this.sheltered = sheltered;
		this.rain.setRoof(roof);
		this.ocean.setHole(hole);
	};

	private turnTheSkins = (dt: number) => {
		this.turn.step(dt);
		this.turnSkins ??= this.skins();
		for (const skin of this.turnSkins) skin.setTurn(this.turn);
		this.ocean.setTurn(this.turn);
	};

	private tintPortals = () => {
		const [r, g, b] = OURS;
		DOORS.forEach((section, i) => {
			const up = this.engine.isUp(SECTION_BUILDINGS[section].machine);
			const tint = this.doorTints[i];
			[tint[0], tint[1], tint[2], tint[3]] = [
				r,
				g,
				b,
				up ? (this.reach.get(section) ?? 0) : -0.8
			];
		});
		this.portals.setTints(this.doorTints);
	};

	/** Each street's pulses, by how much runs along it and how well it fares. */
	private powerPulses = () => {
		const { city } = this.engine;
		let lag = 0;
		for (const id of city.of('graph')) lag = Math.max(lag, city.lag(id));
		this.streets.forEach(({ street, pulses }, i) => {
			const [a, b] = [street.from, street.to];
			const rate = city.telemetry.rate(a, b, city.now);
			const cut = street.kind === 'bridge' && this.engine.bridgeCut;
			const canal = street.kind === 'canal' || street.kind === 'outbox';
			const signalled =
				!!this.signalled &&
				((a === this.signalled.from && b === this.signalled.to) ||
					(a === this.signalled.to && b === this.signalled.from));
			const failures = city.telemetry.failures(a, b, city.now);
			// a hot key at a cache thickens the pulses of the ways that reach its ward
			let hot = 0;
			if (!this.calmed)
				for (const machine of this.cachesOf[i])
					hot = Math.max(hot, this.engine.vitals.hotKey(machine));
			pulses.setPower(
				pulsePower({
					alive: !cut && this.streetAlive(street),
					heat: pulseHeat({ rate, failures, lag: canal ? lag : 0, hot }),
					signalled,
					time: this.clock
				})
			);
		});
	};

	private powerRoads = () => {
		const { city } = this.engine;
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
		this.showOurs();
		for (const d of this.districts) d.setActive(this.active && near.has(d.ward));
		const wanted = (skin: LatticeSkin, ...wards: WardId[]) => {
			const drawn = wards.some((w) => near.has(w));
			if (drawn === !this.far.has(skin)) return;
			if (drawn) this.far.delete(skin);
			else this.far.add(skin);
			skin.setActive(drawn && this.active && this.standing.is('necropolis'));
		};
		for (const { street, pulses } of this.streets) wanted(pulses, street.from, street.to);
	};

	/** What each pod shows: how its machine is doing, its heartbeat, its job, and how busy it is. */
	private showPods = (dt: number) => {
		const ease = 1 - Math.exp(-dt / POD_EASE);
		const { city } = this.engine;
		const nodes = city.controlView()?.orchestrator.nodes;
		const { vitals: signs } = this.engine;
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
				load: city.telemetry.load(machine, city.now),
				hot: this.calmed ? 0 : signs.hotKey(machine),
				crowned: this.calmed ? 0 : signs.crowned(machine)
			});
			this.tell(i, wanted, ease);
		});
		const { term, epoch, led } = signs.control();
		this.tell(
			SIGN_SLOT,
			this.calmed
				? ringWanted({ term: 0, epoch: 0, led: false, flash: 0 })
				: ringWanted({ term, epoch, led, flash: signs.newTerm() }),
			ease
		);
		this.pods.setStates(this.podStates);
	};

	/** Set a slot's numbers. A heartbeat, a job's progress and a crown's flash are shown as they are; the rest ease. */
	private tell = (slot: number, wanted: number[], ease: number) =>
		wanted.forEach((target, k) => {
			const at = slot * POD_STRIDE + k;
			this.podStates[at] =
				k === 5 || k === 6 || k === 9
					? target
					: this.podStates[at] + (target - this.podStates[at]) * ease;
		});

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

	rose = () => this.roses.splice(0);
}

/** A street that is one of the shut ways: it rises out of the water instead of being drawn. */
export const isCauseway = (street: Street) =>
	!!wayBetween(`plaza:${street.from}`, `plaza:${street.to}`);
