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
import { allCover } from '$lib/features/opening/world';
import { live, type Live } from '$lib/features/system';
import type { Aim } from '$lib/features/terminal';
import { BUILDINGS as SECTION_BUILDINGS, type WardId, type Zone } from '$lib/features/topology';
import { eyeMood, huntLevel, type WatcherSnapshot } from '$lib/features/watcher';
import { CitadelManager, generateCitadelVoxels } from './citadel';
import { CloudManager } from './clouds';
import type { DoorLight } from './door-light';
import { OceanManager } from './ocean';
import {
	along,
	BUILDINGS,
	buildingOf,
	lengthOf,
	MEGALITH,
	neighbours,
	PLACES,
	STREETS,
	stopOf,
	type Building,
	type Street
} from './plan';
import { LatticeSkin } from '$lib/engine/voxels/lattice-skin';
import { DOORS, doorMouth, portalCells } from './portals';
import { colossiCells, COLOSSI, latticeCells, nearCells, towerEye, wildCells } from './spires';
import { SprayManager } from './spray';
import { createStormState } from './storm';
import { walker, type Walker } from './walker';

export const CITY_THEME: RealmTheme = {
	accent: [0.2, 0.8, 1],
	// a dense crimson smog that takes the far sea and the far country alike
	fogColor: [0.034, 0.01, 0.017],
	fogDensity: 0.0036,
	clearColor: [0.008, 0.012, 0.02]
};

/** The colour of each failure domain, so a zone can be followed through every ward. */
export const ZONE_COLOUR: Record<Zone, Rgb> = {
	a: [0.1, 0.62, 1],
	b: [1, 0.62, 0.12],
	c: [0.3, 1, 0.4],
	w: [0.78, 0.5, 1]
};

const IRON: Rgb = [0.022, 0.024, 0.034];
const DECK: Rgb = [0.05, 0.05, 0.065];
const CANAL: Rgb = [0.1, 0.55, 1];
const BRIDGE: Rgb = [0.78, 0.5, 1];
const ROAD: Rgb = [1, 0.7, 0.3];

/** How fast the camera closes on the next stop (seconds). */
const FLIGHT = 1.4;
const LOOK = { fov: 1.0, portraitFov: 1.4 };
/** How near on screen a click must be to a bay (as a share of the screen's height). */
const PICK_RADIUS = 0.2;
const LID_LAG = 0.5;
const REACH_LAG = 0.18;

/** The sea: its voxels are this far apart, over this many cells each way from the centre. */
export const SEA = { spacing: 3, size: 290 } as const;

/** Height of each kind of crossing above the water. */
const SKYWAY: Record<Street['kind'], number> = {
	street: 96,
	canal: 70,
	outbox: 70,
	bridge: 104,
	walk: 10
};

type Put = (x: number, y: number, z: number, extra?: Partial<Voxel>) => void;
const voxelsOf = (build: (put: Put) => void) => {
	const out: Voxel[] = [];
	build((x, y, z, extra) => out.push({ p: [x, y, z], c: IRON, rigid: true, ...extra }));
	return out;
};

const insideAMegalith = (x: number, z: number, margin = 0) =>
	PLACES.some(
		(w) =>
			Math.abs(x - w.centre[0]) < MEGALITH.half + margin &&
			Math.abs(z - w.centre[2]) < MEGALITH.half + margin
	);

/** One machine's bay: a lit panel set into the face of its megalith. */
export const buildingVoxels = (b: Building): Voxel[] => {
	const [x, y, z] = b.at;
	const glow = ZONE_COLOUR[b.zone];
	return voxelsOf((put) => {
		// a dark frame standing proud of the stone, and the lit windows set in it
		put(x, y, z, { s: [0.9, b.size, b.size], c: [0.01, 0.012, 0.018] });
		put(x - 0.2, y + b.size / 2, z, { s: [1.2, 0.6, b.size + 1.2] });
		put(x - 0.2, y - b.size / 2, z, { s: [1.2, 0.6, b.size + 1.2] });
		for (const side of [-1, 1])
			put(x - 0.2, y, z + (side * (b.size + 0.6)) / 2, { s: [1.2, b.size, 0.6] });
		for (let row = 0; row < 4; row++)
			for (let col = 0; col < 4; col++) {
				put(x - 0.7, y - 4.5 + row * 3, z - 4.5 + col * 3, { s: [0.4, 2, 2], c: glow, e: 1.6 });
			}
	});
};

/** The skyway between two wards: a deck on piles, rails, and light along its edge. */
export const skywayVoxels = (street: Street): Voxel[] => {
	const height = SKYWAY[street.kind];
	const total = lengthOf(street.path);
	const pipe = street.kind === 'canal' || street.kind === 'outbox';
	return voxelsOf((put) => {
		let n = 0;
		for (let d = 0; d <= total; d += 3) {
			const [x, , z] = along(street.path, d);
			if (insideAMegalith(x, z, 3)) continue;
			const next = along(street.path, Math.min(total, d + 3));
			const angle = Math.atan2(next[2] - z, next[0] - x);
			const [nx, nz] = [-Math.sin(angle), Math.cos(angle)];
			if (pipe) {
				put(x, height, z, { s: 5, c: [0.012, 0.05, 0.1] });
				put(x, height + 2.8, z, { s: 0.7, c: CANAL, e: 0.9 });
			} else {
				put(x, height, z, { s: [3.2, 1.6, 3.2], c: DECK });
				for (const side of [-1, 1]) {
					put(x + nx * side * 4.2, height + 1.6, z + nz * side * 4.2, { s: 0.8 });
					if (n % 3 === 0)
						put(x + nx * side * 4.2, height + 3.1, z + nz * side * 4.2, {
							s: 0.7,
							c: street.kind === 'bridge' ? BRIDGE : ROAD,
							e: 1.4
						});
				}
			}
			// a pile down to the water every so often
			if (n % 16 === 8) for (let y = -5; y < height; y += 2) put(x, y, z, { s: pipe ? 2.2 : 3.4 });
			n++;
		}
	});
};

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

type Lamp = { field: VoxelField; building: Building };

export class CityRealm implements Realm {
	readonly id = HUB_ID;
	readonly theme = CITY_THEME;
	readonly ceiling = 260;
	/** The tower's eye is the Watcher's, drawn in front of the tower. */
	readonly hostEye: HostEye = (() => {
		const eye = towerEye();
		return {
			placement: {
				centre: [eye.x, eye.y, eye.z],
				size: eye.radius,
				right: [0, 0, -1],
				up: [0, 1, 0],
				normal: [-1, 0, 0]
			},
			screen: [0, 0.3],
			drawn: true
		};
	})();
	fov: number | undefined = LOOK.fov;

	private readonly disposable = new DisposableManager();
	private readonly citadel: CitadelManager;
	private readonly ocean: OceanManager;
	private readonly spray: SprayManager;
	private readonly clouds: CloudManager;
	private readonly lattice: LatticeSkin;
	private readonly wild: LatticeSkin;
	private readonly colossi: LatticeSkin;
	/** The five doors. */
	private readonly portals: LatticeSkin;
	private readonly cover: VoxelField;
	private readonly skyways: VoxelField;
	private readonly lamps: Lamp[] = [];
	private readonly beacons = new Map<string, VoxelField>();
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
	}) => new CityRealm(props, await generateCitadelVoxels());

	private constructor(
		{
			scene,
			shaders,
			random = Math.random,
			engine = live,
			legs = walker
		}: {
			scene: SceneContext;
			shaders: ShaderManager;
			random?: Random;
			engine?: Live;
			legs?: Walker;
		},
		stone: { matrices: Float32Array; count: number }
	) {
		this.engine = engine;
		this.legs = legs;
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
		this.clouds = new CloudManager({ scene, shaders });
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
			cells: colossiCells(),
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
		this.cover = field('cover', allCover(random), 0.4, 0.04);
		this.skyways = field(
			'skyways',
			STREETS.flatMap((s) => skywayVoxels(s)),
			0.35
		);
		// a section's building is a door, drawn by `portals`, not a bay
		const doorMachines = Object.values(SECTION_BUILDINGS).map((b) => b.machine);
		for (const building of BUILDINGS.filter((b) => !doorMachines.includes(b.machine)))
			this.lamps.push({ field: field(building.machine, buildingVoxels(building), 0.3), building });
		for (const building of BUILDINGS.filter((b) =>
			['ledger', 'log', 'control'].includes(b.service)
		)) {
			const [x, y, z] = building.at;
			this.beacons.set(
				building.machine,
				field(
					`beacon-${building.machine}`,
					[
						{
							p: [x - 1.4, y + building.size / 2 + 3, z],
							s: 2.6,
							c: [1, 1, 0.8],
							e: 3.5,
							rigid: true,
							m: Motion.Blink,
							p1: 1.4
						}
					],
					0.3
				)
			);
		}
		for (const street of STREETS) {
			if (!street.carries.length && street.kind === 'walk') continue;
			this.streets.push({
				street,
				field: field(`pulse-${street.from}-${street.to}`, pulseVoxels(street), 0.35)
			});
		}

		this.fields = [
			this.cover,
			this.skyways,
			...this.lamps.map((l) => l.field),
			...this.beacons.values(),
			...this.streets.map((s) => s.field)
		];
		for (const part of [
			this.citadel,
			this.ocean,
			this.spray,
			this.clouds,
			this.lattice,
			this.wild,
			this.colossi,
			this.portals,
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
		return this.looking ?? this.legs.at;
	}

	/** Make the street a search's signal runs along throb brightly, or (with nothing) stop. */
	signal = (way: { from: WardId; to: WardId } | undefined) => {
		this.signalled = way;
	};

	/** Look at a ward from where you stand (the west region is only ever looked at). */
	view = (target: WardId | undefined) => {
		this.looking = target;
	};

	private wanted = (): Pose => {
		const stop = stopOf(this.here);
		return this.narrow ? stop.narrow : stop.wide;
	};

	rig = (t: number): Pose => ({
		position: [
			this.pose.position[0] + Math.sin(t * 0.13) * 2.4,
			this.pose.position[1] + Math.sin(t * 0.17) * 0.8,
			this.pose.position[2] + Math.sin(t * 0.09) * 2.4
		],
		target: this.pose.target
	});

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

	chaos = (amount: number, focus: Vec3Tuple) => {
		for (const skin of [this.lattice, this.wild, this.colossi, this.portals])
			skin.setChaos(amount, focus);
		this.fields.forEach((f) => f.setChaos(amount, focus));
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
		this.clouds.setActive(active);
		this.lattice.setActive(active);
		this.wild.setActive(active);
		this.colossi.setActive(active);
		this.portals.setActive(active);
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

	update = (dt: number) => {
		if (!this.active) return;
		this.engine.step(dt);
		// the camera flies to its stop
		const k = 1 - Math.exp(-dt / FLIGHT);
		const wanted = this.wanted();
		this.pose = {
			position: lerp3(this.pose.position, wanted.position, k),
			target: lerp3(this.pose.target, wanted.target, k)
		};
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
		this.clouds.update(dt, this.storm);
		this.lattice.update(dt);
		this.wild.update(dt);
		this.colossi.update(dt);
		this.portals.update(dt);
		this.portals.setTints(
			DOORS.map((section) => {
				const [r, g, b] = getLocation(section)?.accent ?? [1, 1, 1];
				const up = this.engine.isUp(SECTION_BUILDINGS[section].machine);
				return [r, g, b, up ? (this.reach.get(section) ?? 0) : -0.8];
			})
		);
		this.cull();
		this.fields.forEach((f) => !this.far.has(f) && f.update(dt));
		for (const { field, building } of this.lamps) {
			const up = this.engine.isUp(building.machine);
			const lit = this.lit(building.ward);
			const section = Object.entries(SECTION_BUILDINGS).find(
				([, b]) => b.machine === building.machine
			)?.[0];
			const reached = section ? (this.reach.get(section) ?? 0) : 0;
			field.setPower(up && lit ? 1 : 0.04);
			field.setHeat(Math.max(reached, up && this.engine.isSlow(building.machine) ? 0.8 : 0));
		}
		for (const [machine, field] of this.beacons)
			field.setPower(this.engine.isLeader(machine) ? 1 : 0);
		const load = Math.min(1, this.engine.load / 40);
		for (const { street, field } of this.streets) {
			const cut = street.kind === 'bridge' && this.engine.bridgeCut;
			field.setPower(cut || !this.streetAlive(street) ? 0.03 : 1);
			const signalled =
				this.signalled &&
				((street.from === this.signalled.from && street.to === this.signalled.to) ||
					(street.from === this.signalled.to && street.to === this.signalled.from));
			if (signalled) {
				field.setPower(1);
				field.setHeat(1);
				continue;
			}
			field.setHeat(street.kind === 'canal' || street.kind === 'outbox' ? 0.35 : load * 0.6);
		}
	};

	/** Draw only what is near the camera's ward: its lamps, beacons and pulses. */
	private cull = () => {
		const near = wardsNear(this.here);
		const key = [...near].sort().join();
		if (key === this.near) return;
		this.near = key;
		const wanted = (field: VoxelField, ...wards: WardId[]) => {
			const drawn = wards.some((w) => near.has(w));
			if (drawn === !this.far.has(field)) return;
			if (drawn) this.far.delete(field);
			else this.far.add(field);
			field.setActive(drawn);
		};
		for (const { field, building } of this.lamps) wanted(field, building.ward);
		for (const [machine, field] of this.beacons) wanted(field, buildingOf(machine).ward);
		for (const { street, field } of this.streets) wanted(field, street.from, street.to);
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
