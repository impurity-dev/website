import type { SceneContext } from '@babylonjs/lite';
import {
	DESTINATIONS,
	HUB_ID,
	locationPath,
	type Location,
	type Rgb
} from '$lib/content/locations';
import type { WatcherSnapshot } from '$lib/features/watcher/watcher';
import type { Pose } from '$lib/engine/cameras/director';
import { CITADEL, CitadelManager, districtSdf } from './citadel';
import { along, clusterLinks } from './links';
import { TrafficManager } from './traffic';
import { CityManager } from './city';
import { CloudManager } from './clouds';
import type { Patrol } from '$lib/features/watcher/flight';
import type { Spot } from '$lib/engine/effects/spotlights';
import type { DoorLight } from './door-light';
import { LightningManager } from './lightning';
import { OceanManager } from './ocean';
import { RainManager } from './rain';
import { SprayManager } from './spray';
import type { Aim } from '$lib/features/terminal/aim';
import { screenToWorld, type ScreenPoint, type View } from '$lib/engine/scene/framing';
import { huntLevel } from '$lib/features/watcher/flight';
import type { Outages } from '$lib/features/watcher/outages';
import { services as cluster } from '$lib/features/watcher/services';
import { allCover } from '$lib/features/opening/approach';
import { DisposableManager } from '$lib/engine/shared/disposable';
import type { Vec3Tuple } from '$lib/engine/shared/math';
import type { ShaderManager } from '$lib/engine/shaders/manager';
import { VoxelManager } from '$lib/engine/voxels/manager';
import type { HostEye } from '$lib/features/watcher/eye';
import { eyeMood } from '$lib/features/watcher/eye-mood';
import { facingBasis } from '$lib/engine/voxels/font';
import { archApex, archOutline, insideArch, PortalVortex, type ArchShape } from './portal';
import { defaultExit, type Marker, type Realm, type RealmTheme } from '$lib/engine/scene/realm';
import {
	add3,
	fitPixel,
	Motion,
	scale3,
	sub3,
	textBlock,
	type Random
} from '$lib/engine/voxels/shapes';
import { VoxelField, type Voxel } from '$lib/engine/voxels/voxel-field';

export const HUB_THEME: RealmTheme = {
	accent: [1, 0.05, 0.08],
	fogColor: [0.035, 0.012, 0.02],
	fogDensity: 0.0085,
	clearColor: [0.02, 0.01, 0.014]
};

/** Establishing shot: low over the water, looking up at what dwarfs everything. */
export const HUB_VIEW: Pose = { position: [-179, 24, -4], target: [-8, 53, 0] };

/** A slow, uneasy drift around the establishing shot. */
export const hubRig = (t: number): Pose => ({
	position: add3(HUB_VIEW.position, [
		Math.sin(t * 0.07) * 4,
		Math.sin(t * 0.11) * 1.2,
		Math.sin(t * 0.05) * 4
	]),
	target: add3(HUB_VIEW.target, [0, Math.sin(t * 0.09) * 1.5, 0])
});

const OCEAN_SIZE = 128;
/** The same grid the structures are built on, so water and stone are one stuff. */
const OCEAN_SPACING = 1;
/** How far inside the wall's surface each vortex sits. */
const VORTEX_INSET = 0.6;

export type PortalPlacement = {
	location: Location;
	/** World point at the middle of the sill. */
	sill: Vec3Tuple;
	/** Faces the establishing shot. */
	normal: Vec3Tuple;
	/** World point at the vortex's eye. */
	eye: Vec3Tuple;
	arch: ArchShape;
};

/** Each destination is a district's gate. */
export const portalPlacements = (
	destinations: readonly Location[] = DESTINATIONS
): PortalPlacement[] =>
	destinations.map((location, i) => {
		const { face, z, arch } = CITADEL.gates[i];
		const sill: Vec3Tuple = [face + VORTEX_INSET, CITADEL.sill, z];
		return { location, sill, normal: [-1, 0, 0], eye: add3(sill, [0, arch.eye, 0]), arch };
	});

const DARK_STONE: Rgb = [0.03, 0.022, 0.028];
/** Widest a destination's name may be, before it is scaled for distance. */
const LABEL_WIDTH = 13;
/** How far off a name reads at its natural size. */
const LABEL_DISTANCE = 120;

/** Names farther from the establishing shot are made larger, so each stays readable. */
export const labelScale = ({ sill }: Pick<PortalPlacement, 'sill'>) => {
	const away = Math.hypot(sill[0] - HUB_VIEW.position[0], sill[2] - HUB_VIEW.position[2]);
	return Math.min(1.5, Math.max(1, away / LABEL_DISTANCE));
};
/** Windows lit in each district, in its destination's colour. */
const WINDOWS = 70;

/**
 * What marks one district out: the frame of its gate, its name, and windows in its own
 * colour scattered over whatever it built, which flare when it is reached for.
 */
export const gateVoxels = (placement: PortalPlacement, index: number, random: Random): Voxel[] => {
	const { location, sill, normal, arch } = placement;
	const { right } = facingBasis(normal);
	/** `u` across the wall, `v` up from the sill, `out` in front of the wall's surface. */
	const toWorld = (u: number, v: number, out = 0): Vec3Tuple =>
		add3(sill, add3(scale3(right, u), add3([0, v, 0], scale3(normal, VORTEX_INSET + out))));

	const frame: Voxel[] = archOutline(arch, 0.6, -1.5).map(([u, v]) => ({
		p: toWorld(u, v, 0.3),
		s: 0.85,
		c: DARK_STONE,
		m: Motion.Pulse,
		p1: 0.1,
		p2: v * 0.45
	}));
	const edge: Voxel[] = archOutline(arch, 0.5, -0.85).map(([u, v]) => ({
		p: toWorld(u, v, 0.45),
		s: 0.3,
		c: location.accent,
		e: 0.55,
		m: Motion.Pulse,
		p1: 0.12,
		p2: v * 0.6
	}));

	// windows: step toward the district from the viewer's side until something is hit
	const { x: cx, z: cz } = CITADEL.districts[index];
	const windows: Voxel[] = [];
	for (let tries = 0; windows.length < WINDOWS && tries < WINDOWS * 12; tries++) {
		const z = Math.round(cz + (random() - 0.5) * 18);
		const y = Math.round(CITADEL.sill + 2 + random() ** 1.3 * 28);
		// not seen through the gate, nor behind the name
		const scale = labelScale(placement);
		const nameTop = CITADEL.sill + archApex(arch) + 6 * scale;
		const behindName =
			Math.abs(z - cz) <= (LABEL_WIDTH * scale) / 2 + 1 && y > nameTop - 8 * scale && y <= nameTop;
		if (behindName || (Math.abs(z - cz) <= arch.halfWidth + 1.5 && y <= nameTop)) continue;
		for (let x = Math.floor(cx - 10); x <= cx + 8; x++) {
			if (districtSdf(index, x, y, z) >= 0.5) continue;
			// the gatehouse front already carries the gate and the name
			if (x > cx - 5) {
				windows.push({
					p: [x - 0.62, y, z],
					s: [0.2, 0.8, 0.45],
					c: location.accent,
					e: 0.35 + random() * 0.55,
					m: Motion.Pulse,
					p1: 0.08,
					p2: y * 0.5 + z
				});
			}
			break;
		}
	}

	// its skyline picked out in its colour, so each shape reads against the dark
	const crown: Voxel[] = [];
	for (let z = Math.round(cz) - 10; z <= cz + 10; z++) {
		let high: [number, number] | undefined;
		for (let x = Math.floor(cx - 9); x <= cx + 9; x++) {
			for (let y = 40; y > (high?.[1] ?? CITADEL.gatehouse.top); y--) {
				if (districtSdf(index, x, y, z) >= 0.5) continue;
				high = [x, y];
				break;
			}
		}
		if (!high) continue;
		crown.push({
			p: [high[0] - 0.55, high[1] + 0.7, z],
			s: 0.6,
			c: location.accent,
			e: 1.25,
			m: Motion.Pulse,
			p1: 0.14,
			p2: z * 0.5
		});
	}

	const title = location.title;
	const grow = labelScale(placement);
	const label = textBlock(
		[
			{
				text: title,
				pixel: fitPixel(title, LABEL_WIDTH * grow, 0.22 * grow),
				color: location.accent,
				e: 1.7
			},
			{
				text: locationPath(location.id),
				pixel: 0.16 * grow,
				color: [0.9, 0.85, 0.88],
				e: 1,
				gapAbove: 0.3 * grow
			}
		],
		{ centre: toWorld(0, archApex(arch) + 3.2 * grow, 2.4), normal }
	);
	return [...frame, ...edge, ...windows, ...crown, ...label];
};

const PORTRAIT_FOV = 1.3;
const CABLE: Rgb = [0.05, 0.035, 0.045];
/** How far a gate's light falls when its service is down, or while the eye is on you. */
const OUT_POWER = 0.1;
const SHUTTERED = 0.65;
/** Seconds for the hub to take fright, or get over it. */
const ALARM_LAG = 0.6;

/** The cables traffic runs along, strung from blocks like everything else that is solid. */
export const cableVoxels = (): Voxel[] =>
	clusterLinks()
		// the bypasses are only ever light: there is nothing to see until one is needed
		.filter((link) => link.kind !== 'bypass')
		.flatMap((link, i) => {
			const length = Math.hypot(...sub3(link.end, link.start));
			const steps = Math.ceil(length / 0.8);
			return Array.from({ length: steps + 1 }, (_, k): Voxel => {
				const p = along(link, k / steps);
				return {
					p: [p[0], p[1] - 0.6, p[2]],
					s: 0.5,
					c: CABLE,
					m: Motion.Pulse,
					p1: 0.1,
					p2: k * 0.35 + i
				};
			});
		});

/** The tower's own eye is the Watcher's. */
export const TOWER_EYE: HostEye = {
	placement: {
		centre: [CITADEL.eye.x - 1.5, CITADEL.eye.y, 0],
		size: CITADEL.eye.radius,
		right: [0, 0, -1],
		up: [0, 1, 0],
		normal: [-1, 0, 0]
	},
	screen: [0, 0.3]
};

/** How open and how fixed the tower's eye is: open and idly wandering by default. */
export const towerEyeMood = (snapshot: WatcherSnapshot | undefined) => {
	if (!snapshot || (snapshot.phase === 'dormant' && !snapshot.encounter && !snapshot.traced))
		return { lid: 1, stare: 0 };
	const { lid, stare } = eyeMood(snapshot);
	return { lid: Math.max(0.3, lid), stare };
};

/** Where the tower's iris sits (eye radii across and up) to look down at a gate. */
export const gazeToward = ({ eye }: Pick<PortalPlacement, 'eye'>): [number, number] => {
	// the face's own axes: across is +Z
	const [across, up] = [eye[2], eye[1] - CITADEL.eye.y];
	const length = Math.hypot(across, up) || 1;
	return [(across / length) * GAZE_REACH, (up / length) * GAZE_REACH];
};
const GAZE_REACH = 0.27;

/** How far beyond a door's edge still counts as clicking it. */
const PICK_MARGIN = 0.8;
/** Heights above an arch's point that its name covers, and how far it stands off the wall. */
const NAME_SPAN = { from: 1, to: 4.5 } as const;
const NAME_OUT = 2.4;

/** The gate, or its name, seen at a point on screen. */
export const pickGate = (
	view: View,
	at: ScreenPoint,
	placements: readonly PortalPlacement[]
): string | undefined => {
	const from = view.pose.position;
	const ray = sub3(screenToWorld(view, at, 1), from);
	// nearest first, so a front gate wins over one seen past it
	const nearest = [...placements].sort((a, b) => a.sill[0] - b.sill[0]);
	return nearest.find(({ sill, arch }) => {
		const scale = labelScale({ sill });
		/** Where the ray crosses the plane `out` in front of this door's wall: (across, up). */
		const cross = (out: number) => {
			const distance = (sill[0] - VORTEX_INSET - out - from[0]) / ray[0];
			return distance > 0
				? [from[2] + ray[2] * distance - sill[2], from[1] + ray[1] * distance - sill[1]]
				: undefined;
		};
		const door = cross(0);
		const name = cross(NAME_OUT);
		const above = name ? name[1] - archApex(arch) : -1;
		return (
			(!!door &&
				insideArch(door[0], Math.max(0, door[1] + PICK_MARGIN), {
					...arch,
					halfWidth: arch.halfWidth + PICK_MARGIN
				}) &&
				door[1] > -PICK_MARGIN) ||
			(!!name &&
				Math.abs(name[0]) <= (LABEL_WIDTH * scale) / 2 &&
				above >= NAME_SPAN.from * scale &&
				above <= NAME_SPAN.to * scale)
		);
	})?.location.id;
};

/** Seconds for a door's light, and the eye's attention, to close most of the gap. */
const REACH_LAG = 0.18;
/** How far a door stirs when reached for with certainty; travelling takes it the rest. */
const WAKE = 0.62;

/** Seconds for the eye's lids to close most of the gap to where they are going. */
const LID_LAG = 0.5;

/** The hub: the watchtower, its five districts, the black sea, the storm and the gates out. */
export class HubRealm implements Realm {
	readonly id = HUB_ID;
	readonly theme = HUB_THEME;
	/** Well under the cloud base: from above, the ceiling is a field of flat slabs. */
	readonly ceiling = 110;
	/** Over the water among the districts, where an intruder would be. */
	readonly patrol: Patrol = { centre: [-30, 0, 0], radius: 56, height: 28, floor: 1 };
	readonly hostEye = TOWER_EYE;
	fov: number | undefined;
	private eye = { lid: 1, stare: 0 };
	private active = false;
	readonly placements: PortalPlacement[];
	private readonly disposable = new DisposableManager();
	private readonly citadel: CitadelManager;
	private readonly traffic: TrafficManager;
	private readonly cables: VoxelField;
	/** Wreckage on the way in, to hide behind. */
	private readonly cover: VoxelField;
	private readonly city: CityManager;
	private readonly ocean: OceanManager;
	private readonly spray: SprayManager;
	private readonly clouds: CloudManager;
	private readonly rain: RainManager;
	private readonly lightning: LightningManager;
	/** Each gate's frame, windows and name, apart so the arrival can light them one by one. */
	private readonly frames: VoxelField[];
	private staged: { portals: number; flare: number | undefined } | undefined;
	private aimed: Aim | undefined;
	/** How lit each door's surroundings are, in placement order. */
	private heat: number[] = [];
	private attention: { at: [number, number]; focus: number } = { at: [0, 0], focus: 0 };
	/** How hard the Watcher is looking (wanted), and how far the hub has felt it. */
	private watched = 0;
	private alarm = 0;
	private readonly services: Outages;
	private readonly portals = new Map<string, PortalVortex>();

	constructor({
		scene,
		shaders,
		random = Math.random,
		services = cluster
	}: {
		scene: SceneContext;
		shaders: ShaderManager;
		random?: Random;
		services?: Outages;
	}) {
		this.services = services;
		this.citadel = new CitadelManager({ scene, shaders });
		this.city = new CityManager({ scene, shaders });
		this.ocean = new OceanManager({
			scene,
			shaders,
			voxelManager: new VoxelManager({ engine: scene.surface.engine }),
			size: OCEAN_SIZE,
			spacing: OCEAN_SPACING
		});
		this.spray = new SprayManager({ scene, shaders });
		this.clouds = new CloudManager({ scene, shaders });
		this.rain = new RainManager({ scene, shaders });
		this.lightning = new LightningManager({ scene, shaders });

		this.placements = portalPlacements();
		const look = { accent: HUB_THEME.accent, origin: [0, 4, 0] as Vec3Tuple, breath: 0.045 };
		this.traffic = new TrafficManager({
			scene,
			shaders,
			links: clusterLinks(),
			// spokes carry their district's colour; the ring carries the tower's
			colourOf: (link) =>
				link.kind === 'spoke' ? this.placements[link.ends[0]].location.accent : HUB_THEME.accent
		});
		this.cover = new VoxelField({
			scene,
			shaders,
			name: 'cover',
			voxels: allCover(random),
			look: { ...look, fogScale: 0.4 }
		});
		this.cables = new VoxelField({
			scene,
			shaders,
			name: 'cables',
			voxels: cableVoxels(),
			look: { ...look, fogScale: 0.4 }
		});
		this.frames = this.placements.map(
			(placement, index) =>
				new VoxelField({
					scene,
					shaders,
					name: `gate-${placement.location.id}`,
					voxels: gateVoxels(placement, index, random),
					look: { ...look, fogScale: 0.3 }
				})
		);
		for (const placement of this.placements) {
			this.portals.set(
				placement.location.id,
				new PortalVortex({
					scene,
					shaders,
					id: placement.location.id,
					sill: placement.sill,
					normal: placement.normal,
					accent: placement.location.accent,
					arch: placement.arch
				})
			);
		}

		for (const part of [
			this.citadel,
			this.traffic,
			this.cables,
			this.cover,
			this.city,
			this.ocean,
			this.spray,
			this.clouds,
			this.rain,
			this.lightning,
			...this.frames,
			...this.portals.values()
		]) {
			this.disposable.add(part);
		}
	}

	rig = hubRig;

	/** Reach for a destination (its door stirs and the eye turns to it), or let go. */
	aim = (aim: Aim | undefined) => {
		this.aimed = aim;
	};

	light = (spots: readonly Spot[]) => {
		this.ocean.setSpots(spots);
		this.citadel.setSpots(spots);
		this.cables.setSpots(spots);
		this.cover.setSpots(spots);
		this.city.setSpots(spots);
	};

	/** Gates are named in the world itself, but an upright screen cannot show them all. */
	markers = (): Marker[] =>
		this.placements.map(({ location, eye }) => ({
			path: `/${location.id}`,
			at: eye,
			kind: 'dir',
			label: `${location.id}/`,
			note: location.title,
			hidden: false,
			state: this.aimed?.to === location.id ? 'focused' : 'idle',
			listOnly: true
		}));

	/** A narrow screen takes a wider lens, to get more of the ring in. */
	fit = (aspect: number) => {
		this.fov = aspect < 1 ? PORTRAIT_FOV : undefined;
	};

	pick = (view: View, at: ScreenPoint) => pickGate(view, at, this.placements);

	/** Coming home: burst backward out of the portal we left through. */
	entry = (from: string): Pose => {
		const placement = this.placement(from);
		if (!placement) return { ...hubRig(0), position: add3(hubRig(0).position, [40, 6, 10]) };
		return { position: add3(placement.eye, scale3(placement.normal, 6)), target: placement.eye };
	};

	/** Leaving: dive straight through the destination's portal. */
	exit = (to: string, current: Pose): Pose => {
		const placement = this.placement(to);
		if (!placement) return defaultExit(current);
		this.portals.get(to)?.charge(true);
		this.aimed = { to, strength: 1 };
		return {
			position: add3(placement.eye, scale3(placement.normal, -4)),
			target: add3(placement.eye, scale3(placement.normal, -30))
		};
	};

	watch = (snapshot: WatcherSnapshot, dt: number) => {
		this.watched = huntLevel(snapshot);
		const wanted = towerEyeMood(snapshot);
		const a = 1 - Math.exp(-dt / LID_LAG);
		this.eye = {
			lid: this.eye.lid + (wanted.lid - this.eye.lid) * a,
			stare: this.eye.stare + (wanted.stare - this.eye.stare) * a
		};
		this.citadel.setEye(this.eye.lid, this.eye.stare);
	};

	/** Strike lightning on cue. */
	strike = () => this.lightning.strike();

	/** Hold the hub in a staged state for the arrival; pass nothing to release it. */
	cinematic = (stage?: {
		lid: number;
		stare: number;
		portals: number;
		flare: number | undefined;
	}) => {
		const shown = stage?.portals ?? this.placements.length;
		if (shown !== (this.staged?.portals ?? this.placements.length)) {
			this.placements.forEach(({ location }, i) => {
				this.frames[i].setActive(i < shown);
				this.portals.get(location.id)!.setActive(i < shown);
			});
		}
		if (stage?.flare !== this.staged?.flare) {
			this.placements.forEach(({ location }, i) =>
				this.portals.get(location.id)!.charge(i === stage?.flare)
			);
		}
		this.staged = stage && { portals: shown, flare: stage.flare };
		this.eye = stage ? { lid: stage.lid, stare: stage.stare } : { lid: 1, stare: 0 };
		this.citadel.setEye(this.eye.lid, this.eye.stare);
	};

	setActive = (active: boolean) => {
		// the eye was away while you were: it opens again as you come home
		if (active && !this.active) this.eye = { lid: 0, stare: 0 };
		this.active = active;
		this.citadel.setActive(active);
		this.traffic.setActive(active);
		this.cables.setActive(active);
		this.cover.setActive(active);
		this.city.setActive(active);
		this.ocean.setActive(active);
		this.spray.setActive(active);
		this.clouds.setActive(active);
		this.rain.setActive(active);
		this.lightning.setActive(active);
		for (const frame of this.frames) frame.setActive(active);
		this.staged = undefined;
		// nothing is being reached for on the way in or out
		this.aimed = undefined;
		this.heat = [];
		this.attention = { at: [0, 0], focus: 0 };
		for (const frame of this.frames) frame.setHeat(0);
		this.citadel.setAim([0, 0], 0);
		for (const portal of this.portals.values()) {
			portal.setActive(active);
			portal.wake(0);
			if (!active) portal.charge(false);
		}
	};

	/** Ease the doors and the eye toward whatever is being reached for. */
	private attend = (dt: number) => {
		// the arrival has its own script for both
		const aim = this.staged ? undefined : this.aimed;
		const a = 1 - Math.exp(-dt / REACH_LAG);
		let wanted: PortalPlacement | undefined;
		this.placements.forEach((placement, i) => {
			const reached = aim?.to === placement.location.id;
			if (reached) wanted = placement;
			const target = reached ? aim!.strength : 0;
			const heat = this.heat[i] ?? 0;
			this.heat[i] = Math.abs(target - heat) < 0.002 ? target : heat + (target - heat) * a;
			this.frames[i].setHeat(this.heat[i]);
			this.portals.get(placement.location.id)!.wake(target * WAKE);
		});
		const { at, focus } = this.attention;
		const toward = wanted ? gazeToward(wanted) : at;
		this.attention = {
			at: [at[0] + (toward[0] - at[0]) * a, at[1] + (toward[1] - at[1]) * a],
			focus: focus + ((wanted ? 1 : 0) - focus) * a
		};
		this.citadel.setAim(this.attention.at, this.attention.focus);
		this.traffic.setBusy(this.heat);
	};

	/** Each door's light on the water and steps, as bright as the door is stirred. */
	private doorLight = (): DoorLight => ({
		doors: this.placements.map(({ location, sill }, i) => {
			const portal = this.portals.get(location.id)!;
			const shown = i < (this.staged?.portals ?? this.placements.length);
			const [r, g, b] = location.accent;
			// pale colours would otherwise swamp the water
			const luma = r * 0.2126 + g * 0.7152 + b * 0.0722;
			const k = shown ? ((0.3 + portal.charged * 0.9) * 0.8) / Math.max(luma, 0.35) : 0;
			return { colour: [r * k, g * k, b * k], x: sill[0] - VORTEX_INSET, z: sill[2] };
		}),
		eye: this.eye.lid
	});

	/**
	 * The cluster answers for itself: a service that is down goes dark and its traffic takes
	 * the long way, and under the eye every gate draws its light in (but the one you reach for).
	 */
	private feel = (dt: number) => {
		this.alarm += (this.watched - this.alarm) * (1 - Math.exp(-dt / ALARM_LAG));
		const down = this.services.mask;
		this.traffic.setState(down, this.alarm);
		this.placements.forEach(({ location }, i) => {
			const shuttered = 1 - SHUTTERED * this.alarm * (1 - (this.heat[i] ?? 0));
			const power = down & (1 << i) ? OUT_POWER : shuttered;
			this.frames[i].setPower(power);
			this.portals.get(location.id)!.setPower(power);
		});
	};

	update = (dt: number) => {
		this.attend(dt);
		this.feel(dt);
		const light = this.doorLight();
		this.ocean.setLight(light);
		this.citadel.setLight(light);
		// Lightning first: its flash lights everything else this frame.
		this.lightning.update(dt);
		const storm = this.lightning.storm;
		this.ocean.update(dt, storm);
		this.citadel.update(dt, storm);
		this.traffic.update(dt);
		this.cables.update(dt);
		this.cover.update(dt);
		this.city.update(dt, storm);
		this.spray.update(dt, storm);
		this.clouds.update(dt, storm);
		this.rain.update(dt, storm);
		for (const frame of this.frames) frame.update(dt);
		for (const portal of this.portals.values()) portal.update(dt);
	};

	dispose = () => this.disposable.dispose();

	private placement = (id: string) => this.placements.find((p) => p.location.id === id);
}
