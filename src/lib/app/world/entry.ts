import type { Mood } from '$lib/engine/effects/turn';
import { BUILD_SECONDS } from '$lib/engine/effects/build';
import type { PlacedMarker, PlacedSign, Step } from '$lib/engine/scene/realm';
import { bearing, stride, towards } from '$lib/engine/cameras/head';
import { Gesturer, moved as gestured, type GestureName } from '$lib/engine/cameras/gesture';
import type { Vec3Tuple } from '$lib/engine/shared/math';
import { getLocation, HUB_ID, type Rgb } from '$lib/content/locations';
import { realmOf } from '$lib/content/fs';
import { logger } from '$lib/core/logging';
import { breathe } from '$lib/core/time';
import { Machine } from '$lib/core/machine';
import type { WatcherSnapshot } from '$lib/features/watcher';
import { Controller, type ControllerProps } from './controller';
import { CameraController } from '$lib/engine/cameras/controller';
import { watchPointer } from '$lib/engine/scene/pointer';
import type { ScreenPoint } from '$lib/engine/scene/framing';
import type { Aim } from '$lib/features/terminal';
import { RenderingManager } from '$lib/engine/scene/rendering';
import { createAboutRealm } from '$lib/features/places/world';
import { createContactRealm } from '$lib/features/places/world';
import { createExperienceRealm } from '$lib/features/places/world';
import { CityRealm } from '$lib/features/city/world';
import { createProjectsRealm } from '$lib/features/places/world';
import { applyTheme, patrolAround, pushPose, type Realm } from '$lib/engine/scene/realm';
import { createSafehouseRealm } from '$lib/features/opening/world';
import { ARCADE_ID, createArcadeRealm } from '$lib/features/arcade/world';
import { add3, len3, sub3 } from '$lib/engine/voxels/shapes';
import { DUCK, LOOK_AT, OUTSIDE, STATIONS } from '$lib/features/opening/world';
import {
	distanceTo,
	EYES,
	pointOn,
	walkToward,
	type ShoreId,
	type Walk
} from '$lib/features/opening';
import type { LookId, Spot as Wading } from '$lib/features/opening';
import type { Pose } from '$lib/engine/cameras/director';
import { createSkillsRealm } from '$lib/features/places/world';
import {
	advanceElapsed,
	BASE_FOV,
	INTERCEPT,
	sampleTransition,
	durationOf,
	PORTAL_TIMING,
	TIMING,
	type TransitionPlan
} from '$lib/engine/scene/transition';
import { WatcherEye } from '$lib/features/watcher/world';
import { NO_WORMHOLE, Wormhole } from '$lib/engine/scene/wormhole';
import { Beam } from '$lib/engine/effects/beam';
import type { Spot } from '$lib/engine/effects/spotlights';
import { DroneFlock } from '$lib/features/watcher/world';
import { services } from '$lib/features/watcher';
import { sweepBeam } from '$lib/features/ambush';
import { exposure } from '$lib/features/city';
import { worldToScreen, type View } from '$lib/engine/scene/framing';
import { INTRO, introSnapshot, sampleIntro, type IntroFrame } from '$lib/features/city/world';

/** What is left of a trip through a door when it is skipped: the last settling in. */
const SKIPPED_TAIL = 0.25;

/** Whether the visitor has asked for less motion: then a door is an ordinary, brief jump. */
const prefersLessMotion = () =>
	typeof window !== 'undefined' &&
	!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Paints the full-screen voxel wipe: `cover` 0 = clear, 1 = covered, in `color`. */
export type CoverListener = (cover: number, color: Rgb) => void;

/** Seconds after landing for pointer-parallax to fade back in. */
const PARALLAX_EASE_IN = 0.8;

export type MarkerListener = (markers: PlacedMarker[]) => void;
export type SignListener = (signs: PlacedSign[]) => void;
/** Signs further off than this are not drawn: the fog has them. */
const SIGN_REACH = 320;
/** Signs smaller than this many pixels are not drawn. */
const SIGN_SMALLEST = 3;
/** The tallest a sign's characters are drawn, as a share of the screen's height. */
const SIGN_LARGEST = 0.05;

/** What the visor shows: the way the head points, and what it has hold of. */
export type Visor = {
	/** Degrees round from east, 0..359. */
	heading: number;
	/** What is being faced or looked at: where on screen, in percent, and how surely. */
	lock: { x: number; y: number; label: string; strength: number } | undefined;
};
export type VisorListener = (visor: Visor) => void;

/** Seconds for the head to come most of the way round to what is being typed. */
const FACE_LAG = 0.75;
/** How far from the middle of the view something can be and still be what is looked at. */
const REGARD = 0.35;
const UPRIGHT = 0.5;
/** How strongly something merely looked at is lit. */
const GLANCE = 0.6;
/** A move of the feet, in a frame, that brings the head back to the way ahead. */
const SET_OFF = 0.08;
/** A turn made unasked: how long it is held, and how far round it comes. */
const GLANCE_SECONDS = 3.5;
const GLANCE_STRENGTH = 0.85;
/** The height of the eyes where a place does not say. */
const STATURE = 6;
const TURNS = { left: -Math.PI / 4, right: Math.PI / 4, around: Math.PI } as const;

/** What the UI lays over the world during the arrival; undefined once it is over. */
export type IntroListener = (overlay: Pick<IntroFrame, 'veil' | 'caption'> | undefined) => void;

const EYE_LIGHT: Rgb = [1, 0.07, 0.06];
const scaleRgb = ([r, g, b]: Rgb, k: number): Rgb => [r * k, g * k, b * k];

/** A stand on the water: a station of the approach, or a place outside. */
export type Stand = number | Wading;
const standOf = (stand: Stand): Pose =>
	typeof stand === 'number' ? STATIONS[stand] : OUTSIDE[stand];
/** How far round the head comes to what the story has it look at. */
const DIRECTED = 0.92;
/** How something out on the water is named to the head. */
const STREET = 'street:';
/** How the visitor goes from one stand to the next on the water, and on into the harbour. */
const WADE = { speed: 80, turn: 1.8 } as const;
/** Walking the causeway: units a second, the length of a step, and how much the eyes rise with it. */
const PACE = 20;
const STRIDE = 6;
const BOB = 0.28;
/** The longest the walk home to the harbour takes, however far out you are (skipping, say). */
const HOMEWARD = 8;
/** The place on the causeway that each stand of the opening is. */
const shoreOf = (stand: Stand): ShoreId =>
	typeof stand === 'number' ? (['landing', 'hull', 'pylon', 'wheel'] as const)[stand] : stand;

/** How surely resting the pointer on a door reaches for it. */
const HOVER_STRENGTH = 0.75;

/** Longest step the arrival takes in one frame, so a hitch never skips a shot. */
const MAX_INTRO_STEP = 0.1;

type Arrival = { elapsed: number; reduced: boolean; onEnd: () => void };

/** What has charge of the camera: the realm's own stand, a flight, or the arrival. */
export type CameraMode = 'resting' | 'jumping' | 'cinematic';

/** While resting: following the realm's own view, standing on the approach, or coming home. */
export type Stance = 'home' | 'standing' | 'returning';

type CameraInput =
	/** Stand on station `station` of the approach, or (with none) go on into the hub. */
	| { type: 'stand'; station: Stand | undefined }
	/** One frame of gliding. */
	| { type: 'glide'; delta: number; ducked: boolean };

type Jump = {
	plan: TransitionPlan;
	from: Realm;
	to: Realm;
	elapsed: number;
	swapped: boolean;
	/** The old realm has been put away and the new is not yet shown: only the tunnel is left. */
	hidden?: boolean;
};

/**
 * Owns every realm and the camera. One realm is visible at a time; `goTo` jumps between
 * them: lunge out, voxel wipe, swap, burst in.
 */
export class EntryController extends Controller {
	private readonly onCover: CoverListener;
	private readonly watch: () => WatcherSnapshot | undefined;
	private eye: WatcherEye | undefined;
	/** The eye's search beam, and the drones that hunt with it. */
	private eyeBeam: Beam | undefined;
	/** The tunnel a trip through a door passes through. */
	private wormhole: Wormhole | undefined;
	private drones: DroneFlock | undefined;
	private readonly onIntro: IntroListener;
	private readonly onMarkers: MarkerListener;
	private readonly onSigns: SignListener;
	private hung = '';
	private readonly onVisor: VisorListener;
	private visor = '';
	/** What the prompt is about, and how far the head has come round to it. */
	private facing: { what: string; strength: number } | undefined;
	private faced: { what: string; at: Vec3Tuple; amount: number } | undefined;
	/** The command offered for what is being looked at. */
	private offered: string | undefined;
	private stood: Vec3Tuple | undefined;
	/** What the head is doing about the last thing typed. */
	private readonly gesturer = new Gesturer();
	/** Something it turns to unasked, for a while. */
	private glanced: { what: string; left: number } | undefined;
	/** What was last sent, so the page is only told when something has moved. */
	private placed = '';
	private hub: CityRealm | undefined;
	/** How far the world has turned, as the story wants it; kept for a city not built yet. */
	private turned: Mood = 'angry';
	/** Each exists only while the camera's machine is in its state. */
	private arrival: Arrival | undefined;
	private camera: CameraController | undefined;
	private rendering: RenderingManager | undefined;
	private readonly realms = new Map<string, Realm>();
	private current: Realm | undefined;
	private jump: Jump | undefined;
	/** The arrival can cut a flight short; a flight has to wait for the arrival to end. */
	/**
	 * Where the camera is on the approach. Inside `resting`, so only while the camera follows
	 * a realm's view: a flight or the arrival ends it, and it picks up again after.
	 */
	readonly stance = new Machine<Stance, CameraInput>({
		id: 'stance',
		initial: 'home',
		states: {
			home: {
				to: ['standing'],
				// home again: hand back to the rig and the viewer's own control
				enter: (from) => {
					if (!from) return;
					this.glide = undefined;
					this.rigTime = 0;
				},
				on: {
					stand: ({ station }) => {
						this.station = station;
						return station === undefined ? undefined : 'standing';
					}
				}
			},
			standing: {
				to: ['returning'],
				exit: (to) => {
					if (to === undefined) this.glide = undefined;
				},
				// out on the water you stand on the causeway: on coming to it, wherever you were put
				enter: () => {
					this.glide = undefined;
					this.walk = undefined;
				},
				// ducking while it looks
				on: {
					stand: ({ station }) => {
						this.station = station;
						return station === undefined ? 'returning' : undefined;
					},
					glide: ({ delta, ducked }) => {
						if (this.current !== this.hub) return;
						const stand = standOf(this.station!);
						this.walkTo(shoreOf(this.station!), delta, PACE, (eyes) => {
							const low: Pose = {
								position: add3(eyes, [0, ducked && this.station ? -DUCK : 0, 0]),
								target: stand.target
							};
							return this.directed ? towards(low, LOOK_AT[this.directed], DIRECTED) : low;
						});
					}
				}
			},
			returning: {
				to: ['standing', 'home'],
				enter: () => {
					this.homePace = undefined;
				},
				exit: (to) => {
					if (to === undefined) this.glide = undefined;
				},
				on: {
					stand: ({ station }) => {
						this.station = station;
						return station === undefined ? undefined : 'standing';
					},
					// on along the causeway into the harbour, where the city's own view takes over
					glide: ({ delta }) => {
						if (this.current !== this.hub) return;
						if (!this.glide || !this.walk) return 'home';
						// the street is shut in: from it there is no walking to the harbour
						if (this.walk.s < distanceTo('buoy')) return 'home';
						// as fast as it takes to be home in time, worked out once, then held
						this.homePace ??= Math.max(PACE, (distanceTo('harbour') - this.walk.s) / HOMEWARD);
						const pace = this.homePace;
						const arrived = this.walkTo('harbour', delta, pace, () =>
							this.current!.rig(this.rigTime)
						);
						if (arrived) return 'home';
					}
				}
			}
		}
	});
	readonly mode = new Machine<CameraMode, CameraInput>({
		id: 'camera',
		initial: 'resting',
		states: {
			resting: {
				to: ['jumping', 'cinematic'],
				child: this.stance,
				// back from a flight or the arrival: stand where the visitor is meant to
				enter: () => void this.mode.send({ type: 'stand', station: this.requested })
			},
			jumping: { to: ['resting', 'cinematic'], exit: () => (this.jump = undefined) },
			cinematic: { to: ['resting'], exit: () => (this.arrival = undefined) }
		}
	});
	private queued: string | undefined;
	private rigTime = 0;
	/** The destination being typed in the terminal. */
	private typed: Aim | undefined;
	/** Where on the way in the visitor is standing, in the hub; none = the hub's own view. */
	private station: Stand | undefined;
	/** Where they have been asked to stand, which holds through a flight. */
	private requested: Stand | undefined;
	/** What the story has the head turned to, out on the water. */
	private directed: LookId | undefined;
	/** Where the feet are on the causeway, out on the water. */
	private walk: Walk | undefined;
	private homePace: number | undefined;
	/** A frame of gliding took the camera, so the realm's own view must not. */
	private guided = false;
	/** Gliding from one stand to the next (or home), rather than following a rig. */
	private glide: Pose | undefined;
	/** Where the mouse rests over the world. */
	private pointer: ScreenPoint | undefined;

	constructor(
		props: ControllerProps & {
			onCover?: CoverListener;
			onIntro?: IntroListener;
			onMarkers?: MarkerListener;
			onSigns?: SignListener;
			onVisor?: VisorListener;
			/** What the Watcher is doing right now. */
			watch?: () => WatcherSnapshot | undefined;
		}
	) {
		super(props);
		this.onCover = props.onCover ?? (() => {});
		this.mode.start();
		this.watch = props.watch ?? (() => undefined);
		this.onIntro = props.onIntro ?? (() => {});
		this.onMarkers = props.onMarkers ?? (() => {});
		this.onSigns = props.onSigns ?? (() => {});
		this.onVisor = props.onVisor ?? (() => {});
	}

	get location() {
		return this.current?.id;
	}

	onEnter = async () => {
		const { scene, canvas, shaders } = this;
		this.rendering = new RenderingManager({ scene, shaders });
		this.disposable.add(this.rendering);

		// Each realm is built in one go, so let the page paint between them: the identity scan
		// is animating over this and must not freeze.
		const hub = await CityRealm.create({ scene, shaders });
		const builds: (() => Realm)[] = [
			() => hub,
			() => createAboutRealm(scene, shaders),
			() => createExperienceRealm(scene, shaders),
			() => createProjectsRealm(scene, shaders),
			() => createSkillsRealm(scene, shaders),
			() => createContactRealm(scene, shaders),
			() => createSafehouseRealm(scene, shaders),
			() => createArcadeRealm(scene, shaders)
		];
		for (const build of builds) {
			const realm = build();
			this.realms.set(realm.id, realm);
			this.disposable.add(realm);
			realm.setActive(realm === hub);
			await breathe();
		}
		this.hub = hub;
		hub.mood?.(this.turned);
		this.current = hub;
		applyTheme(scene, hub.theme);

		this.eye = new WatcherEye({ scene, shaders });
		this.disposable.add(this.eye);
		this.eyeBeam = new Beam({ scene, shaders, name: 'eye-beam', tint: EYE_LIGHT });
		this.disposable.add(this.eyeBeam);
		this.drones = new DroneFlock({ scene, shaders });
		this.disposable.add(this.drones);
		this.wormhole = new Wormhole({ scene, shaders });
		this.disposable.add(this.wormhole);

		this.camera = new CameraController(scene, hub.rig(0));
		this.camera.ceiling = hub.ceiling ?? Infinity;
		this.camera.firstPerson = hub.firstPerson ?? false;
		this.camera.attach(canvas);
		this.disposable.add(this.camera);
		this.disposable.addSubscriber(
			watchPointer(canvas, {
				hover: (at) => (this.pointer = at),
				tap: this.tap,
				armed: () => !this.arrival && !this.jump
			})
		);
	};

	/** The line at the prompt is about something (or nothing now): turn to it, or let go. */
	face = ({ what, strength }: { what: string | undefined; strength: number }) => {
		if (what && what !== this.facing?.what) this.camera?.faceAhead();
		this.facing = what ? { what, strength } : undefined;
	};

	/** Do what was typed with the head. */
	gesture = (name: GestureName) => this.gesturer.start(name);

	/** Turn to something for a few seconds, unasked: unless something is being typed. */
	glance = (what: string, seconds = GLANCE_SECONDS) => (this.glanced = { what, left: seconds });

	step = (way: Step) => this.current?.step?.(way) ?? false;

	turn = (way: keyof typeof TURNS) => this.camera?.turn(TURNS[way]);

	/** Where the head is wanted this frame: the scene's own view, come round to what is faced. */
	private headFor = (rest: Pose, delta: number): Pose => {
		// setting off somewhere puts the eyes back on the way
		const moved = this.stood && len3(sub3(rest.position, this.stood)) > SET_OFF;
		if (moved && !this.camera!.dragging) this.camera!.faceAhead();
		if (moved) this.gesturer.release();
		if (this.glanced && (this.glanced.left -= delta) <= 0) this.glanced = undefined;
		const wanted =
			this.facing ?? (this.glanced && { what: this.glanced.what, strength: GLANCE_STRENGTH });
		this.stood = [...rest.position];
		const at =
			wanted &&
			(wanted.what.startsWith(STREET)
				? LOOK_AT[wanted.what.slice(STREET.length) as LookId]
				: this.current!.locate?.(wanted.what));
		const k = 1 - Math.exp(-delta / (prefersLessMotion() ? 0.05 : FACE_LAG));
		if (at) {
			const before = this.faced?.what === wanted!.what ? this.faced.amount : 0;
			this.faced = {
				what: wanted!.what,
				at,
				amount: before + (wanted!.strength - before) * k
			};
		} else if (this.faced) {
			const amount = this.faced.amount * (1 - k);
			this.faced = amount < 0.01 ? undefined : { ...this.faced, amount };
		}
		const turned = this.faced ? towards(rest, this.faced.at, this.faced.amount) : rest;
		const motion = this.gesturer.step(delta, prefersLessMotion());
		return gestured(turned, motion, this.current!.stature ?? STATURE);
	};

	/** Light what is faced, or else what the viewer has turned their head onto, and say so. */
	private regard = () => {
		const realm = this.current!;
		const resting = !this.jump && !this.arrival;
		const view = this.view(this.camera!.fov);
		const onScreen = (point: Vec3Tuple) => {
			const { at, depth } = worldToScreen(view, point);
			return depth > 0 ? at : undefined;
		};
		let lock: Visor['lock'];
		let command: string | undefined;
		let key: string | undefined;
		const place = (at: ScreenPoint, label: string, strength: number) => ({
			x: Math.round((Math.max(-0.96, Math.min(0.96, at[0])) + 1) * 500) / 10,
			y: Math.round((Math.max(-0.96, Math.min(0.96, -at[1])) + 1) * 500) / 10,
			label,
			strength: Math.round(strength * 20) / 20
		});
		if (resting && this.faced && this.facing) {
			const at = onScreen(this.faced.at);
			const label = this.faced.what.split('/').pop()!;
			if (at) lock = place(at, label, this.faced.amount);
			key = this.faced.what;
		} else if (resting && this.camera!.lookedAway && !this.stance.is('standing')) {
			let nearest = REGARD;
			for (const sight of realm.sights?.() ?? []) {
				const at = onScreen(sight.at);
				if (!at) continue;
				// across counts for more than up and down: a head is turned, not craned
				const off = Math.hypot(at[0] * view.aspect, at[1] * UPRIGHT);
				if (off >= nearest) continue;
				nearest = off;
				lock = place(at, sight.label, GLANCE);
				command = sight.command;
				key = sight.key;
			}
		}
		const strength = this.faced && this.facing ? this.faced.amount : key ? GLANCE : 0;
		realm.regard?.(key, strength);
		if (command !== this.offered) {
			this.offered = command;
			this.events.emit('world.regarded', { command });
		}
		const { yaw } = bearing(view.pose);
		const heading = (Math.round((yaw * 180) / Math.PI) + 360) % 360;
		const visor: Visor = { heading, lock };
		const said = JSON.stringify(visor);
		if (said === this.visor) return;
		this.visor = said;
		this.onVisor(visor);
	};

	/** The world being built round the feet: how far into it, and where it was begun. */
	private resolving: { elapsed: number; focus: Vec3Tuple } | undefined;

	/**
	 * Build the world round where the camera stands: the ground spreads from the feet and
	 * everything rises out of it, bottom up (`engine/effects/build.ts`).
	 */
	materialise = () => {
		if (prefersLessMotion() || !this.hub || !this.camera) return;
		const [x, , z] = this.camera.pose().position;
		this.resolving = { elapsed: 0, focus: [x, 0, z] };
		this.current?.build?.(0, this.resolving.focus);
	};

	/** One frame of the world being built: nothing at first, whole by the end. */
	private resolve = (delta: number) => {
		const resolving = this.resolving;
		if (!resolving || this.jump || !this.camera) return;
		resolving.elapsed += Math.min(MAX_INTRO_STEP, delta);
		const done = resolving.elapsed >= BUILD_SECONDS;
		this.current?.build?.(done ? undefined : resolving.elapsed, resolving.focus);
		if (done) this.resolving = undefined;
	};

	/** Turn the head to something out on the water, as the story directs; nothing lets it be. */
	direct = (look: LookId | undefined) => (this.directed = look);

	/** The street the signal runs along, or (with nothing) none. */
	setSignal = (from: string | undefined, to: string | undefined) =>
		this.hub?.signal(from && to ? { from: from as never, to: to as never } : undefined);

	/** Look at a ward of the city from where you stand, or (with nothing) at where you are. */
	/** Calm, turning or angry: the city takes it at once, or when it is built. */
	setMood = (mood: Mood) => {
		this.turned = mood;
		this.hub?.mood?.(mood);
	};

	cityView = (ward: string | undefined) => this.hub?.view(ward as never);

	/** Stand the visitor on the approach, or (with nothing) let them go on into the hub. */
	setStation = (station: Stand | undefined) => {
		if (station === this.requested) return;
		this.requested = station;
		this.mode.send({ type: 'stand', station });
		this.rigTime = 0;
		this.camera?.resetOrbit();
	};

	/**
	 * Walk along the causeway toward a place, as a walker does: the feet on the ground at a walking
	 * pace, a rise and fall with each step and a footfall to go with it, eyes ahead while going and
	 * on what the place is for once there. True once there.
	 */
	private walkTo = (to: ShoreId, delta: number, pace: number, there: (eyes: Vec3Tuple) => Pose) => {
		const goal = distanceTo(to);
		const before = this.walk ?? { s: goal, walked: 0 };
		this.walk = walkToward(before, goal, delta, prefersLessMotion() ? pace * 4 : pace);
		const moving = this.walk.s !== before.s;
		const { at, heading: forward } = pointOn(this.walk.s);
		// the way runs from the arcade's door to the harbour: walking back up it, you face the other way
		const back = goal < before.s ? -1 : 1;
		const heading = [forward[0] * back, forward[1] * back];
		const stride = this.walk.walked / STRIDE;
		if (Math.floor(stride) !== Math.floor(before.walked / STRIDE))
			this.events.emit('city.step', {});
		const bob = moving && !prefersLessMotion() ? Math.abs(Math.sin(stride * Math.PI)) * BOB : 0;
		const eyes: Vec3Tuple = [at[0], at[1] + EYES + bob, at[2]];
		const wanted: Pose = moving
			? {
					position: eyes,
					target: [eyes[0] + heading[0] * 40, eyes[1] + 1.5, eyes[2] + heading[1] * 40]
				}
			: there(eyes);
		this.follow({ ...wanted, position: eyes }, delta);
		return !moving;
	};

	/** The eyes are where the feet put them; only the head comes round, never faster than a head does. */
	private follow = (wanted: Pose, delta: number) => {
		this.guided = true;
		const from = this.glide ?? wanted;
		const moved = sub3(wanted.position, from.position);
		const carried: Pose = { position: wanted.position, target: add3(from.target, moved) };
		this.glide = stride(carried, wanted, delta, WADE);
		this.camera!.setPose(this.headFor(this.glide, delta), 0);
	};

	/** Where the visitor stands inside the arcade: its realm walks them there. */
	within = (spot: string) => this.realms.get(ARCADE_ID)?.focus?.(spot);

	/** What the visitor looks at inside the arcade (nothing: back to what the spot is for). */
	glanceWithin = (thing: string | undefined) =>
		this.realms.get(ARCADE_ID)?.focus?.('', thing ?? '');

	/** The shell is looking at a directory (and maybe reading a file in it). */
	lookAt = ({ dir, file }: { dir: string; file: string | undefined }) => {
		this.realms.get(realmOf(dir))?.focus?.(dir, file);
	};

	/** The shell picked these out. */
	ping = ({ paths }: { paths: string[] }) => {
		for (const realm of this.realms.values()) realm.ping?.(paths);
	};

	/** Put the current realm's labels where their things are on screen. */
	private label = () => {
		// nothing to click while travelling, watching the arrival, or still on the way in
		const quiet = this.jump || this.arrival || this.stance.is('standing');
		const markers =
			(quiet && this.current === this.hub) || this.jump || this.arrival
				? []
				: (this.current?.markers?.() ?? []);
		const { clientWidth, clientHeight } = this.canvas;
		const view = {
			pose: this.camera!.pose(),
			fov: this.current?.fov ?? BASE_FOV,
			aspect: clientWidth / clientHeight || 16 / 9
		};
		const placed = markers.map(({ at, ...marker }): PlacedMarker => {
			const { at: screen, depth } = worldToScreen(view, at);
			const shown = depth >= 1 && Math.abs(screen[0]) <= 1.05 && Math.abs(screen[1]) <= 1.05;
			const percent = (v: number) => (shown ? Math.round((v + 1) * 500) / 10 : 0);
			return { ...marker, shown, x: percent(screen[0]), y: percent(-screen[1]) };
		});
		const key = JSON.stringify(placed);
		if (key !== this.placed) {
			this.placed = key;
			this.onMarkers(placed);
		}
		this.hang(view, clientHeight);
	};

	/** Put the current realm's signs where they hang, as large as they look from here. */
	private hang = (view: View, height: number) => {
		const signs = this.jump || this.arrival ? [] : (this.current?.signs?.() ?? []);
		const placed: PlacedSign[] = [];
		for (const { at, size, ...sign } of signs) {
			const { at: screen, depth } = worldToScreen(view, at);
			if (depth < 1 || depth > SIGN_REACH) continue;
			if (Math.abs(screen[0]) > 1.3 || Math.abs(screen[1]) > 1.3) continue;
			// a sign right overhead would fill the view: none is drawn taller than a share of it
			const px = Math.min(
				Math.round((size / (Math.tan(view.fov / 2) * depth)) * (height / 2)),
				Math.round(height * SIGN_LARGEST)
			);
			if (px < SIGN_SMALLEST) continue;
			const percent = (v: number) => Math.round((v + 1) * 500) / 10;
			placed.push({
				...sign,
				anger: Math.round(sign.anger * 20) / 20,
				x: percent(screen[0]),
				y: percent(-screen[1]),
				px
			});
		}
		const key = JSON.stringify(placed);
		if (key === this.hung) return;
		this.hung = key;
		this.onSigns(placed);
	};

	/** The crew member talking right now, for places they stand in. */
	speak = (who: string | undefined) => {
		for (const realm of this.realms.values()) realm.speak?.(who);
	};

	/** The terminal is reaching for a destination, or has stopped. */
	aim = ({ to, strength }: { to: string | undefined; strength: number }) => {
		this.typed = to ? { to, strength } : undefined;
	};

	private tap = (at: ScreenPoint) => {
		const to = this.breachAt(at);
		if (to) this.events.emit('world.picked', { to });
	};

	/** The gate under a point on screen, when the hub is there to be clicked. */
	private breachAt = (at: ScreenPoint) => {
		if (!this.camera || this.arrival || this.jump || this.current !== this.hub) return undefined;
		if (this.stance.is('standing')) return undefined;
		const { clientWidth, clientHeight } = this.canvas;
		return this.hub!.pick(
			{
				pose: this.camera.pose(),
				fov: this.current!.fov ?? BASE_FOV,
				aspect: clientWidth / clientHeight || 16 / 9
			},
			at
		);
	};

	/** Open whichever door the pointer or the terminal is reaching for. */
	private reach = () => {
		if (this.jump || this.current !== this.hub) {
			this.point('grab');
			return;
		}
		const hovered =
			this.pointer && !this.camera!.dragging ? this.breachAt(this.pointer) : undefined;
		this.hub!.aim(hovered ? { to: hovered, strength: HOVER_STRENGTH } : this.typed);
		this.point(this.camera!.dragging ? 'grabbing' : hovered ? 'pointer' : 'grab');
	};

	private point = (cursor: string) => {
		// the camera also sets this, so compare with what is showing
		if (!this.canvas.style || this.canvas.style.cursor === cursor) return;
		this.canvas.style.cursor = cursor;
	};

	onRegistered = () => this.rendering?.onRegistered();

	/** Let the stance glide the camera this frame, if it has somewhere to take it. */
	private guide = (delta: number, ducked: boolean) => {
		this.guided = false;
		this.mode.send({ type: 'glide', delta, ducked });
		return this.guided;
	};

	onUpdate = (delta: number) => {
		if (!this.camera || !this.current) return;
		this.camera.update(delta);
		services.tick(delta);
		if (this.arrival) {
			this.advanceArrival(delta);
			return;
		}
		const snapshot = this.watch();
		// time drags while it has you in its sight
		const held = !!snapshot?.encounter && !!this.jump && !this.jump.swapped;
		if (this.jump) this.advanceJump(delta, !!snapshot?.encounter);
		else if (this.guide(delta, snapshot?.phase === 'locked')) this.rigTime += delta;
		else {
			this.rigTime += delta;
			// Ease the viewer's control (orbit + parallax) back in after landing so the view doesn't pop.
			this.camera.setPose(
				this.headFor(this.current.rig(this.rigTime), delta),
				Math.min(1, this.rigTime / PARALLAX_EASE_IN)
			);
		}
		this.current.fit?.(this.aspect);
		if (!this.jump) this.camera.setFov(this.current.fov ?? BASE_FOV);
		this.reach();
		this.resolve(delta);
		this.current.update(held ? delta * INTERCEPT.worldRate : delta);
		if (snapshot) this.current.watch?.(snapshot, delta);
		this.hunt(delta, snapshot, this.view(this.camera.fov));
		this.label();
		this.regard();
	};

	/** The eye and the drones look for you, and light up whatever they look at. */
	private hunt = (delta: number, snapshot: WatcherSnapshot | undefined, view: View) => {
		const realm = this.current!;
		// as the world flies apart, and in the tunnel, or in a realm with no eye or drones: no hunt
		if (realm.safe || (this.jump?.plan.portal && this.jump.elapsed > 0.25 && !this.jump.swapped)) {
			this.eye?.update(delta, { snapshot: undefined, view });
			this.eyeBeam?.set(undefined, delta);
			this.drones?.hide();
			return;
		}
		const stare = this.eye?.update(delta, { snapshot, view, host: realm.hostEye });
		const encounter = snapshot?.encounter;
		// over a watched stretch the eye's light is on the stretch; and a drone is not the eye's doing
		const watched =
			realm === this.hub && !encounter && realm.hostEye
				? sweepBeam(exposure, realm.hostEye.placement.centre)
				: undefined;
		const beam = encounter?.source === 'drone' ? undefined : (watched ?? stare);
		this.eyeBeam?.set(beam, delta);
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
		spots.push(...(this.drones?.update(delta, { patrol, snapshot, view, dive }) ?? []));
		realm.light?.(spots);
	};

	/** Play the arrival from the top, wherever the camera is now. */
	playIntro = ({ reduced = false, onEnd = () => {} } = {}) => {
		if (!this.hub || !this.camera || !this.current) return;
		this.queued = undefined;
		this.onCover(0, [0, 0, 0]);
		if (this.current !== this.hub) {
			this.show(this.hub);
			this.events.emit('world.arrived', { to: this.hub.id });
		}
		this.camera.setFov(this.hub.fov ?? BASE_FOV);
		if (!this.mode.is('cinematic')) this.mode.go('cinematic');
		this.arrival = { elapsed: 0, reduced, onEnd };
		this.advanceArrival(0);
	};

	/** A trip through a door is cut short: straight to the last moments of the arrival. */
	skipJump = () => {
		const { jump } = this;
		if (jump?.plan.portal)
			jump.elapsed = Math.max(jump.elapsed, durationOf(PORTAL_TIMING) - SKIPPED_TAIL);
	};

	skipIntro = () => {
		if (this.arrival) this.endArrival();
	};

	private advanceArrival = (delta: number) => {
		const arrival = this.arrival!;
		const before = arrival.elapsed;
		arrival.elapsed += Math.min(MAX_INTRO_STEP, delta);
		const frame = sampleIntro(arrival.elapsed, arrival.reduced);

		if (!arrival.reduced && INTRO.strikes.some((at) => before < at && arrival.elapsed >= at)) {
			this.hub!.strike();
		}
		this.camera!.setPose(frame.pose, 0);
		this.hub!.cinematic(frame.stage);
		this.hub!.update(delta);
		this.hunt(delta, introSnapshot(frame.watching), this.view(this.hub!.fov ?? BASE_FOV));
		if (frame.done) this.endArrival();
		else this.onIntro({ veil: frame.veil, caption: frame.caption });
	};

	private endArrival = () => {
		const { onEnd } = this.arrival!;
		this.mode.go('resting');
		this.hub!.cinematic();
		this.rigTime = 0;
		this.camera!.resetOrbit();
		this.camera!.setPose(this.hub!.rig(0), 0);
		this.onIntro(undefined);
		onEnd();
	};

	private get aspect() {
		const { clientWidth, clientHeight } = this.canvas;
		return clientWidth / clientHeight || 16 / 9;
	}

	private view = (fov: number) => ({
		pose: this.camera!.pose(),
		fov,
		aspect: Math.max(0.5, (this.canvas.clientWidth || 16) / (this.canvas.clientHeight || 9))
	});

	private show = (realm: Realm) => {
		this.current?.setActive(false);
		realm.setActive(true);
		this.current = realm;
		this.camera!.ceiling = realm.ceiling ?? Infinity;
		this.camera!.firstPerson = realm.firstPerson ?? false;
		this.stood = undefined;
		this.faced = undefined;
		this.glanced = undefined;
		this.gesturer.clear();
		this.drones?.relocate();
		applyTheme(this.scene, realm.theme);
	};

	/** Jump to a location. A request during a jump is queued and runs when it lands. */
	goTo = ({ to }: { from: string; to: string }) => {
		const destination = this.realms.get(to);
		if (!destination || !this.camera || !this.current) {
			logger.warn(`goTo: unknown location "${to}"`);
			return;
		}
		this.skipIntro();
		if (this.jump) {
			this.queued = to;
			return;
		}
		if (destination === this.current) return;

		const from = this.current;
		const pose = this.camera.head();
		// coming into the hub part way along the approach, you surface where you stand
		const stand =
			destination === this.hub && this.stance.is('standing') ? standOf(this.station!) : undefined;
		const plan: TransitionPlan = {
			from: pose,
			out: from.exit(to, pose),
			entry: stand ? pushPose(stand, -20) : destination.entry(from.id),
			rest: stand ?? destination.rig(0),
			lens: { from: from.fov ?? BASE_FOV, to: destination.fov ?? BASE_FOV },
			color: getLocation(to)?.accent ?? destination.theme.accent,
			// between realms that can come undone, a door is walked through
			portal: !stand && !!from.chaos && !!destination.chaos && !prefersLessMotion(),
			direction: from === this.hub ? 'in' : 'out'
		};
		// a flight ends the stance, and with it the gliding
		this.mode.go('jumping');
		this.jump = { plan, from, to: destination, elapsed: 0, swapped: false };
		this.events.emit('world.travelling', {
			to,
			duration: durationOf(plan.portal ? PORTAL_TIMING : TIMING),
			portal: plan.portal ? plan.direction : undefined
		});
	};

	onExit = async () => {
		this.onCover(0, [0, 0, 0]);
		this.disposable.dispose();
		this.realms.clear();
		this.camera = undefined;
		this.current = undefined;
		this.eye = undefined;
		this.eyeBeam = undefined;
		this.drones = undefined;
		this.wormhole = undefined;
		this.hub = undefined;
		if (!this.mode.is('resting')) this.mode.go('resting');
	};

	private advanceJump = (delta: number, intercepted: boolean) => {
		const jump = this.jump!;
		const { plan } = jump;
		jump.elapsed = advanceElapsed(
			jump.elapsed,
			delta,
			intercepted && !jump.swapped,
			plan.portal ? PORTAL_TIMING : TIMING
		);
		const frame = sampleTransition(plan, jump.elapsed);

		// the old world is gone: put the whole realm away, so nothing of it shows through the tunnel
		if (frame.hidden && !jump.hidden) {
			jump.hidden = true;
			jump.from.chaos?.(0, plan.out.position, 0);
			jump.from.setActive(false);
			this.drones?.hide();
		}
		if (frame.swapped && !jump.swapped) {
			jump.swapped = true;
			this.show(jump.to);
		}
		if (plan.portal) {
			// going in, the world flies to the door; coming out, away from us
			const from = plan.direction === 'out' ? plan.from.position : plan.out.position;
			if (jump.swapped) jump.to.chaos?.(frame.chaos, plan.entry.position, 0);
			else if (!jump.hidden) jump.from.chaos?.(frame.chaos, from, frame.push);
		}
		this.wormhole?.update(
			delta,
			frame.tunnel ? { ...frame.tunnel, tint: plan.color } : NO_WORMHOLE,
			frame.pose
		);

		this.camera!.setPose(frame.pose, 0);
		this.camera!.setFov(frame.fov);
		this.onCover(frame.cover, jump.plan.color);

		if (frame.done) {
			this.mode.go('resting');
			this.rigTime = 0;
			this.camera!.resetOrbit();
			this.camera!.setFov(this.current?.fov ?? BASE_FOV);
			this.onCover(0, jump.plan.color);
			this.wormhole?.update(0, NO_WORMHOLE, frame.pose);
			this.events.emit('world.arrived', { to: jump.to.id });
			const next = this.queued;
			this.queued = undefined;
			if (next && next !== this.current?.id)
				this.goTo({ from: this.current?.id ?? HUB_ID, to: next });
		}
	};
}
