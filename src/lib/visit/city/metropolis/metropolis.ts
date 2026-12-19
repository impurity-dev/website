/**
 * The city as a place: a megalith for every ward, risen out of a black sea, the sea being the
 * mesh that joins everything. Skyways, pipes and the bridge cross the water high above it,
 * and the water works at the foot of every structure, rubbing against its rock and throwing
 * spray. Each machine is a lit bay set into the west face of its ward's megalith, and the
 * live engine decides what is lit: a dead machine goes dark, a slow one glows, the leader
 * of each group wears a beacon, a skyway goes quiet when either end is gone, and the bridge
 * breaks when it is cut. The camera stands at one ward at a time, low on the water.
 */
import type { Deed } from '#lib/kit/explore';
import { construct, type Make } from '#lib/core/make';
import { Tally } from '#lib/core/tally';
import { Lifecycle } from '#lib/core/lifecycle';
import { buildScenery, scenery, type Scenery } from './scenery';
import { LENS, lensFor } from '#lib/engine/cameras/head';
import type { SceneContext } from '@babylonjs/lite';
import { HUB_ID, type Rgb } from '#lib/content/locations';
import type { Vec3Tuple } from '#lib/engine/shared/math';
import type { Pose } from '#lib/engine/cameras/director';
import type { Spot } from '#lib/engine/effects/spotlights';
import { type ScreenPoint, type View } from '#lib/engine/scene/framing';
import {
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
import type { VoxelFactory } from '#lib/engine/voxels/factory';
import { type Random } from '#lib/engine/voxels/shapes';
import { groundCells, wreckCells } from '#lib/visit/later/world';
import { HARBOUR as HARBOUR_AT, TOLD_BY_ATTACK, aheadOf, droneCells, droneShafts, eyeShaft, toldPhase, waveCells, type Along, type Told } from '#lib/visit/later';
import { TOWNS, townCubes } from '#lib/visit/city/metropolis/wards/towns';
import { rampartCubes } from '#lib/visit/city/metropolis/skyline/rampart';
import { OURS, Turn, type Mood } from '#lib/engine/effects/turn';
import { SystemList, type TickTimer } from '#lib/core/tickable';
import { State, StateMachine } from '#lib/core/state-machine';
import type { Era } from '#lib/engine/scene/realm';
import type { Live } from '#lib/sims/system';
import type { Aim } from '#lib/kit/shell';
import { BUILDINGS as SECTION_BUILDINGS, type WardId } from '#lib/sims/topology';
import { type WatcherSnapshot } from '#lib/kit/watcher';
import { Citadel, CITADEL_STONE } from '#lib/visit/city/metropolis/skyline/citadel';
import type { DoorLight } from './door-light';
import { Atmosphere, HARBOUR_AIR } from './atmosphere';
import { Construction } from './construction';
import { CityRig, CityView } from './cityrig';
import { CityMarkers } from './markers';
import { EyeWatch, TowerHost } from './watch';
import { wardsNear } from './near';
import { Ocean, type Hole } from '#lib/visit/city/metropolis/weather/ocean';
import { BUILT, type BuildShape } from '#lib/engine/effects/build';
import { Portal } from '#lib/engine/scene/portal';
import { BUILDINGS, PLACES, placeOf, STREETS, type Street } from './plan';
import { LatticeSkin } from '#lib/engine/voxels/lattice-skin';
import { CELL } from '#lib/engine/voxels/lattice';
import { Skyline, type PackedCubes } from '#lib/engine/scene/skyline';
import { DOORS, doorMouth, MOUTHS, portalCells } from './portals';
import { pulseCells, pulseHeat, pulsePower, streetCells, wayPower } from '#lib/visit/city/metropolis/wards/streets';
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
import { Beam, type BeamShape } from '#lib/engine/effects/beam';
import { MoverSwarm } from '#lib/engine/voxels/movers';
import type { Avatar } from './avatar';
import type { Cell } from '#lib/engine/voxels/lattice';
import { EYE_HEIGHT, navCells, primeLinks, wayBetween } from './nav';
import { exposure, WATCH_GLOW, WATCH_ROOM, watchedCells, type Exposure } from './exposure';
import type { AttackId } from '#lib/content/attacks';
import { tableOf } from '#lib/core/table';
import { CITY_WAYS, type CityWay } from './nav';
import { distanceAlong, RiseThrottle, riseEvents, rising, risenCells, stepRise, wayTiles, type Rose, type Tile } from './terrain';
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
    acted?(deed: Deed): void;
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

/** What the city is made from. */
export type CityRealmProps = {
    /** The citadel's stone, packed (`buildCitadelVoxels`). */
    stone: { matrices: Float32Array; count: number };
    /** The city's scenery; made here when not handed in. */
    built?: Scenery;
    scene: SceneContext;
    shaders: ShaderLibrary;
    /** The voxel mesh maker of this engine. */
    voxels: VoxelFactory;
    /** Makes the parts this builds for itself; the default calls `new`. */
    make?: Make;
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

class EraMetropolisState extends State<Era, { type: Era }> {
    readonly to = ['necropolis'] as const;
    override on = { necropolis: () => 'necropolis' as const };
}

class EraNecropolisState extends State<Era, { type: Era }> {
    readonly to = ['metropolis'] as const;
    override on = { metropolis: () => 'metropolis' as const };
}

/** Which city stands: the metropolis, or the necropolis it is swapped for. */
class EraMachine extends StateMachine<Era, { type: Era }> {
    constructor() {
        super({ id: 'era', initial: 'metropolis', states: { metropolis: new EraMetropolisState(), necropolis: new EraNecropolisState() } });
    }
}

/** Where the tower's eye is. */
const towerAt = (): Vec3Tuple => {
    const { x, y, z } = towerEye();
    return [x, y, z];
};

export { moved } from './cityrig';
export { NEAR_STREETS, wardsNear } from './near';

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
    protected readonly make: Make;
    readonly id = HUB_ID;
    readonly theme = CITY_THEME;
    readonly ceiling = 260;
    /** The tower's eye is the Watcher's, drawn in front of the tower: the necropolis's, not the metropolis's. */
    private readonly towerHost: TowerHost;
    /** Where the eyes are, shared with the parts that read it. */
    private readonly eyes: CityView;
    /** How far the city is built and undone. */
    private readonly construction: Construction;
    /** The visitor's eyes as the camera. */
    private readonly rigging: CityRig;
    /** What the city offers to be pointed at. */
    private readonly markering: CityMarkers;
    /** The tower's eye and the hold of the hunt. */
    private readonly watching: EyeWatch;
    /** The fog, the lanterns and the searchlights. */
    private readonly atmosphere: Atmosphere;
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
    private readonly standing = new EraMachine();
    /** The five doors. */
    private readonly portals: LatticeSkin;
    /** The light in each door's mouth, in the order of `DOORS`. */
    private readonly mouths: Portal[];
    /** Whether the eyes are under a district's roof. */
    private sheltered = false;
    /** Seen from inside a warp's tunnel: no rain. */
    private dried = false;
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
    private readonly ways: Record<CityWay, { tiles: Tile[]; rise: Float32Array }> = (() => {
        const tiles = wayTiles();
        return tableOf(CITY_WAYS, (id) => ({ tiles: tiles[id], rise: new Float32Array(tiles[id].length) }));
    })();
    private readonly throttle: InstanceType<typeof RiseThrottle>;
    private roses: Rose[] = [];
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
        const still = this.turn.mood === 'calm';
        if (still !== this.afloat) {
            this.afloat = still;
            this.showCalm();
        }
        this.raise();
        // each of the city's holograms comes on as the build reaches where it hangs
        this.holograms.power((i) => this.construction.sinceBuilt(CITY_HOLOGRAMS[i].at));
        this.holograms.update(dt);
        this.cars.update(dt);
        this.boats.update(dt);
        const { vitals: signs } = this.engine;
        this.fleet.step(dt, signs.partitions(), STUCK);
        this.barges.update(dt, this.fleet.hidden(Math.min(ASIDE, signs.deadLetters())));
        this.atmosphere.sweep(dt, still);
    };
    /** How far the world has turned, from the tower out. */
    private readonly turn: InstanceType<typeof Turn>;
    private readonly scene: SceneContext;
    /** The ways between wards, a skin each so one can go dark on its own. */
    private readonly roads: { street: Street; skin: LatticeSkin }[] = [];
    /** The pulses above each way that carries something, a skin each. */
    private readonly streets: { street: Street; pulses: LatticeSkin }[] = [];
    private readonly storm = createStormState();
    private readonly engine: Live;
    /** How lit each section's bay is, as the terminal or the mouse reaches for it. */
    private readonly reach = new Tally();
    private narrow = false;
    private signalled: { from: WardId; to: WardId } | undefined;
    /** The fields of wards too far from the camera to draw. */
    private readonly far = new Set<LatticeSkin>();
    private clock = 0;
    private near = '';
    /** The arrival's staging: how many wards have lit so far (everything, if not staged). */
    private staged: number | undefined;
    private active = false;

    /** The city takes a few seconds to build: this lets the page paint while it does. */
    static readonly create = async (props: Omit<CityRealmProps, 'stone' | 'built'>) => {
        const [stone, built] = await Promise.all([CITADEL_STONE.load(), scenery()]);
        return CityRealm.assemble({ ...props, stone, built });
    };

    /** The city from what was loaded for it (a state's `needs`): nothing is awaited here. */
    static readonly assemble = (props: CityRealmProps & { built: Scenery }) => {
        primeLinks(props.built.links);
        // eslint-disable-next-line no-restricted-syntax -- a create/serve function or static create makes the instance it returns
        return new CityRealm(props);
    };

    constructor(private readonly props: CityRealmProps) {
        super();
        this.make = props.make ?? construct;
        this.throttle = this.make(RiseThrottle);
        this.turn = this.make(Turn, { origin: placeOf('tower').centre });
        this.skyline = this.make(Skyline);
        this.list = this.make(SystemList);
        const { scene, shaders, voxels, random, engine, body, districts, stone, built = buildScenery() } = withDefaults(props, DEFAULTS);
        this.engine = engine;
        if (props.time) this.list.timeWith(props.time);
        this.body = body;
        this.districts = districts;
        this.eyes = this.make(CityView);
        this.construction = this.make(Construction, { districts });
        this.rigging = this.make(CityRig, { body, view: this.eyes });
        this.markering = this.make(CityMarkers, { districts, body, view: this.eyes });
        this.scene = scene;

        this.citadel = this.make(Citadel, { scene, shaders, voxels: stone });
        this.ocean = this.make(Ocean, {
            scene,
            shaders,
            voxelManager: voxels,
            size: SEA.size,
            spacing: SEA.spacing
        });
        this.spray = this.make(SprayEmitter, { scene, shaders });
        this.rain = this.make(RainEmitter, { scene, shaders });
        const lattice = latticeCells();
        this.lattice = this.make(LatticeSkin, {
            scene,
            shaders,
            voxelManager: voxels,
            cells: lattice,
            accent: [1, 0.04, 0.07],
            name: 'city-lattice'
        });
        this.wild = this.make(LatticeSkin, {
            scene,
            shaders,
            voxelManager: voxels,
            cells: built.wild,
            accent: [1, 0.04, 0.07],
            name: 'city-wild',
            sway: 26
        });
        this.colossi = this.make(LatticeSkin, {
            scene,
            shaders,
            voxelManager: voxels,
            cells: built.colossi,
            accent: [1, 0.04, 0.07],
            name: 'city-colossi',
            sway: 40,
            ceiling: COLOSSI.ceiling
        });
        this.portals = this.make(LatticeSkin, {
            scene,
            shaders,
            voxelManager: voxels,
            cells: portalCells(),
            accent: [1, 0.04, 0.07],
            name: 'city-portals',
            sway: 4
        });
        this.mouths = DOORS.map((section) =>
            this.make(Portal, {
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
        this.pods = this.make(LatticeSkin, {
            scene,
            shaders,
            voxelManager: voxels,
            cells: allPodCells(),
            accent: [1, 0.04, 0.07],
            name: 'city-pods',
            shader: 'pods',
            states: POD_SLOTS * 3
        });
        this.podStates.fill(0);
        const owners = Array.from({ length: SLOTS }, (_, slot) => homeOf(slot));
        const start = lotTargets(owners).map((p) => [...p] as Vec3Tuple);
        this.lots = this.make(LatticeSkin, {
            scene,
            shaders,
            voxelManager: voxels,
            cells: allLotCells(start, owners),
            accent: [1, 0.04, 0.07],
            name: 'city-lots',
            sway: 2
        });
        this.causeway = this.make(LatticeSkin, {
            scene,
            shaders,
            voxelManager: voxels,
            cells: Object.values(this.ways).flatMap((w) => w.tiles.map((t) => t.cell)),
            accent: OURS,
            calm: OURS,
            name: 'city-causeway',
            sway: 0,
            room: Object.values(this.ways).reduce((n, w) => n + w.tiles.length, 0)
        });
        this.paths = this.make(LatticeSkin, {
            scene,
            shaders,
            voxelManager: voxels,
            cells: navCells(),
            accent: OURS,
            calm: OURS,
            name: 'city-paths',
            sway: 0
        });
        this.marks = this.make(LatticeSkin, {
            scene,
            shaders,
            voxelManager: voxels,
            cells: [],
            accent: WATCH_GLOW.clear,
            name: 'city-watched',
            sway: 0,
            room: WATCH_ROOM
        });
        this.toldSkin = this.make(LatticeSkin, {
            scene,
            shaders,
            voxelManager: voxels,
            cells: [],
            accent: [1, 0.04, 0.07],
            name: 'city-told',
            sway: 2,
            room: 700
        });
        this.toldBeams = Array.from({ length: 3 }, (_, i) => this.make(Beam, { scene, shaders, name: `city-told-${i}`, tint: [1, 0.1, 0.08] }));
        this.cover = this.make(LatticeSkin, {
            scene,
            shaders,
            voxelManager: voxels,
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
            skin: this.make(LatticeSkin, {
                scene,
                shaders,
                voxelManager: voxels,
                cells: cubes,
                accent: [1, 0.04, 0.07],
                calm: [0.25, 0.85, 1],
                name: `city-town-${name}`,
                shader: 'town',
                sway: 4
            })
        }));
        this.ground = this.make(LatticeSkin, {
            scene,
            shaders,
            voxelManager: voxels,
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
                skin: this.make(LatticeSkin, {
                    scene,
                    shaders,
                    voxelManager: voxels,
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
                pulses: this.make(LatticeSkin, {
                    scene,
                    shaders,
                    voxelManager: voxels,
                    cells: pulseCells(street),
                    accent: [1, 0.04, 0.07],
                    name: `pulse-${street.from}-${street.to}`,
                    sway: 3
                })
            });
        }

        // what goes about: cars on the roads, boats on the water, and the lights over the roofs
        this.cars = this.make(MoverSwarm, {
            make: this.make,
            scene,
            shaders,
            voxels,
            name: 'city-cars',
            movers: roadCars(shown)
        });
        this.boats = this.make(MoverSwarm, {
            make: this.make,
            scene,
            shaders,
            voxels,
            name: 'city-boats',
            movers: boats()
        });
        this.fleet = this.make(BargeFleet, { ways: bargeWays(shown), partitions: PARTITIONS });
        this.barges = this.make(MoverSwarm, {
            make: this.make,
            scene,
            shaders,
            voxels,
            name: 'city-barges',
            movers: this.fleet.movers
        });
        this.watching = this.make(EyeWatch, {
            engine,
            view: this.eyes,
            menaced: [this.lattice, this.wild]
        });
        this.towerHost = this.make(TowerHost, { watch: this.watching });
        this.atmosphere = this.make(Atmosphere, {
            make: this.make,
            scene,
            shaders,
            theme: CITY_THEME,
            turn: this.turn,
            districts,
            towns: this.towns,
            construction: this.construction,
            view: this.eyes
        });

        this.holograms = this.make(Holograms, {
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
            ...this.atmosphere.searchlights,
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
        this.eyes.pose = this.rigging.wanted();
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
        for (const district of districts) for (const packed of district.solids?.() ?? []) this.skyline.addPacked(packed);
        this.registerSystems();
    }

    /** The top of whatever stands under a flier anywhere in the city (`radius` round it). */
    private readonly skyline: InstanceType<typeof Skyline>;

    /** How low something flying at `x, z` may go: over whatever stands within `radius`. */
    air = (x: number, z: number, radius: number) => this.skyline.topAt(x, z, radius);

    get patrol(): Patrol {
        const [x, , z] = PLACES.find((p) => p.id === this.here)!.centre;
        return { centre: [x - 70, 0, z], radius: 120, height: 70, floor: 1 };
    }

    /** Make the street the signal runs along throb brightly, or (with nothing) stop. */
    signal = (way: { from: WardId; to: WardId } | undefined) => {
        this.signalled = way;
    };

    /** Look at a ward from where you stand (the west region is only ever looked at). */
    view = (target: WardId | undefined) => {
        this.eyes.looking = target;
    };

    /** The ward the camera is at. */
    get here(): WardId {
        return this.eyes.here;
    }

    locate = (what: string) => this.markering.locate(what);
    sights = () => this.markering.sights();
    markers = () => this.markering.markers();
    pick = (view: View, at: ScreenPoint) => this.markering.pick(view, at);
    rig = (t: number) => this.rigging.rig(t);
    entry = (from: string) => this.rigging.entry(from);
    exit = (to: string, current: Pose) => this.rigging.exit(to, current);

    readonly firstPerson = true;
    readonly stature = EYE_HEIGHT;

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

    acted = (deed: Deed) => {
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

    /** The city itself: what rises as it is staged (not the districts, nor the far country). */
    private cityProper = () => {
        const others = new Set([this.wild, this.colossi, ...this.districts.flatMap((d) => [...d.skins(), ...(d.steady?.() ?? [])])]);
        return this.made().filter((skin) => !others.has(skin));
    };

    private wasStaged = false;

    /** While staged, the city is as far on as its watcher says; after, as the arrival has it. */
    private raise = () => {
        const stage = this.construction.staging();
        if (!stage && !this.wasStaged) return;
        this.wasStaged = !!stage;
        const now = stage ?? this.construction.building;
        const ours = new Set(this.ours());
        const bridge = this.towns.at(-1)!.skin;
        for (const skin of this.cityProper()) {
            // the bridge waits for the train to come up on it, then builds out from its near end
            if (stage && skin === bridge) {
                skin.setBuild(Math.max(0, stage.beside), WATERFRONT_BUILD.focus, WATERFRONT_BUILD.shape);
                continue;
            }
            // what is there for the game (walked on, mounted, entered) is not part of the view
            const elapsed = stage && ours.has(skin) ? 0 : (now?.elapsed ?? BUILT);
            skin.setBuild(elapsed, now?.focus ?? [0, 0, 0], stage?.shape);
        }
        for (const mouth of this.mouths) mouth.setActive(this.active && !stage && this.standing.is('necropolis'));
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
        this.construction.undone = amount;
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
    threatened = (attack: AttackId) => {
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
                } else lamps[0] = eyeShaft(shown, along, towerAt());
            }
        }
        if (cells.length || this.shownCells) this.toldSkin.setCells(cells);
        this.shownCells = cells.length;
        this.toldBeams.forEach((beam, i) => beam.set(lamps[i], dt));
    };
    private shownCells = 0;
    seenFrom = (eye: Vec3Tuple, target?: Vec3Tuple) => {
        this.seen = eye;
        for (const d of this.districts) d.seenFrom?.(eye, target);
    };

    glimpsed = (what: string) => {
        for (const d of this.districts) d.glimpsed?.(what);
    };

    build = (elapsed: number | undefined, focus: Vec3Tuple) => {
        this.construction.building = elapsed === undefined ? undefined : { elapsed, focus };
        for (const d of this.districts) d.build?.(elapsed, focus);
        // the far country is there from the first: it is what you see the world being built against
        const far: LatticeSkin[] = [this.wild, this.colossi];
        // what a district is made of rises round you; a staged city is raised as `raise` has it
        const staged = new Set(this.construction.staging() ? this.cityProper() : []);
        for (const skin of this.made()) if (!far.includes(skin) && !staged.has(skin)) skin.setBuild(elapsed ?? BUILT, focus);
    };

    fit = (aspect: number) => {
        this.narrow = aspect < 1;
        this.fov = lensFor(aspect);
    };

    aim = (aim: Aim | undefined) => {
        this.eyes.aimed = aim;
    };

    light = (spots: readonly Spot[]) => {
        this.ocean.setSpots(spots);
        this.citadel.setSpots(spots);
    };

    /** The sky is still and heavy: no lightning in the city's weather yet. */
    strike = () => {};

    /** React to what the Watcher is doing: the tower's eye follows it. */
    watch = (snapshot: WatcherSnapshot, dt: number) => this.watching.watch(snapshot, dt);

    /** Hold the city in a staged state for the arrival: wards lighting one by one. */
    cinematic = (stage?: { lid: number; stare: number; portals: number }) => {
        this.staged = stage?.portals;
        this.watching.hold(stage);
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
        for (const skin of [this.portals, this.pods, this.causeway, this.paths, this.marks, this.lots]) skin.setActive(mine);
        for (const mouth of this.mouths) mouth.setActive(mine && !this.construction.staging());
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
        if (active && !this.active) this.watching.reopen();
        this.active = active;
        this.spray.setActive(active);
        this.rain.setActive(active && !this.dried);
        this.showOmens();
        this.cars.skin.setActive(active);
        this.showSigns();
        this.ocean.setActive(active);
        this.showCalm();
        if (!active) {
            this.atmosphere.putOut();
            for (const light of this.toldBeams) light.set(undefined, 0);
            this.told = undefined;
        }
        this.toldSkin.setActive(active);
        // every ward's buildings, however far: they are the city's skyline
        for (const t of this.towns) t.skin.setActive(active);
        for (const d of this.districts) d.setActive(active && wardsNear(this.here).has(d.ward));
        this.near = '';
        this.showOurs();
        this.staged = undefined;
        this.eyes.aimed = undefined;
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
                const k = shown ? ((0.4 + this.reach.get(section) * 0.9) * 0.8) / Math.max(luma, 0.35) : 0;
                return { colour: [r * k, g * k, bl * k] as Rgb, x: bay.at[0] - 8, z: bay.at[2] };
            }),
        eye: this.watching.eye.lid
    });

    /** The ways that rise: tiles near the visitor stand, the rest lie under the water. */
    private stepWay = (dt: number) => {
        const cells: Cell[] = [];
        let heard: Rose | undefined;
        for (const { id, way, before } of this.wayList) {
            const state = rising[id];
            // the visitor is only on a way if they are near one of its tiles
            const along = distanceAlong(way.tiles, this.body.at);
            const near = way.tiles.some((t) => Math.hypot(t.cell.at[0] - this.body.at[0], t.cell.at[2] - this.body.at[2]) < 70);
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
    private readonly list: InstanceType<typeof SystemList>;

    /** The names of the city's systems, in the order they run. */
    systems = () => this.list.names();

    /** The ways, each with the buffer its rise is copied to before it moves (made once). */
    private readonly wayList = CITY_WAYS.map((id) => ({
        id,
        way: this.ways[id],
        before: new Float32Array(this.ways[id].rise.length)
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
        this.cachesOf = this.streets.map(({ street }) => BUILDINGS.filter((b) => b.service === 'cache' && (b.ward === street.from || b.ward === street.to)).map((b) => b.machine));

        system('engine', (dt) => this.engine.step(dt));
        system('visitor', this.rigging.follow);
        system('ways', this.stepWay);
        system('reach', this.easeReach);
        system('doorLight', () => {
            const light = this.doorLight();
            this.ocean.setLight(light);
            this.citadel.setLight(light);
        });
        system('hang', () => {
            const near = wardsNear(this.here);
            for (const d of this.districts) if (near.has(d.ward)) d.hang?.(this.turn, this.construction.building);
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
        system('lanterns', this.atmosphere.lightLanterns);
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
        system('fog', () => this.atmosphere.tintFog(this.active));
        system('roads', (dt) => this.roads.forEach(({ skin }) => skin.update(dt)));
        system('portalTints', this.tintPortals);
        system('cull', () => this.cull());
        system('pulses', (dt) => this.streets.forEach(({ pulses }) => !this.far.has(pulses) && pulses.update(dt)));
        system('clock', (dt) => (this.clock += dt));
        system('podStates', this.showPods);
        system('pulsePower', this.powerPulses);
        system('roadPower', this.powerRoads);
    };

    /** The section being reached for lights up. */
    private easeReach = (dt: number) => {
        const a = 1 - Math.exp(-dt / REACH_LAG);
        for (const section of SECTIONS) {
            const target = this.eyes.aimed?.to === section ? this.eyes.aimed.strength : 0;
            const before = this.reach.get(section);
            this.reach.set(section, Math.abs(target - before) < 0.002 ? target : before + (target - before) * a);
        }
    };

    /** Dark while a door's machine is down; brighter as it is reached for. */
    private lightMouths = (dt: number) => {
        DOORS.forEach((section, i) => {
            const up = this.engine.isUp(SECTION_BUILDINGS[section].machine);
            const power = up ? 0.75 + this.reach.get(section) * 0.5 : 0;
            this.mouths[i].update(dt, power * this.construction.solid(MOUTH_AT[i]));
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
            [tint[0], tint[1], tint[2], tint[3]] = [r, g, b, up ? this.reach.get(section) : -0.8];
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
            const signalled = !!this.signalled && ((a === this.signalled.from && b === this.signalled.to) || (a === this.signalled.to && b === this.signalled.from));
            const failures = city.telemetry.failures(a, b, city.now);
            // a hot key at a cache thickens the pulses of the ways that reach its ward
            let hot = 0;
            if (!this.calmed) for (const machine of this.cachesOf[i]) hot = Math.max(hot, this.engine.vitals.hotKey(machine));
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
        this.tell(SIGN_SLOT, this.calmed ? ringWanted({ term: 0, epoch: 0, led: false, flash: 0 }) : ringWanted({ term, epoch, led, flash: signs.newTerm() }), ease);
        this.pods.setStates(this.podStates);
    };

    /** Set a slot's numbers. A heartbeat, a job's progress and a crown's flash are shown as they are; the rest ease. */
    private tell = (slot: number, wanted: number[], ease: number) =>
        wanted.forEach((target, k) => {
            const at = slot * POD_STRIDE + k;
            this.podStates[at] = k === 5 || k === 6 || k === 9 ? target : this.podStates[at] + (target - this.podStates[at]) * ease;
        });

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
        const upIn = (id: WardId) => BUILDINGS.some((b) => b.ward === id && this.engine.isUp(b.machine));
        const bare = (id: WardId) => !BUILDINGS.some((b) => b.ward === id);
        return (bare(street.from) || upIn(street.from)) && (bare(street.to) || upIn(street.to));
    };

    rose = () => this.roses.splice(0);
}

/** A street that is one of the shut ways: it rises out of the water instead of being drawn. */
export const isCauseway = (street: Street) => !!wayBetween(`plaza:${street.from}`, `plaza:${street.to}`);
