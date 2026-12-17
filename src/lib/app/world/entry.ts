import type { Vec3Tuple } from '#lib/engine/shared/math';
import type { Mood } from '#lib/engine/effects/turn';
import type { Step } from '#lib/engine/scene/realm';
import type { GestureName } from '#lib/engine/cameras/gesture';
import { HUB_ID } from '#lib/content/locations';
import { realmOf } from '#lib/content/fs';
import { logger } from '#lib/core/logging';
import { breathe } from '#lib/core/time';
import { Machine } from '#lib/core/machine';
import type { Mount } from '#lib/app/admin/graph';
import type { WatcherSnapshot } from '#lib/kit/watcher';
import { Controller, type ControllerProps } from './controller';
import { CameraController } from '#lib/engine/cameras/controller';
import { watchPointer } from '#lib/engine/scene/pointer';
import type { ScreenPoint } from '#lib/engine/scene/framing';
import type { Aim } from '#lib/kit/shell';
import { FramePerf, liteTiming, pixelCap } from '#lib/engine/perf/frame-perf';
import { RenderingManager } from '#lib/engine/scene/rendering';
import {
	createAboutRealm,
	createContactRealm,
	createExperienceRealm,
	createProjectsRealm,
	createSkillsRealm
} from '#lib/visit/city/places/world';
import { CityRealm } from '#lib/visit/city/metropolis/world';
import { arcadeFrame, StreetSet } from '#lib/visit/street/world';
import { applyTheme, type Realm } from '#lib/engine/scene/realm';
import { createSafehouseRealm } from '#lib/visit/later/world';
import { ArcadeSet } from '#lib/visit/arcade/world';
import { bearing, towards } from '#lib/engine/cameras/head';
import { riseBearing } from '#lib/kit/audio';
import { worldToScreen } from '#lib/engine/scene/framing';
import { glanceAt, GLANCE_BACK, MOMENT_HELD, POUNCE_HELD } from './glance';
import { easeFov, fovFor } from './rush';
import { lostOf } from './danger';
import {
	passBegins,
	isChaser,
	LOOK_AT,
	onFallingCar,
	WAY_AIMS,
	WRECK,
	WRECK_WAY,
	type Husk,
	type Regard
} from '#lib/visit/street';
import { TUTORIAL } from '#lib/visit/story';
import type { Pose } from '#lib/engine/cameras/director';
import { BASE_FOV, INTERCEPT } from '#lib/engine/scene/transition';
import { ViewBody, type DeckPower } from '#lib/engine/viewmodel/body';
import type { ArmActName } from '#lib/engine/viewmodel/acts';
import { ARM_DEEDS } from './cues';
import { ontoCorners } from '#lib/engine/viewmodel/pose';
import { avatar } from '#lib/visit/city/metropolis/index';
import { services } from '#lib/kit/watcher';
import {
	INTRO,
	introSnapshot,
	sampleIntro,
	type IntroFrame
} from '#lib/visit/city/metropolis/world';
import { Builder } from './builder';
import { Head } from './head';
import { Hunt } from './hunt';
import { eraAt } from './era';
import { Overlays, WAY, type MarkerListener, type VisorListener } from './overlays';
import { Traveller, type CoverListener } from './traveller';
import { Walker, type Stance, type StanceInput, type Stand } from './walker';
import { withDefaults, type Resolved } from '#lib/core/props';

export type { CoverListener } from './traveller';
export type { MarkerListener, Visor, VisorListener } from './overlays';
export type { Stance, Stand } from './walker';

/** Seconds after landing for pointer-parallax to fade back in. */
const PARALLAX_EASE_IN = 0.8;
/** The height of the eyes where a place does not say. */
const STATURE = 6;
const TURNS = { left: -Math.PI / 4, right: Math.PI / 4, around: Math.PI } as const;
/** How something in the street is named to the head. */
const STREET = 'street:';
/** How surely resting the pointer on a door reaches for it. */
const HOVER_STRENGTH = 0.75;
/** Longest step the arrival takes in one frame, so a hitch never skips a shot. */
const MAX_INTRO_STEP = 0.1;
/** Seconds for the world to come most of the way to the pace the story sets (into slow motion and out). */
const PACE_EASE = 0.25;
/** Seconds the head takes to come round to what is behind it, and back (never a snap). */
const BACK_EASE = 0.65;
/**
 * A pace this slow is the world all but stopped (one standing in your way): your own arms keep
 * real time then, and come down to rest instead of hanging mid-stride across what is ahead.
 */
const STOPPED = 0.1;

/** What the UI lays over the world during the arrival; undefined once it is over. */
export type IntroListener = (overlay: Pick<IntroFrame, 'veil' | 'caption'> | undefined) => void;

/** Where the wrist deck's screen is on the view (a CSS transform), or nowhere; and if it is on. */
export type WristListener = (at: string | undefined, power: DeckPower) => void;

/** The size of the page's element laid onto the deck's screen. */
const DECK_SIZE = [420, 300] as const;

type Arrival = { elapsed: number; reduced: boolean; onEnd: () => void };

/** What has charge of the camera: the realm's own stand, a flight, or the arrival. */
export type CameraMode = 'resting' | 'jumping' | 'cinematic';

type CameraInput = StanceInput;

/**
 * Owns every realm and the camera, and runs each frame. One realm is shown at a time. What
 * happens in a frame is done by its parts, each with one job: the head (`Head`), the feet in
 * the opening (`Walker`), the arrival's build (`Builder`), trips between realms (`Traveller`),
 * the eye and the drones (`Hunt`), and what is laid over the world for the page (`Overlays`).
 */
export type EntryControllerProps = ControllerProps & {
	onCover?: CoverListener;
	onIntro?: IntroListener;
	onMarkers?: MarkerListener;
	onVisor?: VisorListener;
	onWrist?: WristListener;
	/** What the Watcher is doing right now. */
	watch?: () => WatcherSnapshot | undefined;
};

const DEFAULTS = {
	onCover: (() => {}) as CoverListener,
	onIntro: (() => {}) as IntroListener,
	onMarkers: (() => {}) as MarkerListener,
	onVisor: (() => {}) as VisorListener,
	onWrist: (() => {}) as WristListener,
	watch: (): WatcherSnapshot | undefined => undefined
} satisfies Partial<EntryControllerProps>;

export class EntryController extends Controller {
	private readonly props: Resolved<EntryControllerProps, typeof DEFAULTS>;
	private readonly overlays: Overlays;
	private readonly builder = new Builder();
	private hub: CityRealm | undefined;
	/** How far the world has turned, as the story wants it; kept for a city not built yet. */
	private turned: Mood = 'angry';
	/** The beat the opening is at (none: not running), for realms built after it was told. */
	private at: string | undefined;
	private arrival: Arrival | undefined;
	private camera: CameraController | undefined;
	private rendering: RenderingManager | undefined;
	/** What a frame costs, when asked to be measured (`FramePerf`). */
	readonly perf: FramePerf;
	private hunt: Hunt | undefined;
	private body: ViewBody | undefined;
	/** Held up, asked for before the world was built. */
	private reading = false;
	/** Shots asked for this frame: more than one is a sweep. */
	private firing = 0;
	/** Where the deck's emitter is on the view, in percent. */
	private emitter: [number, number] = [84, 102];
	private deckAt: string | undefined;
	private deckPower: DeckPower = 'off';
	private traveller: Traveller | undefined;
	private readonly realms = new Map<string, Realm>();
	private current: Realm | undefined;
	private rigTime = 0;
	/** The destination being typed in the terminal. */
	private typed: Aim | undefined;
	/** Where the mouse rests over the world. */
	private pointer: ScreenPoint | undefined;
	/** The street, for what its train is doing (the feet ride the wrecked car as it comes down). */
	private street: StreetSet | undefined;
	/** The turned as processes, as the story has them (kept for a street not yet built). */
	private husked: readonly Husk[] = [];
	/** In the chase: the ways on offer, aimed at with crosshairs. */
	private offered: readonly string[] | undefined;
	/** The colours of those pointing down each of them. */
	private tones: Readonly<Record<string, readonly string[]>> = {};
	/** How fast the world runs: what the story wants, and where it has eased to. */
	private pace = { want: 1, now: 1 };
	/** A look back at those after you: how long into it, and how far round the head is. */
	private back: { t: number | undefined; now: number } = { t: undefined, now: 0 };
	/** The lens now, easing toward what the run wants. */
	private lens: number | undefined;
	/** How far the wrecked car had come down last frame, to feel it land. */
	private tilt = 0;

	private readonly head = new Head({
		locate: (what) =>
			what.startsWith(WAY)
				? WAY_AIMS[what.slice(WAY.length)]
				: what.startsWith(STREET)
					? LOOK_AT[what.slice(STREET.length) as Regard]
					: this.current?.locate?.(what),
		faceAhead: () => this.camera?.faceAhead(),
		dragging: () => !!this.camera?.dragging,
		settings: this.settings
	});

	private readonly walker = new Walker({
		inHub: () => !!this.current && this.current === this.hub,
		rig: () => this.current!.rig(this.rigTime),
		step: () => this.events.emit('city.step', {}),
		home: () => (this.rigTime = 0),
		settings: this.settings,
		// up the wrecked car: where its floor is now, as it comes down and slides back
		onCar: (at) => {
			const train = this.street?.train;
			return train?.run === 'wrecking' ? onFallingCar(at, train.tilt, train.slid) : at;
		},
		// over what is vaulted, leapt, fallen from: legs and arms
		move: (move, seconds, way) => {
			this.body?.move(move, seconds);
			if (way === WRECK_WAY && move === 'leap') this.street?.leaveCar();
			this.events.emit('city.moved', { move, seconds, way });
		},
		// looking down at your hands: they come up and turn over
		hands: () => void (this.settings.reducedMotion || this.armAct('wake')),
		// down hard from a move: a shudder
		land: () => void (this.settings.reducedMotion || this.head.gesture('shake')),
		// the falling car's roof, landed on: it gives way, and the car begins to slide back
		gives: () => this.street?.board()
	});

	/** Where the visitor stands while the camera rests: inside `resting`, so only then. */
	readonly stance: Machine<Stance, StanceInput> = this.walker.stance;

	/** The machines of the 3D world and the state that holds each, for the admin map. */
	machines = (): Mount[] => [
		{ under: '', machine: this.mode },
		{ under: 'camera:resting', machine: this.stance },
		...Object.values(this.walker.feet).map((feet): Mount => ({
			under: '',
			machine: feet.machine
		}))
	];

	readonly mode = new Machine<CameraMode, CameraInput>({
		id: 'camera',
		initial: 'resting',
		states: {
			resting: {
				to: ['jumping', 'cinematic'],
				child: this.stance,
				// back from a flight or the arrival: stand where the visitor is meant to
				enter: () => void this.mode.send({ type: 'stand', station: this.walker.wanted })
			},
			jumping: { to: ['resting', 'cinematic'], exit: () => this.traveller?.end() },
			cinematic: { to: ['resting'], exit: () => (this.arrival = undefined) }
		}
	});

	constructor(props: EntryControllerProps) {
		super(props);
		this.props = withDefaults(props, DEFAULTS);
		this.perf = new FramePerf(liteTiming(props.scene.surface.engine));
		this.disposable.add(this.perf);
		this.overlays = new Overlays(this.events, {
			markers: this.props.onMarkers,
			visor: this.props.onVisor
		});
		this.mode.start();
	}

	get location() {
		return this.current?.id;
	}

	private get jump() {
		return this.traveller?.trip;
	}

	onEnter = async () => {
		const { scene, canvas, shaders } = this;
		this.rendering = new RenderingManager({ scene, shaders });
		this.disposable.add(this.rendering);
		// the things to switch off to see what they cost: the frame's numbers before and after tell
		this.perf.knob('banks', (off) => this.rendering?.setBanks(!off));
		this.perf.knob('pixels', pixelCap(scene.surface));

		// Each realm is built in one go, so let the page paint between them: the identity scan
		// is animating over this and must not freeze.
		// the street you arrive in stands in the city's world: made here, handed to the city
		const street = await StreetSet.create({ scene, shaders, settings: this.settings });
		this.street = street;
		street.husks(this.husked);
		const arcade = new ArcadeSet({
			scene,
			shaders,
			frame: arcadeFrame,
			settings: this.settings,
			onLap: (lap) => this.events.emit('arcade.lapped', lap)
		});
		const hub = await CityRealm.create({
			scene,
			shaders,
			districts: [street, arcade],
			settings: this.settings
		});
		const fought =
			(place: string) => (r: { won: boolean; signal: number; landmarks: number }) =>
				this.events.emit('place.fought', { place, ...r });
		const builds: (() => Realm)[] = [
			() => hub,
			() => createAboutRealm(scene, shaders, undefined, fought('about')),
			() => createExperienceRealm(scene, shaders, undefined, fought('experience')),
			() => createProjectsRealm(scene, shaders, undefined, fought('projects')),
			() => createSkillsRealm(scene, shaders, undefined, fought('skills')),
			() => createContactRealm(scene, shaders, undefined, fought('contact')),
			() => createSafehouseRealm(scene, shaders, this.settings)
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
		hub.era?.(eraAt(this.at));
		for (const realm of this.realms.values()) realm.beat?.(this.at);
		this.current = hub;
		applyTheme(scene, hub.theme);

		this.hunt = new Hunt({
			scene,
			shaders,
			onNear: (level) => this.events.emit('drones.near', { level })
		});
		this.disposable.add(this.hunt);
		this.hush();
		this.body = new ViewBody({ scene, shaders });
		this.body.raise(this.reading);
		this.disposable.add(this.body);
		this.traveller = new Traveller(
			{ scene, shaders },
			{
				camera: () => this.camera,
				current: () => this.current,
				hub: () => this.hub,
				standing: () => this.walker.stand(),
				show: this.show,
				hidden: () => this.hunt?.hide(),
				setOff: () => this.mode.go('jumping'),
				land: () => {
					this.mode.go('resting');
					this.rigTime = 0;
					this.camera!.resetOrbit();
				},
				cover: this.props.onCover,
				settings: this.settings
			},
			this.events
		);
		this.disposable.add(this.traveller);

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
	face = (facing: { what: string | undefined; strength: number }) => {
		// typing a way: the eyes are wanted ahead
		if (facing.what) this.back.t = undefined;
		this.head.face(facing);
	};

	/** Do what was typed with the head. */
	gesture = (name: GestureName) => this.head.gesture(name);

	/** Do something with your arms. */
	armAct = (name: ArmActName) => this.body?.act(name);

	/** Something done to a thing where you are: the realm shows it, and your arms do it. */
	acted = (deed: { verb: string; thing: string; detail?: number }) => {
		if (deed.verb === 'glance') this.back.t = 0;
		// grabbed: round at once to what has you
		if (deed.verb === 'strike' && deed.thing === 'grab') this.back.t = GLANCE_BACK.after;
		// the deck: a target behind you gets a look back, so the shot is seen to land
		if (deed.verb === 'zap' && deed.detail !== undefined) {
			this.sight(deed.detail);
			this.fire(deed.detail);
		}
		const act = ARM_DEEDS[deed.verb]?.(deed.thing);
		if (act) this.armAct(act);
		this.current?.acted?.(deed);
	};

	/**
	 * The deck arm fires at a target: aimed at where it is on the view (ahead, if it is not on
	 * it); several in one go (`pkill`) sweep the pack.
	 */
	private fire = (slot: number) => {
		const target = this.street?.targets().find((t) => t.slot === slot);
		let at: [number, number] | undefined;
		if (target && this.camera) {
			const seen = worldToScreen(this.view(this.camera.fov), target.at);
			if (seen.depth > 0) at = [(seen.at[0] + 1) / 2, (1 - seen.at[1]) / 2];
		}
		this.body?.act(this.firing++ ? 'spray' : 'fire', at);
	};

	/** The turned as processes, as they are now. */
	husks = (list: readonly Husk[]) => {
		this.husked = list;
		this.street?.husks(list);
	};

	/** Look back at the process in `slot`, if it is behind the head. */
	private sight = (slot: number) => {
		const target = this.street?.targets().find((t) => t.slot === slot);
		if (!target || !this.camera || this.back.t !== undefined) return;
		const view = this.view(this.camera.fov);
		if (worldToScreen(view, target.at).depth <= 0) this.back.t = GLANCE_BACK.after;
	};

	/** A moment the realm you are in shows its own way. */
	glimpsed = (what: string) => this.current?.glimpsed?.(what);

	/** What a quick-time event has coming (`wave`, `drones`, `beam`): the realm draws it, if it can. */
	threatened = (attack: string) => this.current?.threatened?.(attack);

	/** Turn to something for a few seconds, unasked: unless something is being typed. */
	glance = (what: string, seconds?: number) => this.head.glance(what, seconds);

	step = (way: Step) => this.current?.step?.(way) ?? false;

	turn = (way: keyof typeof TURNS) => this.camera?.turn(TURNS[way]);

	/**
	 * Build the world round where the camera stands: the ground spreads from the feet and
	 * everything rises out of it, bottom up (`engine/effects/build.ts`).
	 */
	materialise = () => {
		if (this.settings.reducedMotion || !this.hub || !this.camera) return;
		// round the feet, which are a person's height under the eyes
		const [x, y, z] = this.camera.pose().position;
		this.builder.begin(this.current, [x, y - (this.current?.stature ?? 0) - 1, z]);
	};

	/** The way into the world: through the voxel tunnel, and the world built at its end. */
	warpIn = () => {
		if (this.settings.reducedMotion || !this.hub || !this.current) return;
		this.traveller?.warpIn(this.current);
	};

	/** Turn the head to something in the street, as the story directs; nothing lets it be. */
	direct = (look: Regard | Vec3Tuple | undefined) => this.walker.direct(look);

	/** The street the signal runs along, or (with nothing) none. */
	setSignal = (from: string | undefined, to: string | undefined) =>
		this.hub?.signal(from && to ? { from: from as never, to: to as never } : undefined);

	/** The opening is at `beat`: every realm takes it at once, or when it is built. */
	beat = (beat: string | undefined) => {
		this.at = beat;
		this.hub?.era?.(eraAt(beat));
		for (const realm of this.realms.values()) realm.beat?.(beat);
		this.hush();
	};

	/** Until something stirs there is only the city: nothing of what hunts you is drawn. */
	private hush = () => {
		const quiet = (TUTORIAL as readonly string[]).includes(this.at ?? '');
		for (const realm of this.realms.values()) realm.quiet?.(quiet);
		this.hunt?.quiet(quiet);
	};

	/** Calm, turning or angry: the city takes it at once, or when it is built. */
	setMood = (mood: Mood) => {
		this.turned = mood;
		this.hub?.mood?.(mood);
	};

	/** In the chase: the ways on offer now (none: none), each aimed at with a crosshair. */
	offer = (
		ways: readonly string[] | undefined,
		tones: Readonly<Record<string, readonly string[]>> = {}
	) => {
		if (!ways) this.back.t = undefined;
		this.offered = ways;
		this.tones = tones;
	};

	/** How fast the world should run (1: as the clock on the wall; under reduced motion, always). */
	paced = (rate: number) => (this.pace.want = this.settings.reducedMotion ? 1 : rate);

	/** Look at a ward of the city from where you stand, or (with nothing) at where you are. */
	cityView = (ward: string | undefined) => this.hub?.view(ward as never);

	/** Stand the visitor somewhere of the opening's, or (with nothing) let them go on into the hub. */
	setStation = (station: Stand | undefined) => {
		if (!this.walker.ask(station)) return;
		this.mode.send({ type: 'stand', station });
		this.rigTime = 0;
		this.camera?.resetOrbit();
	};

	/** What the visitor looks at inside a realm of the opening's (nothing: back as it was). */
	glanceWithin = (thing: string | undefined, realm: string) =>
		this.realms.get(realm)?.focus?.('', thing ?? '');

	/** The shell is looking at a directory (and maybe reading a file in it). */
	lookAt = ({ dir, file }: { dir: string; file: string | undefined }) => {
		this.realms.get(realmOf(dir))?.focus?.(dir, file);
	};

	/** The shell picked these out. */
	ping = ({ paths }: { paths: string[] }) => {
		for (const realm of this.realms.values()) realm.ping?.(paths);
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
		if (!this.camera || this.arrival || this.jump || this.current !== this.hub)
			return undefined;
		if (this.walker.standing) return undefined;
		return this.hub!.pick(this.view(this.hub!.fov ?? BASE_FOV, true), at);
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

	onUpdate = (wall: number) => {
		if (!this.camera || !this.current) return;
		this.perf.tick(wall);
		this.perf.time('camera', () => this.camera!.update(wall));
		// the world runs at the story's pace (slowed in the chase); the head turns in real time
		const pace = this.pace;
		pace.now += (pace.want - pace.now) * (1 - Math.exp(-wall / PACE_EASE));
		if (Math.abs(pace.want - pace.now) < 0.002) pace.now = pace.want;
		const delta = wall * pace.now;
		this.landed();
		this.perf.time('services', () => services.tick(delta));
		if (this.arrival) {
			this.advanceArrival(delta);
			this.handle(delta);
			return;
		}
		const snapshot = this.props.watch();
		// the less signal left, the more the picture tears
		if (snapshot) this.street?.strain(lostOf(snapshot.integrity));
		// time drags while it has you in its sight
		const held = !!snapshot?.encounter && !!this.jump && !this.jump.swapped;
		if (this.jump) this.travel(wall, !!snapshot?.encounter);
		else {
			this.rigTime += delta;
			const walked = this.walker.guide(this.mode.send, delta, snapshot?.phase === 'locked');
			// under a roof (the arcade) the head may be turned by hand while standing
			// leaning into a run's turns (never under less motion)
			this.camera.setRoll(walked && !this.settings.reducedMotion ? this.walker.lean : 0);
			if (walked)
				this.camera.setPose(
					this.headed(this.lookingBack(walked, wall), wall),
					this.current.safe ? 1 : 0
				);
			// ease the viewer's control (orbit + parallax) back in after landing so the view doesn't pop
			else
				this.camera.setPose(
					this.headed(this.current.rig(this.rigTime), wall),
					Math.min(1, this.rigTime / PARALLAX_EASE_IN)
				);
		}
		this.current.fit?.(this.aspect);
		this.spectacle(wall);
		if (!this.jump) {
			// at a run the lens widens, and kicks wider through the air (never under less motion)
			const base = this.current.fov ?? BASE_FOV;
			const want =
				this.walker.standing && !this.settings.reducedMotion
					? fovFor(base, this.walker.rush)
					: base;
			this.lens = this.lens === undefined ? want : easeFov(this.lens, want, wall);
			this.camera.setFov(this.lens);
		}
		this.emerge(wall);
		this.reach();
		if (!this.jump) this.builder.step(this.current, delta);
		const head = this.camera.head();
		this.current.seenFrom?.(head.position, head.target);
		const world = this.current;
		this.perf.time('world', () => world.update(held ? delta * INTERCEPT.worldRate : delta));
		this.rendering?.setSky(!this.current.noSky?.());
		if (this.rendering?.setCalm(this.current.calm?.() ?? 0, delta, this.settings.reducedMotion))
			this.events.emit('world.lightning', {});
		this.hearTrains();
		this.hearGround();
		if (this.current === this.hub && this.street?.lurking(delta))
			this.events.emit('city.lurked', {});
		if (snapshot) this.current.watch?.(snapshot, delta);
		this.perf.time('hunt', () => this.hunted(delta, snapshot));
		this.perf.time('arms', () => this.handle(pace.want < STOPPED ? wall : delta));
		this.overlay();
	};

	/** The wrist deck is to be held up, or let down. */
	wrist = (up: boolean) => {
		this.reading = up;
		this.body?.raise(up);
	};

	/** Where the passing train was last frame, so each is heard once. */
	private trainWas: number | undefined;

	/** A train going by the street is told of, once, as it comes near. */
	private hearTrains = () => {
		const train = this.street?.train;
		const now =
			this.current === this.hub && train?.run === 'running' ? train.offset : undefined;
		if (passBegins(this.trainWas, now))
			this.events.emit('city.trainPassed', { from: -Math.sign(now!) });
		this.trainWas = now;
	};

	/** Ground coming up out of the water, told with the side it is on. */
	private hearGround = () => {
		if (this.current !== this.hub || !this.camera) return;
		for (const rose of this.hub?.rose?.() ?? []) {
			const { yaw } = bearing(this.camera.pose());
			const pan = riseBearing([avatar.at[0], avatar.at[2]], yaw, rose.at);
			this.events.emit('city.rose', {
				way: rose.way,
				distance: rose.distance,
				rise: rose.rise,
				pan
			});
		}
	};

	/** One frame of your own arms, and where that puts the deck's screen. */
	private handle = (delta: number) => {
		const camera = this.camera!;
		const pose = camera.pose();
		const { yaw, pitch } = bearing(pose);
		const view = this.body?.update(delta, {
			eye: pose.position[1],
			width: this.canvas.clientWidth,
			height: this.canvas.clientHeight,
			walked: this.walker.walked + avatar.walked,
			yaw,
			pitch,
			still: this.settings.reducedMotion,
			hidden: !!this.arrival || !!this.jump || !!this.traveller?.emerging
		});
		this.firing = 0;
		if (view) {
			const [w, h] = [this.canvas.clientWidth, this.canvas.clientHeight];
			this.emitter = [(view.emitter[0] / w) * 100, (view.emitter[1] / h) * 100];
		}
		const at = view && ontoCorners(view.corners, ...DECK_SIZE);
		const power = view?.power ?? 'off';
		if (at === this.deckAt && power === this.deckPower) return;
		this.deckAt = at;
		this.deckPower = power;
		this.props.onWrist(at, power);
	};

	/** One frame of the way into the world, if on it: its tunnel round the head. */
	private emerge = (wall: number) => {
		const camera = this.camera!;
		const way = this.traveller?.emerge(wall, camera.pose(), this.current!.fov ?? BASE_FOV);
		if (!way) return;
		camera.setFov(way.fov);
		if (way.arrived) this.materialise();
	};

	/** `rest` turned toward those behind you, as far as a look back has got. */
	private lookingBack = (rest: Pose, wall: number) => {
		const back = this.back;
		if (back.t !== undefined) back.t += wall;
		const want = back.t === undefined || this.settings.reducedMotion ? 0 : glanceAt(back.t);
		if (want === undefined) back.t = undefined;
		// one pouncing on you: the head is held round on it until it is over; else one of the
		// chase's moments, while no move holds the eyes
		const pouncer = this.settings.reducedMotion ? undefined : this.street?.pouncer();
		const moment =
			pouncer || this.settings.reducedMotion || this.walker.rush.move
				? undefined
				: this.street?.sight()?.at;
		const wanted = pouncer ? POUNCE_HELD : moment ? MOMENT_HELD : (want ?? 0);
		back.now += (wanted - back.now) * (1 - Math.exp(-wall / BACK_EASE));
		const at = back.now > 0.001 ? (pouncer ?? moment ?? this.street?.chaser()) : undefined;
		return at ? towards(rest, at, back.now) : rest;
	};

	/** The head's pose this frame, from the pose the scene wants. */
	private headed = (rest: Pose, delta: number) =>
		this.head.pose(rest, delta, this.current!.stature ?? STATURE);

	/** The eye and the drones look for you, unless the realm is safe or the world is flying apart. */
	private hunted = (delta: number, snapshot: WatcherSnapshot | undefined) => {
		const realm = this.current!;
		const view = this.view(this.camera!.fov);
		const apart = this.jump?.plan.portal && this.jump.elapsed > 0.25 && !this.jump.swapped;
		if (realm.safe || apart || this.traveller?.emerging) this.hunt?.rest(delta, view);
		else this.hunt?.update(delta, { realm, hub: realm === this.hub, snapshot, view });
	};

	/** Labels and the visor, for what is shown: nothing while travelling. */
	private overlay = () => {
		const realm = this.current!;
		const travelling = !!this.jump || !!this.arrival || !!this.traveller?.emerging;
		// nothing to click while on the way in to the hub
		const quiet = travelling || (this.walker.standing && realm === this.hub);
		this.overlays.label(this.view(realm.fov ?? BASE_FOV, true), {
			markers: quiet ? [] : (realm.markers?.() ?? [])
		});
		this.overlays.regard({
			view: this.view(this.camera!.fov),
			held: travelling ? undefined : this.head.held(),
			sights: realm.sights?.(),
			looking:
				!travelling && this.camera!.lookedAway && (!this.walker.standing || !!realm.safe),
			regard: (key, strength) => realm.regard?.(key, strength),
			aims:
				travelling || realm !== this.hub
					? []
					: (this.offered ?? []).flatMap((word) =>
							WAY_AIMS[word]
								? [{ word, at: WAY_AIMS[word], tones: this.tones[word] }]
								: []
						),
			shots: travelling || realm !== this.hub ? [] : (this.street?.shot() ?? []),
			from: this.emitter,
			targets:
				travelling || realm !== this.hub
					? []
					: (this.street?.targets() ?? []).map(({ pid, slot, at }) => ({
							pid,
							at,
							chaser: isChaser(slot)
						}))
		});
	};

	/**
	 * The chase's moments play on the wall's clock (the head turns to them in `lookingBack`).
	 */
	private spectacle = (wall: number) => {
		const street = this.street;
		if (!street) return;
		street.spectate(wall);
	};

	/** The wrecked car hitting the ground: felt, if you are on it or near. */
	private landed = () => {
		const train = this.street?.train;
		const tilt = train?.run === 'wrecking' ? train.tilt : 0;
		const down = WRECK.angle - 1e-4;
		if (this.tilt < down && tilt >= down && this.walker.standing) this.head.gesture('jolt');
		this.tilt = tilt;
	};

	/** Play the arrival from the top, wherever the camera is now. */
	playIntro = ({ reduced = false, onEnd = () => {} } = {}) => {
		if (!this.hub || !this.camera || !this.current) return;
		this.traveller?.unqueue();
		this.props.onCover(0, [0, 0, 0]);
		if (this.current !== this.hub) {
			this.show(this.hub);
			this.events.emit('world.arrived', { to: this.hub.id });
		}
		this.camera.setFov(this.hub.fov ?? BASE_FOV);
		if (!this.mode.is('cinematic')) this.mode.go('cinematic');
		// a new visit: your arms are built in whole again once it is over
		this.body?.reset();
		this.arrival = { elapsed: 0, reduced, onEnd };
		this.advanceArrival(0);
	};

	/** Drop whatever the camera is doing and stand in `to` at once (the admin map's jumps). */
	reset = (to: string) => {
		const realm = this.realms.get(to);
		if (!realm || !this.camera || !this.current) return;
		if (this.arrival) {
			this.hub!.cinematic();
			this.props.onIntro(undefined);
		}
		this.traveller?.abort(this.camera.pose());
		this.mode.stop();
		this.walker.reset();
		this.mode.start();
		this.props.onCover(0, [0, 0, 0]);
		for (const each of this.realms.values()) each.chaos?.(0, [0, 0, 0], 0);
		this.show(realm);
		this.beat(undefined);
		this.rigTime = 0;
		this.camera.setFov(realm.fov ?? BASE_FOV);
		this.camera.resetOrbit();
		this.camera.setPose(realm.rig(0), 0);
		this.events.emit('world.arrived', { to });
	};

	/** A trip through a door is cut short: straight to the last moments of it. */
	skipJump = () => this.traveller?.skip();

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
		this.hunt?.update(delta, {
			realm: this.hub!,
			hub: true,
			snapshot: introSnapshot(frame.watching),
			view: this.view(this.hub!.fov ?? BASE_FOV)
		});
		if (frame.done) this.endArrival();
		else this.props.onIntro({ veil: frame.veil, caption: frame.caption });
	};

	private endArrival = () => {
		const { onEnd } = this.arrival!;
		this.mode.go('resting');
		this.hub!.cinematic();
		this.rigTime = 0;
		this.camera!.resetOrbit();
		this.camera!.setPose(this.hub!.rig(0), 0);
		this.props.onIntro(undefined);
		onEnd();
	};

	private get aspect() {
		const { clientWidth, clientHeight } = this.canvas;
		return clientWidth / clientHeight || 16 / 9;
	}

	/** What the camera sees (`exact`: the canvas's own shape, for placing things on it). */
	private view = (fov: number, exact = false) => ({
		pose: this.camera!.pose(),
		fov,
		aspect: exact
			? this.aspect
			: Math.max(0.5, (this.canvas.clientWidth || 16) / (this.canvas.clientHeight || 9))
	});

	private show = (realm: Realm) => {
		this.current?.setActive(false);
		realm.setActive(true);
		this.current = realm;
		this.camera!.ceiling = realm.ceiling ?? Infinity;
		this.camera!.firstPerson = realm.firstPerson ?? false;
		this.head.clear();
		this.hunt?.relocate();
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
		this.traveller?.go(destination);
	};

	/** One frame of the trip; on landing, on to whatever was asked for meanwhile. */
	private travel = (delta: number, intercepted: boolean) => {
		const next = this.traveller!.advance(delta, intercepted);
		if (next) this.goTo({ from: this.current?.id ?? HUB_ID, to: next });
	};

	onExit = async () => {
		this.props.onCover(0, [0, 0, 0]);
		this.props.onWrist(undefined, 'off');
		this.disposable.dispose();
		this.realms.clear();
		this.camera = undefined;
		this.current = undefined;
		this.hunt = undefined;
		this.body = undefined;
		this.traveller = undefined;
		this.hub = undefined;
		if (!this.mode.is('resting')) this.mode.go('resting');
	};
}
