/**
 * The street as it is drawn: its cubes (one skin, the `town` shader), the train over the rail,
 * the steam off the stall and the
 * espresso bar, and the signs. It stands in the city's world and turns with it, but
 * the city knows it only as a district it was handed (`District` in `visit/city/metropolis`): it is
 * made here and given to the city by whoever builds the world.
 */
import type { SceneContext } from '@babylonjs/lite';
import type { Rgb } from '#lib/content/locations';
import { BUILD, builtAt } from '#lib/engine/effects/build';
import { SteamPlume } from '#lib/engine/effects/steam';
import type { Turn } from '#lib/engine/effects/turn';
import type { HungSign } from '#lib/engine/scene/realm';
import type { ShaderManager } from '#lib/engine/shaders/manager';
import { DisposableManager } from '#lib/engine/shared/disposable';
import type { Vec3Tuple } from '#lib/engine/shared/math';
import { LatticeSkin } from '#lib/engine/voxels/lattice-skin';
import { VoxelManager } from '#lib/engine/voxels/manager';
import { streetCubes, type StreetCubes } from './cubes';
import { Beam } from '#lib/engine/effects/beam';
import { WELCOME_FACE, welcomeLamps } from './entrance';
import { bendAt, onLine, turnedBy } from '#lib/visit/street/ways/line';
import { arcadeDoors, paneMatrices, trainPanes } from '#lib/visit/street/fx/glass';
import { posedFigure, posedStances } from '#lib/engine/voxels/person';
import { passengerFigures, passengerStances, PASSENGERS } from '#lib/visit/street/folk/passengers';
import { PEOPLE } from '#lib/visit/street/folk/people';
import { townCars } from '#lib/visit/street/ways/traffic';
import { Crowd, type Walker } from '#lib/visit/street/folk/crowd';
import { personFigure } from '#lib/engine/voxels/person';
import { personStance } from '#lib/visit/street/folk/folk';
import { Pack, PACK } from './pack';
import { ALLEY, ALLEY_LEDGE } from '#lib/visit/street/buildings/chase-alley';
import { focusOf, SPECTACLES, spectacleAt, spectacleMovers } from '#lib/visit/street/fx/spectacle';
import { blockOf } from '#lib/visit/street/ways/moves';
import { chaserLook } from '#lib/visit/street/ways/chasers';
import {
	CHASED,
	turnedAt,
	turnedFigure,
	twitch,
	TWITCHING,
	watching,
	WATCHING,
	writhe
} from '#lib/visit/street/folk/turned';
import { EYES } from '#lib/visit/street/buildings/stands';
import { Whiff, whiffOptions, WHIFF_BELOW } from '#lib/visit/street/fx/whiff';
import { FigureSwarm, type Figure, type Stance } from '#lib/engine/voxels/jointed-figures';
import { critters } from '#lib/visit/street/folk/critters';
import { birds, drones, flyingLights, hoverCars } from './sky';
import { screenState, streetHolograms, streetScreens } from '#lib/visit/street/signage/ads';
import { Screens } from '#lib/engine/effects/screens';
import { ALLEYS, DARK, LURK, lurks, ventOf } from '#lib/visit/street/buildings/side-alleys';
import { AHEAD } from './approach';
import { sinceLaid, townHolograms } from '#lib/visit/street/signage/holograms';
import { Holograms } from '#lib/engine/effects/holograms';
import { ignite } from '#lib/engine/effects/ignite';
import { PaneGlass } from '#lib/engine/effects/glass';
import { MoverSwarm } from '#lib/engine/voxels/movers';
import { NeonSigns } from '#lib/engine/effects/neon';
import { neonState } from '#lib/visit/street/signage/neon';
import { lightsAt, RIDE_DIM, STREET_DIM } from '#lib/visit/street/signage/lights';
import { RAIL, STREET_FRAME, gridOf } from './layout';
import { doorsShut, lightOf, marksAt, type Marks } from '#lib/visit/street/ways/marks';
import {
	aliveAt,
	LONG_AGO,
	CLIFF,
	collapses,
	hole,
	since,
	slabOf,
	SHUTTER,
	SPAN,
	streetLine,
	STRETCHES,
	tearOf
} from './alive';
import { LEGS } from '#lib/visit/street/ways/chase';
import { LASH } from '#lib/visit/street/fx/lash';
import { HOLE_SHAPE, overHole } from './holes';
import { HUSKS, isChaser, type Husk } from './processes';
import { Throat } from './throat';
import { digitalAt, KILL, KILL_SECONDS } from '#lib/visit/street/fx/kill';
import { burstAt, mouthSeen } from './mouth';
import { QUARTER, shotengaiRoof, inRow, rowRoof } from './quarter';
import {
	RIDE,
	rideAt,
	CARRIAGE,
	ROCK,
	rockAt,
	TRAIN,
	TRAIN_LENGTH,
	trainBuiltAt,
	tunnelLightAt,
	YOUR_DOOR
} from '#lib/visit/street/ways/train';
import { STREET_SITE } from '#lib/kit/atlas';
import {
	attackAt,
	attackCompanions,
	fallingBodies,
	fallingDebris,
	legAt,
	QUICK,
	riftAt,
	type Outcome
} from '#lib/visit/street/fx/fall';
import { friendlyAt } from './plunge';
import { stages } from './plunge-stages';
import { FallDebris } from '#lib/engine/effects/debris';
import { RiftDisc, riftForm, riftOpen } from '#lib/visit/street/fx/rift';
import type { Mood } from '#lib/engine/effects/turn';
import { standAt } from '#lib/visit/street/buildings/stands';
import {
	ARCADE,
	AXIS,
	FLOOR,
	HALF,
	LINE,
	SIGNS,
	LOOK_BACK,
	STALL_STEAM,
	CAFE_STEAM,
	CUP_STEAM,
	STOP,
	streetPoint,
	TRAIN_FLOOR,
	TrainRun,
	WRECK
} from './street';
import type { Settings } from '#lib/core/settings';

/** The street's own light while calm: the neon and the wash on its lower walls. */
const CALM: Rgb = [0.25, 0.85, 1];
/** Its light once the world has turned. */
const ANGRY: Rgb = [1, 0.04, 0.07];
/** The legs of the chase where the head stays on the way ahead, whatever happens beside it. */
const STEADY_LEGS: readonly string[] = ['chase1', 'chase2'];

/** The deeds that begin a fight (`COMES` in the story). */
const FIGHT_DEEDS = ['pounce', 'rush', 'swarm', 'block', 'slide'];

/** How far from the station the train is when the street comes into sight: your door at its wall. */
const SIGHTED = HALF - 4;
/** The legs of the chase played behind the street (the roofs, the wreck): none of its signs are in sight. */
const BEHIND: ReadonlySet<string> = new Set(['chase4', 'chase5', 'chase6']);
/** Seconds for the doors to slide shut, and for the camera to come round. */
const MARKING = 0.8;

/** The beats the way in is drawn for: from the ride to stepping off. */
const ON_THE_WAY: readonly (string | undefined)[] = ['ride', 'platform'];

/** The seconds over which the street empties once the city has woken. */
const EMPTIES = 2;
/** Under this a mover is on the ground, not in the air. */
const LOW = FLOOR + 12;

const WELCOME_LAMPS = welcomeLamps();

/** The air while you ride in the open: thin enough to see the city from very far off. */
export const RIDE_AIR = 0.0006;
/** And how thick the banks of fog rolling through it are then (the city's own are 1). */
export const RIDE_BANKS = 0.3;

/**
 * How the city is built while you watch it from the train, by the train's own clock so that it
 * goes up as you come to it: `from` seconds into the ride it begins at the harbour and works out
 * to its far end, the tall ones climbing longest, the last done as the tunnel comes.
 */
export const RIDE_STAGE = {
	from: 5.2,
	focus: [STREET_SITE.away[0], FLOOR, STREET_SITE.away[1]] as Vec3Tuple,
	shape: { hold: 0, travel: 100, reach: 1240, rise: 36, ease: 700, scatter: 3 }
};

/**
 * How far along the line the bridge over the water crosses (the city draws it): it is built as
 * the town beside it is, once the train is `AHEAD.lead` short of it.
 */
export const BRIDGE_AT = 520;

/** Seconds since the train, `offset` along the line, came up on the bridge (negative: not yet). */
export const sinceBridge = (offset: number) =>
	(BRIDGE_AT + AHEAD.lead - (CARRIAGE[0] + offset - STOP)) / RIDE.pace;

/** Seconds those staying put take to come round to you, and how far back the pack comes from. */
const STARING = 1.6;
/** Seconds the deck's shot shows; how far apart the shots of one sweep leave, and the most drawn. */
const BEAM = 0.5;
const VOLLEY = 0.07;
const VOLLEY_MOST = 6;
const OUT_OF_ARCADE = 31;

/** What the street is made from. */
export type StreetSetProps = {
	scene: SceneContext;
	shaders: ShaderManager;
	/** What the visitor asked of the page. */
	settings: Settings;
	/** The street, packed into cubes (`streetCubes`, made off the page); a test hands in its own. */
	cubes: StreetCubes;
};

export class StreetSet {
	/** The ward it lies beside: drawn only while that ward is near. */
	readonly ward = 'harbour';
	/** Where its air is judged: the fog is the street's, calm or turned, as it is here. */
	readonly airAt: Vec3Tuple = standAt('mouth').position;
	private readonly disposable = new DisposableManager();
	private readonly skin: LatticeSkin;
	/** The way in by rail, drawn only while you are on it. */
	private readonly approach: LatticeSkin;
	/** Who is out in the street, people and dogs: where they are, and how they are drawn. */
	private readonly folk = new Crowd();
	private readonly crowd: FigureSwarm;
	/** Those who stay put: at the stall, the bar, the machines. */
	private readonly regulars: FigureSwarm;
	/** What flies over it, and the small life at its feet. */
	private readonly life: MoverSwarm;
	private readonly flyers = [...hoverCars(), ...drones()];
	/** The chase's cinematic moments (`spectacle.ts`): their movers, and the one playing now. */
	private readonly momentMovers = spectacleMovers();
	private readonly moments: MoverSwarm;
	/** The platforms you land on in the fall and the portals you leap for (`stages.ts`). */
	private readonly stageList = stages();
	private readonly plunge: MoverSwarm;
	/** Seconds into this leg on the wall's clock, and the beat it is counted for. */
	private momentClock = { beat: undefined as string | undefined, seconds: 0 };
	private moment: ReturnType<typeof spectacleAt>;
	/** Its adverts of light, and the steam out of the alleys' vents. */
	private readonly adverts: Holograms;
	/** The screens on its walls, and how long since they began to look at you. */
	private readonly screens: Screens;
	private readonly wallScreens = streetScreens();
	private onYou: number | undefined;
	private readonly vents: SteamPlume[];
	/** The cars on the roads beside it. */
	private readonly cars: MoverSwarm;
	/** The people aboard your train, and its windows' glass. */
	private readonly passengers: FigureSwarm;
	private readonly glass: PaneGlass;
	/** The voxels spinning down round you in the fall, and the city's cars, people and blocks falling with you. */
	private readonly debris: FallDebris;
	/** The arcade's two doors, of the same glass. */
	private readonly doorGlass: PaneGlass;
	private readonly doorData = new Float32Array(2 * 16);
	/** The holograms over the town on the way in. */
	private readonly holograms: Holograms;
	private readonly townAds = townHolograms();
	private readonly streetAds = streetHolograms();
	private readonly panes = trainPanes();
	private readonly paneData = new Float32Array(this.panes.length * 16);
	private readonly steam: SteamPlume;
	/** The wisp off the espresso machine. */
	private readonly crema: SteamPlume;
	/** And off the cups on its tables. */
	private readonly cups: SteamPlume[];
	/** The puff off the bowl or cup you eat or drink from, rising past your eyes. */
	private readonly whiff = new Whiff();
	private readonly whiffPlume: SteamPlume;
	/** Its signs, as neon. */
	private readonly neon: NeonSigns;
	/** How long it has stood: what its train runs to. */
	private time = 0;
	/** What has happened to it in the opening, and how far each has got on screen (0..1). */
	private marks: Marks = marksAt(undefined);
	private shut = 0;
	private watched = 0;
	/** Where the opening is, and how the world looks: what the city coming alive follows. */
	private at: string | undefined;
	private turned: Mood = 'angry';
	/**
	 * Seconds since each began (undefined: not yet): the city coming alive, each stretch of the
	 * street falling away, the shutter giving way, and
	 */
	private alive: number | undefined;
	private falls: (number | undefined)[] = STRETCHES.map(() => undefined);
	private shutter: number | undefined;
	/** Seconds since the train came out over the arches behind the street (they give way under it). */
	private span: number | undefined;
	/** Seconds since the quarter under the roofs began to go into its pit, and since the ledge along the arches did. */
	private pit: number | undefined;
	private ledge: number | undefined;
	/** Seconds since everyone stopped to stare at you, and since they began to change. */
	private stared: number | undefined;
	private turning: number | undefined;
	/** Those who come after you, and how their legs go. */
	private readonly pack = new Pack();
	private readonly chaserLooks = Array.from({ length: PACK.many }, (_, i) => chaserLook(i));
	private readonly chaserFigures = this.chaserLooks.map((look) =>
		turnedFigure(personFigure(look), look)
	);
	private readonly chasers: FigureSwarm;
	private readonly regularFigures = PEOPLE.map((p) => turnedFigure(posedFigure(p), p.look));
	/** The turned as processes (none: they are only people changed), each by its slot. */
	private husked = new Map<number, Husk>();
	/** Where each of them was last drawn, about its middle. */
	private readonly bodies = new Map<number, Vec3Tuple>();
	/** The deck's shots: at what, how long each waits and has left, and which shot it is. */
	private readonly welcomeBeams: Beam[];
	private beams: { to: Vec3Tuple; wait: number; left: number; id: number }[] = [];
	private shots = 0;
	/** Shots asked for this frame: a sweep's leave one after another. */
	private volley = 0;
	/** How many fights are on (a spectacle waits for none). */
	private engaged = 0;
	/** Kills under way: how long since each was ordered (before it lands, not yet hit), and who it was. */
	private kills = new Map<number, { age: number; pid: number | undefined }>();
	/** Hits waiting to land, each in its own time. */
	private landing: { wait: number; run: () => void }[] = [];
	/** Where your eyes are, in the world. */
	private eye: Vec3Tuple = [0, 0, 0];
	/** Seconds into the fall, and since the portal began to open under you; how each attack went. */
	private falling: number | undefined;
	private opened: number | undefined;
	private outcomes: (Outcome | undefined)[] = [];
	/** How far left or right of the street's middle the eyes are. */
	private aside = 0;
	/** How far along the street the eyes are: the arcade's doors open to them. */
	private along = 0;
	/** The light inside the portal. */
	private readonly rift: RiftDisc;
	/** And the throat of the great mouth far under the end of the street. */
	private readonly throat: Throat;
	private shown = true;
	/** Less motion asked for: its lights hold steady. */
	private readonly steadyLight: boolean;
	/** Whether the clocks were last set by a beat of the opening (else by the mood alone). */
	private paced = false;
	private readonly line = streetLine();
	/** The train: bringing you in, at the platform, pulling out, then by the timetable. */
	readonly train = new TrainRun();

	/** Its cubes, for how low something flying over it may go. */
	private readonly cubes: StreetCubes;

	/** Made once its cubes are packed (off the page, in `cubes.ts`). */
	static create = async (parts: Omit<StreetSetProps, 'cubes'>) =>
		new StreetSet({ ...parts, cubes: await streetCubes() });

	constructor(private readonly props: StreetSetProps) {
		const { scene, shaders, cubes } = props;
		this.steadyLight = props.settings.reducedMotion;
		this.cubes = cubes;
		this.skin = new LatticeSkin({
			scene,
			shaders,
			voxelManager: new VoxelManager({ engine: scene.surface.engine }),
			cells: cubes.street,
			accent: ANGRY,
			calm: CALM,
			name: 'street',
			shader: 'town',
			sway: 4
		});
		this.approach = new LatticeSkin({
			scene,
			shaders,
			voxelManager: new VoxelManager({ engine: scene.surface.engine }),
			cells: cubes.approach,
			accent: ANGRY,
			calm: CALM,
			name: 'approach',
			shader: 'town',
			sway: 0
		});
		// nothing of the street's story reaches it: told once where the line runs
		this.approach.setMarks([0, 0, -1, -1], [-1, -1, -1, -1], this.line);
		this.approach.setActive(false);
		this.passengers = new FigureSwarm({
			scene,
			shaders,
			name: 'passengers',
			figures: passengerFigures(),
			stances: posedStances(PASSENGERS, STREET_FRAME, 0),
			accent: ANGRY,
			calm: CALM
		});
		this.crowd = new FigureSwarm({
			scene,
			shaders,
			name: 'crowd',
			figures: this.folk.figures,
			stances: this.folk.stances(),
			accent: ANGRY,
			calm: CALM
		});
		this.disposable.add(this.crowd);
		this.regulars = new FigureSwarm({
			scene,
			shaders,
			name: 'regulars',
			figures: this.regularFigures,
			stances: posedStances(PEOPLE, STREET_FRAME, 0),
			accent: ANGRY,
			calm: CALM
		});
		this.disposable.add(this.regulars);
		this.chasers = new FigureSwarm({
			scene,
			shaders,
			name: 'chasers',
			figures: this.chaserFigures,
			stances: this.chaserStances(),
			accent: ANGRY,
			calm: CALM
		});
		this.chasers.skin.setActive(false);
		this.disposable.add(this.chasers);
		this.life = new MoverSwarm({
			scene,
			shaders,
			name: 'street-life',
			movers: [...this.flyers, ...birds(), ...critters()],
			accent: ANGRY,
			calm: CALM
		});
		this.disposable.add(this.life);
		this.moments = new MoverSwarm({
			scene,
			shaders,
			name: 'street-moments',
			movers: this.momentMovers.map((m) => m.mover),
			accent: ANGRY,
			calm: CALM
		});
		this.disposable.add(this.moments);
		this.plunge = new MoverSwarm({
			scene,
			shaders,
			name: 'street-plunge',
			movers: this.stageList.map((s) => s.mover),
			accent: ANGRY,
			calm: CALM
		});
		this.disposable.add(this.plunge);
		this.adverts = new Holograms({
			scene,
			shaders,
			name: 'street-holograms',
			holograms: this.streetAds
		});
		this.disposable.add(this.adverts);
		this.screens = new Screens({
			scene,
			shaders,
			name: 'street-screens',
			screens: this.wallScreens
		});
		this.disposable.add(this.screens);
		this.vents = ALLEYS.filter((a) => a !== DARK).map((alley, i) => {
			const vent = new SteamPlume({
				scene,
				shaders,
				name: `alley-steam-${i}`,
				options: {
					...ventOf(alley),
					puffs: 14,
					life: 3.6,
					rise: 5,
					size: 2,
					strength: 0.22
				}
			});
			this.disposable.add(vent);
			return vent;
		});
		this.cars = new MoverSwarm({
			scene,
			shaders,
			name: 'town-cars',
			movers: townCars(),
			accent: ANGRY,
			calm: CALM
		});
		this.cars.skin.setActive(false);
		this.cars.skin.setMarks([0, 0, -1, -1], [-1, -1, -1, -1], this.line);
		this.passengers.skin.setMarks([0, 0, -1, -1], [-1, -1, -1, -1], this.line);
		this.glass = new PaneGlass({
			scene,
			shaders,
			name: 'train-glass',
			count: this.panes.length
		});
		this.doorGlass = new PaneGlass({ scene, shaders, name: 'arcade-glass', count: 2 });
		this.disposable.add(this.doorGlass);
		this.debris = new FallDebris({ scene, shaders, capacity: 260 });
		this.disposable.add(this.debris);
		this.holograms = new Holograms({
			scene,
			shaders,
			name: 'town-holograms',
			holograms: this.townAds
		});
		this.holograms.setActive(false);
		this.disposable.add(this.holograms);
		this.disposable.add(this.passengers);
		this.disposable.add(this.cars);
		this.disposable.add(this.glass);
		this.steam = new SteamPlume({
			scene,
			shaders,
			name: 'stall-steam',
			options: { ...STALL_STEAM, puffs: 46, life: 4.5, rise: 11, size: 2.6, strength: 0.42 }
		});
		this.crema = new SteamPlume({
			scene,
			shaders,
			name: 'cafe-steam',
			options: { ...CAFE_STEAM, puffs: 30, life: 3, rise: 3.6, size: 1.5, strength: 0.34 }
		});
		this.disposable.add(this.crema);
		this.cups = CUP_STEAM.map((cup, i) => {
			const wisp = new SteamPlume({
				scene,
				shaders,
				name: `cup-steam-${i}`,
				options: { ...cup, puffs: 22, life: 2.6, rise: 2.8, size: 0.95, strength: 0.24 }
			});
			this.disposable.add(wisp);
			return wisp;
		});
		this.whiffPlume = new SteamPlume({
			scene,
			shaders,
			name: 'whiff-steam',
			options: whiffOptions([0, 0, 0], this.steadyLight)
		});
		this.whiffPlume.setActive(false);
		this.disposable.add(this.whiffPlume);
		this.neon = new NeonSigns({
			scene,
			shaders,
			name: 'street-signs',
			signs: SIGNS,
			font: { family: 'Noto Sans JP Signs', url: '/fonts/noto-sans-jp-subset.woff2' }
		});
		this.disposable.add(this.neon);
		// the welcome billboard's lamps, small, shining up its face
		this.welcomeBeams = WELCOME_LAMPS.map((_, i) => {
			const beam = new Beam({
				scene,
				shaders,
				name: `street-welcome-${i}`,
				tint: [1, 0.86, 0.6]
			});
			this.disposable.add(beam);
			return beam;
		});
		this.rift = new RiftDisc({ scene, shaders, at: riftAt() });
		this.throat = new Throat({ scene, shaders });
		this.disposable.add(this.throat);
		if (this.steadyLight) this.skin.holdStill();
		this.disposable.add(this.skin);
		this.disposable.add(this.approach);
		this.disposable.add(this.steam);
		this.disposable.add(this.rift);
	}

	/** The street's cubes as drawn (not the way in, which is drawn only on the way). */
	solids = () => [this.cubes.street];

	/** Its skins, turned, built and undone with the city's. */
	skins = (): LatticeSkin[] => [
		this.skin,
		this.approach,
		this.passengers.skin,
		this.cars.skin,
		this.crowd.skin,
		this.regulars.skin,
		this.chasers.skin,
		this.life.skin,
		this.moments.skin,
		this.plunge.skin
	];

	private showApproach = () => {
		const on = this.shown && ON_THE_WAY.includes(this.at);
		this.approach.setActive(on);
		this.cars.skin.setActive(on);
		this.holograms.setActive(on);
	};

	/** How far into the world's build it is, for what the page places itself (the glass). */
	private building: number | undefined;
	private builtRound: Vec3Tuple = [0, 0, 0];

	build = (elapsed: number | undefined, focus: Vec3Tuple) => {
		this.building = elapsed;
		this.builtRound = focus;
	};

	/** Seconds since the world's build reached `at` (negative: not yet; endless once built). */
	private sinceBuilt = (at: Vec3Tuple) =>
		this.building === undefined
			? Infinity
			: this.building - builtAt(this.builtRound, at) - BUILD.pop;

	/** The screens: coming on as they are built, then all turning to you once the street stares. */
	private watchScreens = (
		dt: number,
		tick: (clock: number | undefined) => number | undefined
	) => {
		const staring = WATCHING.includes(this.at ?? '') || this.alive !== undefined;
		this.onYou = staring ? (tick(this.onYou) ?? 0) : undefined;
		this.screens.set((i) => {
			const { at } = this.wallScreens[i];
			const lit = ignite(this.sinceBuilt(at), this.steadyLight);
			const on = this.fallen(at) ? 0 : lit.high;
			return screenState(i, on, this.onYou, this.alive, this.steadyLight);
		});
		this.screens.update(dt);
	};

	/** The arcade's doors, as far shut as they are; nothing once their stretch has fallen. */
	private slideDoors = (dt: number) => {
		const built =
			this.building === undefined
				? undefined
				: { elapsed: this.building, focus: this.builtRound };
		const gone = this.fallen(STREET_FRAME.at([0, FLOOR + ARCADE.door.high / 2, ARCADE.s]));
		this.doorGlass.place(arcadeDoors(gone ? 0 : this.shut, built, this.doorData));
		this.doorGlass.update(dt);
	};

	/** How lit you are by the tunnel's lamps, riding through it (none otherwise). */
	private tunnelLight = () => {
		const { run, offset } = this.train;
		return run === 'riding' && offset !== undefined
			? tunnelLightAt(offset, this.time)
			: undefined;
	};

	/** The clock those who stay put shift by: stopped when less motion is asked for. */
	private idle = () => (this.steadyLight ? 0 : this.time);

	/** The people aboard while it is your train, and the glass in its windows while it is whole. */
	private ride = (dt: number) => {
		const { run, offset } = this.train;
		const yours = run === 'riding' || run === 'standing' || run === 'departing';
		this.passengers.skin.setActive(this.shown && yours);
		this.glass.setActive(this.shown && run !== 'wrecking' && offset !== undefined);
		// the town and its cars are laid down ahead of you as you ride into them
		const front =
			run === 'riding' && offset !== undefined ? CARRIAGE[0] + offset - STOP : undefined;
		this.approach.setFront(front);
		this.cars.skin.setFront(front);
		this.passengers.skin.setTrain(offset === undefined ? undefined : -offset);
		const light = this.tunnelLight();
		this.passengers.skin.setTunnel(light);
		this.glass.place(
			paneMatrices(this.panes, offset, this.building, this.train.doors, this.paneData),
			light === undefined ? 1 : 0.06 + 1.6 * light
		);
		const rocking = run === 'riding' && !this.steadyLight ? rockAt(this.train.clock).side : 0;
		this.passengers.update(
			dt,
			passengerStances(STREET_FRAME, this.idle(), rocking / ROCK.side)
		);
		this.glass.update(dt);
		this.cars.update(dt);
		this.holograms.power((i) => sinceLaid(this.townAds[i], front), this.steadyLight);
		this.holograms.update(dt);
	};

	/** While you ride in: how far the city has got, to be watched from here. */
	staging = () =>
		this.at === 'ride'
			? {
					focus: RIDE_STAGE.focus,
					shape: RIDE_STAGE.shape,
					elapsed: Math.max(0, this.train.clock - RIDE_STAGE.from),
					beside: sinceBridge(rideAt(this.train.clock))
				}
			: undefined;

	air = () => {
		const { run, offset } = this.train;
		if (run !== 'riding' || offset === undefined) return undefined;
		// thick again once in the tunnel, where the change cannot be seen
		return CARRIAGE[0] + offset - STOP > LINE.tunnel ? RIDE_AIR : undefined;
	};

	/** Seconds since what is in the dark alley was last heard. */
	private unheard: number = LURK.again;

	/** Whether it makes itself heard this frame: you are on the street, by its mouth. */
	lurking = (delta: number) => {
		this.unheard += delta;
		const on = this.shown && this.train.run !== 'riding' && Math.abs(this.aside) <= HALF;
		if (!on || !lurks(this.along, this.unheard)) return false;
		this.unheard = 0;
		return true;
	};

	/** Thinner banks too while you ride in the open. */
	banks = () => (this.air() === undefined ? undefined : RIDE_BANKS);

	setActive = (active: boolean) => {
		this.shown = active;
		this.showApproach();
		this.skin.setActive(active);
		this.crowd.skin.setActive(active);
		this.regulars.skin.setActive(active);
		this.chasers.skin.setActive(active && this.pack.running);
		this.life.skin.setActive(active);
		this.adverts.setActive(active);
		this.screens.setActive(active);
		for (const vent of this.vents) vent.setActive(active);
		this.neon.setActive(active);
		this.rift.setActive(active);
		this.throat.setActive(active);
		this.steam.setActive(active);
		this.crema.setActive(active);
		for (const cup of this.cups) cup.setActive(active);
		this.doorGlass.setActive(active);
	};

	/** The opening is at `beat`: its doors shut, its camera turns, its signs change, as by then. */
	beat = (beat: string | undefined) => {
		this.pack.loose();
		this.at = beat;
		this.stared = WATCHING.includes(beat ?? '') ? (this.stared ?? 0) : undefined;
		this.showApproach();
		this.train.beat(beat);
		this.marks = marksAt(beat);
		// a world built late, or a fresh visit: as it is by now, with nothing to watch happen
		if (!this.marks.watched) this.watched = 0;
		this.wake();
	};

	/** Calm, turning or angry: the city follows it too (the opening over, the street has gone). */
	mood = (mood: Mood) => {
		this.turned = mood;
		this.wake();
	};

	/** The turned as processes, as they are now. */
	/**
	 * The chase's moments, on the wall's clock (never slowed): which is playing, its movers drawn
	 * from where it began, the rest hidden.
	 */
	spectate = (wall: number) => {
		const clock = this.momentClock;
		if (clock.beat !== this.at) [clock.beat, clock.seconds, this.engaged] = [this.at, 0, 0];
		clock.seconds += wall;
		// never over a fight: whatever would play while one is on is left unplayed
		this.moment = this.shown && !this.engaged ? spectacleAt(this.at, clock.seconds) : undefined;
		this.burst(clock.seconds);
		const on = this.moment;
		const index = on ? SPECTACLES.indexOf(on.spectacle) : -1;
		this.moments.skin.setActive(!!on);
		if (!on) return;
		this.moments.seek(on.t);
		const playing = new Set(
			this.momentMovers.filter((m) => m.index === index).map((m) => m.mover)
		);
		this.moments.update(0, (mover) => !playing.has(mover));
	};

	/** The fall's platforms and portals, as they are `t` seconds into the beat `fall`: those not yet or no longer there hidden. */
	private plunging = () => {
		const t = this.falling;
		const on = this.shown && t !== undefined;
		this.plunge.skin.setActive(on);
		if (!on) return;
		this.plunge.seek(t);
		const gone = new Set(
			this.stageList
				.filter((s) => {
					if (t < s.from || t > s.to) return true;
					return s.kind === 'portal' && (friendlyAt(s.part, t)?.open ?? 0) < 0.2;
				})
				.map((s) => s.mover)
		);
		this.plunge.update(0, (mover) => gone.has(mover));
	};

	/** Which mouths have broken out, `seconds` into this beat (whole at once under reduced motion). */
	private burst = (seconds: number) => {
		const [mouth, ago] = burstAt(({ beat, after }) => {
			if (beat === this.at) return seconds - after;
			return since(beat, this.at, this.turned) === undefined ? undefined : LONG_AGO;
		});
		this.skin.setBurst(mouth, this.steadyLight ? LONG_AGO : ago);
	};

	/**
	 * The mouth breaking out, before any other moment, or the moment playing: where the eyes would
	 * go for it, and how long it has left (none: neither is).
	 */
	sight = () => {
		const maw = this.shown ? mouthSeen(this.at, this.momentClock.seconds) : undefined;
		if (maw) {
			const [u, y, s] = maw.at;
			return { at: streetPoint(s, u, y), left: maw.left, t: maw.t };
		}
		// off the wrecked car's end: look back at it going
		const { left, slid } = this.train;
		if (left !== undefined && left < LOOK_BACK)
			return {
				at: streetPoint(RAIL.s, WRECK.pivot + slid[0] - 6, TRAIN_FLOOR + slid[1] + 3),
				left: LOOK_BACK - left,
				t: left
			};
		// the first legs run with the eyes ahead: what happens is seen, but the head is not flicked to it
		const on = STEADY_LEGS.includes(this.at ?? '') ? undefined : this.moment;
		return (
			on && { at: focusOf(on.spectacle, on.t), left: on.spectacle.seconds - on.t, t: on.t }
		);
	};

	/** How much of your signal is lost (0 to 1): the picture tears the more. */
	strain = (lost: number) => void (this.strained = lost);
	private strained = 0;

	/** You land on the falling car's roof: it gives way, and the car slides back. */
	board = () => this.train.board();

	/** You leap off the wrecked car's back end: the eyes look back at it (`sight`). */
	leaveCar = () => this.train.leave();

	husks = (list: readonly Husk[]) => {
		for (const { slot, pid } of list) {
			const was = this.husked.get(slot);
			if (isChaser(slot) && this.husked.size && was?.pid !== pid) this.pack.spawn(slot);
		}
		this.husked = new Map(list.map((h) => [h.slot, h]));
	};

	/**
	 * A kill, the same for a shot and a blow (`kill.ts`): the arm winds up, the hit lands at the
	 * end of `windup` (the beam leaves, or the fist throws it back), and what was hit digitises
	 * and drops out over the `after`.
	 */
	private kill = (slot: number, verb: 'zap' | 'punch') => {
		const pid = this.husked.get(slot)?.pid;
		// a volley goes off a little apart, each hit later than the one before
		const apart = verb === 'zap' && this.volley < VOLLEY_MOST ? this.volley++ * VOLLEY : 0;
		this.kills.set(slot, { age: -apart, pid });
		this.landing.push({
			wait: KILL.windup + apart,
			run: () => {
				if (verb === 'punch') return this.pack.throw(slot);
				this.pack.stop(slot);
				const to = this.bodies.get(slot);
				if (to) this.beams.push({ to, wait: 0, left: BEAM, id: ++this.shots });
				if (isChaser(slot)) this.pack.push();
			}
		});
	};

	/** The deck's shots while they last: where each lands, and which it is (for the visor). */
	shot = (): { at: Vec3Tuple; id: number }[] =>
		this.beams.filter((b) => b.wait <= 0).map((b) => ({ at: b.to, id: b.id }));

	/** Those that may be killed, each where it is drawn: the nearest first, the pack before the rest. */
	targets = (): { pid: number; slot: number; at: Vec3Tuple }[] => {
		const far = ([x, y, z]: Vec3Tuple) =>
			Math.hypot(x - this.eye[0], y - this.eye[1], z - this.eye[2]);
		return [...this.husked.values()]
			.flatMap((h) => {
				const at = this.bodies.get(h.slot);
				return h.state === 'running' && at ? [{ pid: h.pid, slot: h.slot, at }] : [];
			})
			.sort(
				(a, b) =>
					Number(isChaser(b.slot)) - Number(isChaser(a.slot)) || far(a.at) - far(b.at)
			);
	};

	/** A person's stance as its process has it: gone while dead, torn as it comes and goes. */
	private process = (stance: Stance, slot: number): Stance => {
		const husk = this.husked.get(slot);
		const gone = this.husked.size > 0 && !husk;
		const hidden = stance.hidden || gone;
		if (hidden) this.bodies.delete(slot);
		else this.bodies.set(slot, [stance.at[0], stance.at[1] + EYES * 0.7, stance.at[2]]);
		const kill = this.kills.get(slot);
		if (kill && (!husk || husk.pid !== kill.pid || kill.age > KILL_SECONDS))
			this.kills.delete(slot);
		if (!husk || husk.state === 'running') return { ...stance, hidden };
		// hit: whole through the windup and the release, then digitised and dropped out of the picture
		const age = kill?.age ?? KILL_SECONDS;
		if (age < KILL.windup + KILL.release) return { ...stance, hidden };
		const digital = this.steadyLight ? 1 : digitalAt(age);
		return { ...stance, hidden: hidden || digital >= 1, digital, glitch: 1 };
	};

	/** Something done in the opening: caught in the chase; in the fall, an attack dodged or landed. */
	acted = ({ verb, thing, detail }: { verb: string; thing: string; detail?: number }) => {
		if (FIGHT_DEEDS.includes(verb)) this.engaged++;
		if (verb === 'over') this.engaged = Math.max(0, this.engaged - 1);
		// a bowl or a cup in your hands: the steam rises past your eyes
		if (verb === 'eat' || verb === 'drink') return this.whiff.fire();
		// caught in the chase: they have you, or the snow globe has them
		if (verb === 'strike') return thing === 'globe' ? this.pack.hold() : this.pack.take();
		// a fight: one of them pounces, or rushes into your reach (struck, it is thrown back), or
		// they all come at once; over, any still coming goes back among the rest
		if (verb === 'pounce' && detail !== undefined) return this.pack.pounce(detail);
		if (verb === 'rush' && detail !== undefined) return this.pack.rush(detail);
		if (verb === 'slide' && detail !== undefined) return this.pack.slide(detail);
		if (verb === 'punch' && detail !== undefined) return this.kill(detail, verb);
		if (verb === 'swarm') return this.pack.take();
		// one in your way: the deed names the way it stands in
		if (verb === 'block' && detail !== undefined) {
			const block = blockOf(thing);
			return block && this.pack.block(detail, block.spot);
		}
		if (verb === 'over') {
			if (thing === 'swarm') return this.pack.loose();
			return detail === undefined ? undefined : this.pack.land(detail);
		}
		if (verb === 'zap' && detail !== undefined) return this.kill(detail, verb);
		if (
			(verb === 'dodge' || verb === 'hit') &&
			detail !== undefined &&
			this.falling !== undefined
		)
			this.outcomes[detail] = { how: verb, at: this.falling };
	};

	/**
	 * Each clock as it should be by now: one already running keeps its own pace; one that began
	 * before this world heard of it is long done; a fresh visit stops them all.
	 */
	private wake = () => {
		// clocks set by a beat run on at their own pace; ones set only by the mood (no beat yet,
		// or the opening over) are whatever the mood says
		const keep = this.paced && this.at !== undefined;
		this.paced = this.at !== undefined;
		const clock = (now: number | undefined, from: string) => {
			const by = since(from, this.at, this.turned);
			return by === undefined ? undefined : keep ? (now ?? by) : by;
		};
		this.alive = clock(this.alive, 'seen');
		this.falls = STRETCHES.map((stretch, i) => clock(this.falls[i], stretch.at));
		this.shutter = clock(this.shutter, 'cliff');
		this.span = clock(this.span, 'chase6');
		this.pit = clock(this.pit, 'chase5');
		this.ledge = clock(this.ledge, 'chase7');
		this.turning = clock(this.turning, 'turned');
		this.falling = clock(this.falling, 'fall');
		this.opened = clock(this.opened, 'through');
		if (this.falling === undefined) this.outcomes = [];
	};

	/**
	 * What the city is doing to you now: in the fall, whichever attack is coming (the lash reaching for you, or the slab or
	 * the block thrown), as `attackAt` has it.
	 */
	private attacks = () => {
		let lash: { clock: number; by: number[] } | undefined;
		let hurl: { by: number[]; spin: number; size: number } | undefined;
		const t = this.falling;
		if (t === undefined) return { lash, hurl };
		QUICK.forEach((quick, i) => {
			const outcome = this.outcomes[i];
			const { at, spin, shown } = attackAt(i, t, outcome);
			if (!shown) return;
			if (quick.attack === 'lash') {
				// its tip comes at you; it uncoils slowly as it comes, then whips and goes back in
				const tip = streetPoint(LASH.to[2], LASH.to[0], LASH.to[1]);
				const end = outcome?.at;
				const clock = end === undefined ? (t - quick.at) * 0.3 : 1.2 + (t - end) * 2;
				lash = { clock, by: [at[0] - tip[0], at[1] - tip[1], at[2] - tip[2]] };
			} else hurl = { by: at, spin, size: quick.attack === 'block' ? 2.6 : 1 };
		});
		return { lash, hurl };
	};

	/**
	 * The fall's stream: the swirl round you (its motion frozen under reduced motion) and
	 * the city's bodies falling with you; nothing outside the fall.
	 */
	private fallStream = () => {
		const t = this.falling;
		if (t === undefined) return this.debris.place([]);
		const frozen = this.steadyLight ? (legAt(t)?.from ?? 0) : t;
		this.debris.place([
			...fallingDebris(t, frozen),
			...fallingBodies(t),
			...attackCompanions(t)
		]);
	};

	/** Its lamps, as they are now, round the eyes. */
	private light = () => {
		const eye = streetPoint(this.along, this.aside, FLOOR + 8);
		const lamps = lightsAt({
			time: this.time,
			eye,
			train: this.train.offset,
			passing: flyingLights(this.flyers, this.time, eye),
			steady: this.steadyLight
		});
		const dim = this.air() === undefined ? STREET_DIM : RIDE_DIM;
		this.skin.setLamps(lamps, dim);
		this.crowd.skin.setLamps(lamps, dim);
		this.regulars.skin.setLamps(lamps, dim);
		this.chasers.skin.setLamps(lamps, dim);
		this.life.skin.setLamps(lamps, dim);
	};

	/**
	 * Once the city has woken the street empties of animals and machines, each in their own
	 * moment. Its people stay, to turn on you.
	 */
	private gone = (seed: number) => this.alive !== undefined && this.alive > seed * EMPTIES;

	/** Whether someone is not to be drawn: their ground has fallen, or the opening is over. */
	private left = (seed: number, at: Vec3Tuple) =>
		this.at === undefined ? this.gone(seed) : this.fallen(at);

	private walkerGone = (w: Walker) =>
		w.kind === 'person'
			? this.left(w.seed, streetPoint(w.s, w.u, FLOOR + 1))
			: this.gone(w.seed);

	/** A person's stance, as far as the change has got with them. */
	private changed = (stance: Stance, figure: Figure, seed: number, reach = 0): Stance => {
		if (!WATCHING.includes(this.at ?? '')) return stance;
		const { turn, glitch } = turnedAt(seed, this.turning, this.steadyLight);
		const jolt =
			!this.steadyLight && TWITCHING.includes(this.at!) ? twitch(seed, this.time) : 0;
		return {
			...stance,
			angles: writhe(figure, stance.angles, this.idle(), seed, reach),
			turn,
			glitch: Math.max(glitch, jolt)
		};
	};

	private crowdStances = () => {
		const stances = this.folk.stances(this.walkerGone);
		let person = 0;
		return stances.map((stance, i) => {
			const w = this.folk.walkers[i];
			return w?.kind === 'person'
				? this.process(
						this.changed(stance, this.folk.figures[i], w.seed, w.speed > 1 ? 1 : 0),
						HUSKS.chasers + person++
					)
				: stance;
		});
	};

	private regularStances = () => {
		const k = this.stared === undefined ? 0 : Math.min(1, this.stared / STARING);
		return posedStances(PEOPLE, STREET_FRAME, this.idle()).map((stance, i) => {
			const person = PEOPLE[i];
			const turned = k ? watching(person, stance, [this.eye[0], this.eye[2]], k) : stance;
			return this.process(
				{
					...this.changed(turned, this.regularFigures[i], person.look.seed),
					hidden: this.left(person.look.seed, [stance.at[0], FLOOR + 1, stance.at[2]])
				},
				HUSKS.chasers + HUSKS.walkers + i
			);
		});
	};

	private chaserStances = (): Stance[] =>
		this.pack.chasers().map((chaser, i) => {
			if (!chaser) {
				this.bodies.delete(i);
				return { at: [0, 0, 0], facing: [1, 0], hidden: true, turn: 1 };
			}
			const look = this.chaserLooks[i];
			const { angles, lift } = personStance(look, {
				walked: chaser.walked,
				speed: PACK.speed,
				time: this.time,
				glance: 0
			});
			return this.process(
				{
					at: chaser.at,
					facing: chaser.facing,
					lift,
					angles: writhe(this.chaserFigures[i], angles, this.time, look.seed, 1),
					turn: 1,
					glitch: this.steadyLight ? 0 : chaser.glitch
				},
				i
			);
		});

	/** Your steps kept for those behind you, and they after you. */
	private chase = (dt: number) => {
		const chased = CHASED.includes(this.at ?? '');
		this.chasers.skin.setActive(this.shown && chased);
		if (!chased) return this.pack.reset();
		const feet: Vec3Tuple = [this.eye[0], this.eye[1] - EYES, this.eye[2]];
		if (!this.pack.running) {
			// from the start, out of FOUR NINES at your back
			const behind = streetPoint(this.along + OUT_OF_ARCADE, this.aside, feet[1]);
			this.pack.start(feet, this.at === LEGS[0].id ? behind : undefined);
		}
		// the further on, the harder they press
		const leg = LEGS.findIndex((l) => l.id === this.at);
		this.pack.press(leg < 0 ? 0 : leg / (LEGS.length - 1));
		this.pack.see(feet);
		this.perch(feet);
		this.pack.step(dt);
		this.chasers.update(dt, this.chaserStances());
	};

	/** The one pouncing on you, about its middle (nothing: none is). */
	pouncer = (): Vec3Tuple | undefined => {
		const at = this.pack.pouncer();
		return at && [at[0], at[1] + EYES * 0.8, at[2]];
	};

	/** Whether leg 3's husk has been put on its ledge yet. */
	private perched = false;

	/**
	 * Leg 3's alley: one of the pack waits crouched on a ledge over the way, and as you pass under
	 * it, it drops in behind you.
	 */
	private perch = (feet: Vec3Tuple) => {
		if (this.at !== 'chase3') return void (this.perched = false);
		const slot = PACK.many - 1;
		if (!this.perched) {
			this.pack.perch(slot, streetPoint(ALLEY_LEDGE.s, ALLEY_LEDGE.u, ALLEY_LEDGE.y));
			this.perched = true;
		}
		const [u, , s] = gridOf(feet);
		const under = Math.abs(u - ALLEY_LEDGE.u) < ALLEY_LEDGE.near && Math.abs(s - ALLEY.s) < 3;
		if (under && this.pack.perched(slot)) this.pack.drop(slot);
	};

	/** The first of those after you, about its middle (nothing: none are). */
	chaser = (): Vec3Tuple | undefined => {
		const at = this.pack.head();
		return at && [at[0], at[1] + EYES * 0.8, at[2]];
	};

	/**
	 * The shutter's clock as the shader has it: its own while it gives way, held at `SHUTTER.cap`
	 * while you wait to go in, then the fall's, so the building waits for you to run the alley.
	 */
	private shutterMark = (): number | undefined => {
		if (this.shutter === undefined) return undefined;
		if (this.falling !== undefined) return SHUTTER.cap + this.falling;
		return Math.min(this.shutter, SHUTTER.cap);
	};

	/** No sky in the fall: only the dark behind the maw and what falls with you. */
	noSky = () => this.shown && this.falling !== undefined;

	/** Where the eyes are, in the world. */
	seenFrom = (eye: Vec3Tuple, target?: Vec3Tuple) => {
		this.eye = eye;
		if (target) this.pack.watch(eye, target);
		const [x, , z] = eye;
		const [ox, oz, ax, az] = this.line;
		this.along = (x - ox) * ax + (z - oz) * az;
		this.aside = (x - ox) * -az + (z - oz) * ax;
	};

	/** No rain inside: the train, the row's buildings, under the shopping street's glass (else the arcade's). */
	roof = () => {
		if (!this.shown) return undefined;
		// nor inside the train while you are on it
		const { run, offset } = this.train;
		if (
			(run === 'riding' || run === 'standing') &&
			offset !== undefined &&
			ON_THE_WAY.includes(this.at)
		)
			return this.trainRoof(offset);
		const [u, , s] = gridOf(this.eye);
		if (inRow(u, s)) return rowRoof();
		return this.aside < QUARTER.u1 ? shotengaiRoof() : undefined;
	};

	/** The train's own roof, carried to `offset` along the line and turned with it. */
	private trainRoof = (offset: number) => {
		const [u, , s] = onLine([offset, 0, RAIL.s]);
		const [x, , z] = streetPoint(s, u, 0);
		const [du, , ds] = turnedBy([1, 0, 0], bendAt(offset).heading);
		const [ax, az] = AXIS;
		return {
			at: [x, z] as [number, number],
			axis: [-az * du + ax * ds, ax * du + az * ds] as [number, number],
			along: TRAIN_LENGTH / 2,
			across: TRAIN.half,
			// over the roof by a streak's length, so none pokes through it
			top: TRAIN_FLOOR + TRAIN.high + 2
		};
	};

	/** Where no sea is drawn under it: the street stands over the dark (a ledge all along). */
	hole = () => (this.shown ? hole() : undefined);

	update = (dt: number) => {
		this.time += dt;
		const ease = (now: number, on: boolean) =>
			on ? Math.min(1, now + dt / MARKING) : Math.max(0, now - dt / MARKING);
		this.shut = ease(this.shut, doorsShut(this.at, this.along));
		this.watched = ease(this.watched, this.marks.watched);
		const tick = (clock: number | undefined) => (clock === undefined ? undefined : clock + dt);
		this.alive = tick(this.alive);
		this.falls = this.falls.map(tick);
		this.shutter = tick(this.shutter);
		this.span = tick(this.span);
		this.pit = tick(this.pit);
		this.ledge = tick(this.ledge);
		this.falling = tick(this.falling);
		this.opened = tick(this.opened);
		this.stared = tick(this.stared);
		this.turning = tick(this.turning);
		this.train.step(dt);
		this.skin.setMarks(
			[this.shut, this.watched, this.alive ?? -1, this.shutterMark() ?? -1],
			// the first stretch falls on the city's own clock; the shader is told the rest
			this.falls.slice(1).map((f) => f ?? -1),
			this.line
		);
		this.fallStream();
		this.plunging();
		const { lash, hurl } = this.attacks();
		this.skin.setStrike(lash, hurl, this.train.doors);
		this.slideDoors(dt);
		const open = riftOpen(this.opened);
		this.skin.setRift(open, riftAt(), riftForm(open) * 1.4);
		this.regulars.skin.setRift(open, riftAt(), riftForm(open) * 1.4);
		this.chasers.skin.setRift(open, riftAt(), riftForm(open) * 1.4);
		this.rift.update(dt, open);
		this.throat.update(this.steadyLight ? 0 : dt, this.shutterMark());
		// carried along `u`; the cube's own x axis (which the shader carries it on) runs the other way
		const offset = this.train.offset;
		this.skin.setTrain(offset === undefined ? undefined : -offset);
		// riding in through the tunnel: its lamps flash by
		this.skin.setTunnel(this.tunnelLight());
		this.skin.setWreck(
			this.span === undefined ? -1 : this.span - SPAN.after,
			this.train.tilt,
			[WRECK.pivot, TRAIN_FLOOR],
			this.train.slid,
			this.train.broke
		);
		this.skin.setPit(this.pit, this.ledge);
		this.light();
		// the city breaking tears the picture; the more of your signal it has, the more
		const tearing = tearOf(!this.steadyLight && this.alive !== undefined, this.strained);
		this.skin.setTear(tearing);
		for (const { skin } of [this.crowd, this.regulars, this.chasers, this.life])
			skin.setTear(tearing);
		for (const { skin } of [this.crowd, this.regulars, this.chasers, this.life])
			skin.setMarks(
				[this.shut, this.watched, this.alive ?? -1, this.shutterMark() ?? -1],
				this.falls.slice(1).map((f) => f ?? -1),
				this.line
			);
		this.folk.watch(
			WATCHING.includes(this.at ?? '')
				? { s: this.along, u: this.aside, lunge: CHASED.includes(this.at!) }
				: undefined
		);
		this.folk.step(dt);
		this.regulars.update(dt, this.regularStances());
		this.crowd.update(dt, this.crowdStances());
		this.chase(dt);
		this.volley = 0;
		for (const kill of this.kills.values()) kill.age += dt;
		for (const hit of this.landing) if ((hit.wait -= dt) <= 0) hit.run();
		this.landing = this.landing.filter((hit) => hit.wait > 0);
		for (const beam of this.beams)
			if (beam.wait > 0) beam.wait -= dt;
			else beam.left -= dt;
		this.beams = this.beams.filter((b) => b.left > 0);
		// what is up in the air stays; what is on the ground goes with the crowd
		this.life.update(dt, (mover, at) => at[1] < LOW && this.gone(mover.seed));
		// its adverts of light go out once the city has woken
		this.adverts.setActive(this.shown && this.alive === undefined);
		this.adverts.power((i) => this.sinceBuilt(this.streetAds[i].at), this.steadyLight);
		this.adverts.update(dt);
		this.watchScreens(dt, tick);
		for (const vent of this.vents) vent.update(dt);
		this.skin.update(dt);
		this.approach.update(dt);
		this.ride(dt);
		// no steam hangs over ground that has gone
		this.steam.setActive(this.shown && !this.fallen(STALL_STEAM.at));
		this.crema.setActive(this.shown && !this.fallen(CAFE_STEAM.at));
		this.cups.forEach((cup, i) => cup.setActive(this.shown && !this.fallen(CUP_STEAM[i].at)));
		this.steam.update(dt);
		this.crema.update(dt);
		for (const cup of this.cups) cup.update(dt);
		this.whiff.update(dt);
		this.whiffPlume.setActive(this.shown && this.whiff.live);
		if (this.whiff.live) {
			const [x, y, z] = this.eye;
			this.whiffPlume.place([x, y - WHIFF_BELOW, z], this.whiff.thickness);
			this.whiffPlume.update(dt);
		}
		this.neon.update(dt);
		// lit as the sign is: only while you ride in
		const lit = this.shown && this.train.run === 'riding';
		const { climb, radius } = WELCOME_FACE.lamps;
		WELCOME_LAMPS.forEach(([u, y, s], i) =>
			this.welcomeBeams[i].set(
				lit
					? {
							apex: streetPoint(s, u, y),
							tip: streetPoint(s, u, y + climb),
							radius,
							power: 0.35
						}
					: undefined,
				dt
			)
		);
	};

	/**
	 * Its signs, red as far as the change has reached each; while the world is being built,
	 * only those the build has reached.
	 */
	signs = (
		turn: Turn,
		building: { elapsed: number; focus: Vec3Tuple } | undefined
	): HungSign[] => {
		// behind the street in the chase (the quarter, the wrecked train), none are in sight;
		// nor from inside the arcade
		if (BEHIND.has(this.at ?? '') || this.along > ARCADE.s) return [];
		const { run, offset } = this.train;
		const aboard = run === 'riding' || run === 'standing';
		// how far the train is from the station: out past the city, the street is not in sight
		const away = aboard ? (offset ?? STOP) - STOP : 0;
		/** Seconds since the build reached a sign. */
		const since = (sign: (typeof SIGNS)[number]) =>
			building
				? building.elapsed -
					(sign.on === 'train'
						? trainBuiltAt(YOUR_DOOR, sign.at[1])
						: builtAt(building.focus, sign.at)) -
					BUILD.pop
				: Infinity;
		return SIGNS.filter(
			(sign) =>
				since(sign) > 0 &&
				// in the tunnel or out past the city, the street's signs are behind walls
				(sign.on === 'train'
					? aboard
					: sign.on === 'ride'
						? run === 'riding'
						: away < SIGHTED) &&
				// one hung in a stretch of the street that has fallen away has gone with it
				!this.fallen(sign.at)
		).map((sign) => {
			const at: Vec3Tuple = sign.on === 'train' ? this.carried(sign.at, away) : sign.at;
			const hung = { ...sign, at, ...lightOf(sign, this.marks, turn.angerAt(at[0], at[2])) };
			const { glow } = ignite(since(sign), this.steadyLight);
			return glow === 1 ? hung : { ...hung, lit: (hung.lit ?? 1) * glow };
		});
	};

	/** Hang its signs as they are now: those in sight, each facing as it should. */
	hang = (turn: Turn, building: { elapsed: number; focus: Vec3Tuple } | undefined) => {
		const { run, offset } = this.train;
		const heading =
			(run === 'riding' || run === 'standing') && offset !== undefined
				? bendAt(offset - STOP).heading
				: 0;
		this.neon.show(
			this.signs(turn, building).map((sign) => {
				const own = SIGNS.find((s) => s.id === sign.id);
				const turned = own?.faces === 'across' ? -Math.PI / 2 : 0;
				return neonState(sign, own?.on === 'train' ? heading : turned);
			})
		);
	};

	/** A thing in the train, `away` further out along the line than at the station, and round its bend. */
	private carried = (at: Vec3Tuple, away: number): Vec3Tuple => {
		const [x, z, ax, az] = this.line;
		const [dx, dz] = [at[0] - x, at[2] - z];
		const [u, y, s] = onLine([dz * ax - dx * az + away, at[1], dx * ax + dz * az]);
		return streetPoint(s, u, y);
	};

	/**
	 * Whether `at` (in the world) was in a stretch of the street that has fallen (every sign hangs
	 * inside its walls, on a bracket that falls with it), or past the shutter once it has gone.
	 */
	private fallen = (at: Vec3Tuple) => {
		const [x, z, ax, az] = this.line;
		const s = (at[0] - x) * ax + (at[2] - z) * az;
		const u = (at[0] - x) * -az + (at[2] - z) * ax;
		// the shutter, its building and what hangs on its face go once it has given way
		if ((this.shutterMark() ?? -1) > 0.5 && s < CLIFF.near + 1.5) return true;
		// over a hole that has opened in the road
		if (overHole(u, s) && (this.alive ?? -1) > aliveAt(s) + HOLE_SHAPE.after + 0.5) return true;
		return (
			collapses(slabOf(u), slabOf(s)) &&
			STRETCHES.some(
				(stretch, i) => (this.falls[i] ?? -1) > 1 && s >= stretch.foot && s < stretch.top
			)
		);
	};

	dispose = () => this.disposable.dispose();
}
