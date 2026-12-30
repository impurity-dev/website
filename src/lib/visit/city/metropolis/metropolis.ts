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
import { Tally } from '#lib/core/data/tally';
import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
import { buildScenery, scenery, type Scenery } from '#lib/visit/city/metropolis/build/scenery';
import { LENS, lensFor } from '#lib/engine/cameras/head';
import type { SceneContext } from '@babylonjs/lite';
import { HUB_ID } from '#lib/content/locations';
import type { Vec3Tuple } from '#lib/engine/math/math';
import type { Pose } from '#lib/engine/cameras/director';
import type { Spot } from '#lib/engine/effects/light/spotlights';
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
    type Safe,
    type Seeing,
    type Sighted,
    type Skied,
    type Threatened,
    type Warpable,
    type Watching
} from '#lib/engine/scene/realm';
import { type Random } from '#lib/engine/voxels/shapes';
import { HARBOUR as HARBOUR_AT, TOLD_BY_ATTACK, aheadOf, droneCells, droneShafts, eyeShaft, toldPhase, waveCells, type Along, type Told } from '#lib/visit/later';
import { TOWNS, townCubes } from '#lib/visit/city/metropolis/wards/towns';
import { rampartCubes } from '#lib/visit/city/metropolis/skyline/rampart';
import { Turn, type Mood } from '#lib/engine/effects/turn';
import { SystemList } from '#lib/core/machine/tickable';
import { EraMachine } from '#lib/visit/city/metropolis/look/era';
import { CitySystems } from '#lib/visit/city/metropolis/build/city-systems';
import { buildCityParts, CITY_THEME, isCauseway, SEA, type CityParts } from '#lib/visit/city/metropolis/build/city-parts';
export { CITY_THEME, isCauseway, SEA };
import type { CityRealmProps, District } from '#lib/visit/city/metropolis/build/district';
import type { Era } from '#lib/engine/scene/realm';
import type { Live } from '#lib/sims/system';
import type { Aim } from '#lib/kit/shell';
import { type WardId } from '#lib/sims/topology';
import { type WatcherSnapshot } from '#lib/kit/watcher';
import { CITADEL_STONE } from '#lib/visit/city/metropolis/skyline/citadel';
import { HARBOUR_AIR } from '#lib/visit/city/metropolis/look/city-atmosphere';
import { Construction } from '#lib/visit/city/metropolis/build/construction';
import { CityRig, CityView } from '#lib/visit/city/metropolis/life/cityrig';
import { CityMarkers } from '#lib/visit/city/metropolis/nav/markers';
import { wardsNear } from '#lib/visit/city/metropolis/nav/near';
import { BUILT } from '#lib/engine/effects/build';
import { PLACES, placeOf } from '#lib/visit/city/metropolis/nav/plan';
import { LatticeSkin } from '#lib/engine/voxels/lattice/lattice-skin';
import { CELL } from '#lib/engine/voxels/lattice/lattice';
import { Skyline } from '#lib/engine/scene/skyline';
import { portalCells } from '#lib/visit/city/metropolis/nav/portals';
import { allPodCells, POD_SLOTS, POD_STRIDE } from '#lib/visit/city/metropolis/build/pods';
import { STUCK } from '#lib/sims/system';
import { towerEye } from '#lib/visit/city/metropolis/skyline/spires';
import { createStormState } from '#lib/visit/city/metropolis/weather/storm';
import { ASIDE } from '#lib/visit/city/metropolis/life/city-traffic';
import { CITY_HOLOGRAMS } from '#lib/visit/city/metropolis/look/city-holograms';
import { WATERFRONT_BUILD } from '#lib/visit/city/metropolis/skyline/waterfront';
import { type BeamShape } from '#lib/engine/effects/light/beam';
import type { Avatar } from '#lib/visit/city/metropolis/life/avatar';
import type { Cell } from '#lib/engine/voxels/lattice/lattice';
import { EYE_HEIGHT, primeLinks } from '#lib/visit/city/metropolis/nav/nav';
import { type Exposure } from '#lib/visit/city/metropolis/look/exposure';
import type { AttackId } from '#lib/content/attacks';
import { tableOf } from '#lib/core/data/table';
import { CITY_WAYS, type CityWay } from '#lib/visit/city/metropolis/nav/nav';
import { RiseThrottle, wayTiles, type Rose, type Tile } from '#lib/visit/city/metropolis/build/terrain';
import { withDefaults } from '#lib/core/lifecycle/props';

const DEFAULTS = {
    random: Math.random as Random,
    districts: [] as readonly District[]
} satisfies Partial<CityRealmProps>;

/** Where the tower's eye is. */
const towerAt = (): Vec3Tuple => {
    const { x, y, z } = towerEye();
    return [x, y, z];
};

export type { CityRealmProps, District } from '#lib/visit/city/metropolis/build/district';
export { moved } from '#lib/visit/city/metropolis/life/cityrig';
export { NEAR_STREETS, wardsNear } from '#lib/visit/city/metropolis/nav/near';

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
    /** Where the eyes are, shared with the parts that read it. */
    readonly eyes: CityView;
    /** How far the city is built and undone. */
    readonly construction: Construction;
    /** The visitor's eyes as the camera. */
    readonly rigging: CityRig;
    /** What the city offers to be pointed at. */
    private readonly markering: CityMarkers;
    get hostEye(): HostEye | undefined {
        return this.standing.is('necropolis') ? this.parts.towerHost : undefined;
    }
    fov: number | undefined = LENS.wide;

    /** What is drawn here but made elsewhere: the street you arrive in. */
    readonly parts: CityParts;
    readonly frame: CitySystems;
    readonly districts: readonly District[];
    /**
     * Which city stands. The tendrils and the far country are the necropolis's: the metropolis
     * has none, and the swap is made while the safehouse is shown, so the warp back finds it built.
     */
    readonly standing = new EraMachine();
    /** Whether the eyes are under a district's roof. */
    sheltered = false;
    /** Seen from inside a warp's tunnel: no rain. */
    private dried = false;
    /** The visitor, and the marks of where it can go. */
    readonly body: Avatar;
    /** The attack the causeway's run is drawing (the wave, the drones, the eye's beam), and how long since it began. */
    private told: { kind: Told; seconds: number } | undefined;
    /** Where the eyes were last, for what comes at them. */
    private seen: Vec3Tuple = [0, 0, 0];
    marked: Exposure['line'] = [];
    readonly ways: Record<CityWay, { tiles: Tile[]; rise: Float32Array }> = (() => {
        const tiles = wayTiles();
        return tableOf(CITY_WAYS, (id) => ({ tiles: tiles[id], rise: new Float32Array(tiles[id].length) }));
    })();
    readonly throttle: InstanceType<typeof RiseThrottle>;
    roses: Rose[] = [];
    private camTime = 0;
    readonly podStates = new Float32Array(POD_SLOTS * POD_STRIDE);
    readonly lotAt: Vec3Tuple[] = [];
    lotsDrawn = false;
    /** Whether it is the calm night: boats out, holograms over the roofs. */
    private afloat = false;

    /** The calm night's things: nothing is out on an angry sea. */
    private showCalm = () => {
        this.parts.boats.skin.setActive(this.active && this.afloat);
        this.parts.holograms.setActive(this.active && this.afloat);
    };

    /** The boats and the holograms are the calm night's; so are the swinging shafts. */
    enliven = (dt: number) => {
        const still = this.turn.mood === 'calm';
        if (still !== this.afloat) {
            this.afloat = still;
            this.showCalm();
        }
        this.raise();
        // each of the city's holograms comes on as the build reaches where it hangs
        this.parts.holograms.power((i) => this.construction.sinceBuilt(CITY_HOLOGRAMS[i].at));
        this.parts.holograms.update(dt);
        this.parts.cars.update(dt);
        this.parts.boats.update(dt);
        const { vitals: signs } = this.engine;
        this.parts.fleet.step(dt, signs.partitions(), STUCK);
        this.parts.barges.update(dt, this.parts.fleet.hidden(Math.min(ASIDE, signs.deadLetters())));
        this.parts.atmosphere.sweep(dt, still);
    };
    /** How far the world has turned, from the tower out. */
    readonly turn: InstanceType<typeof Turn>;
    private readonly scene: SceneContext;
    /** The ways between wards, a skin each so one can go dark on its own. */
    /** The pulses above each way that carries something, a skin each. */
    readonly storm = createStormState();
    readonly engine: Live;
    /** How lit each section's bay is, as the terminal or the mouse reaches for it. */
    readonly reach = new Tally();
    private narrow = false;
    signalled: { from: WardId; to: WardId } | undefined;
    /** The fields of wards too far from the camera to draw. */
    readonly far = new Set<LatticeSkin>();
    clock = 0;
    near = '';
    /** The arrival's staging: how many wards have lit so far (everything, if not staged). */
    staged: number | undefined;
    active = false;

    /** The city takes a few seconds to build: this lets the page paint while it does. */
    static readonly create = async (props: Omit<CityRealmProps, 'stone' | 'built'>) => {
        const [stone, built] = await Promise.all([CITADEL_STONE.load(), scenery()]);
        return CityRealm.assemble({ ...props, stone, built });
    };

    /** The city from what was loaded for it (a state's `needs`): nothing is awaited here. */
    static readonly assemble = (props: CityRealmProps & { built: Scenery }) => {
        primeLinks(props.built.links);
        return new CityRealm(props);
    };

    constructor(readonly props: CityRealmProps) {
        super();
        this.throttle = new RiseThrottle();
        this.turn = new Turn({ origin: placeOf('tower').centre });
        this.skyline = new Skyline();
        this.list = new SystemList();
        const { scene, shaders, voxels, random, engine, body, districts, stone, built = buildScenery() } = withDefaults(props, DEFAULTS);
        this.engine = engine;
        if (props.time) this.list.timeWith(props.time);
        this.body = body;
        this.districts = districts;
        this.eyes = new CityView();
        this.construction = new Construction({ districts });
        this.rigging = new CityRig({ body, view: this.eyes });
        this.markering = new CityMarkers({ districts, body, view: this.eyes });
        this.scene = scene;

        this.parts = buildCityParts({
            scene,
            shaders,
            voxels,
            random,
            engine,
            districts,
            stone,
            built,
            eyes: this.eyes,
            turn: this.turn,
            ways: this.ways,
            construction: this.construction
        });
        for (const part of this.parts.owned) this.own(part);
        this.standing.start();
        this.parts.citadel.setNecropolis(false);
        this.ownSubscriber(() => void this.standing.stop());
        this.eyes.pose = this.rigging.wanted();
        // how low the drones may fly: over every building, spire, pod and door, and the districts
        for (const town of TOWNS) this.skyline.addPacked(townCubes(town));
        this.skyline.addPacked(rampartCubes());
        for (const cells of [this.parts.latticeCubes, built.wild, built.colossi, portalCells(), allPodCells()])
            if ('matrices' in cells) this.skyline.addPacked(cells);
            else
                this.skyline.addCubes(
                    cells.map((c) => c.at),
                    CELL
                );
        for (const district of districts) for (const packed of district.solids?.() ?? []) this.skyline.addPacked(packed);
        this.frame = new CitySystems({ host: this });
        this.frame.register();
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
    skins = (): LatticeSkin[] => [
        this.parts.cover,
        ...this.parts.towns.map((t) => t.skin),
        this.parts.ground,
        ...this.districts.flatMap((d) => d.skins()),
        this.parts.lattice,
        this.parts.wild,
        this.parts.colossi,
        this.parts.portals,
        this.parts.pods,
        this.parts.causeway,
        this.parts.paths,
        this.parts.marks,
        this.parts.lots,
        this.parts.cars.skin,
        this.parts.boats.skin,
        this.parts.barges.skin,
        ...this.parts.roads.map((r) => r.skin),
        ...this.parts.streets.map((s) => s.pulses)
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
        this.parts.citadel.setNecropolis(this.standing.is('necropolis'));
        this.showOurs();
        this.showOmens();
    };

    get turned(): Mood {
        return this.turn.mood;
    }

    /** No sky while any part of it says so: the fall into the dark. */
    noSky = () => this.districts.some((d) => d.noSky?.());

    /** A chasm under the horizon while any part of it says so. */
    chasm = () => this.districts.some((d) => d.chasm?.());

    /** The sky is as calm as the air is, where the air is judged. */
    calm = () => {
        const [x, , z] = this.districts[0]?.airAt ?? HARBOUR_AIR;
        return 1 - this.turn.angerAt(x, z);
    };

    /** The city itself: what rises as it is staged (not the districts, nor the far country). */
    private cityProper = () => {
        const others = new Set([this.parts.wild, this.parts.colossi, ...this.districts.flatMap((d) => [...d.skins(), ...(d.steady?.() ?? [])])]);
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
        const bridge = this.parts.towns.at(-1)!.skin;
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
        for (const mouth of this.parts.mouths) mouth.setActive(this.active && !stage && this.standing.is('necropolis'));
    };

    /**
     * The game's own pieces: our green ground and ways, the doors' coloured frames, the pods and
     * lots. Seen from far off they are not a city, so the ride in does without them (owner,
     * 2026-12-10).
     */
    private ours = (): LatticeSkin[] => [
        this.parts.causeway,
        this.parts.paths,
        this.parts.ground,
        this.parts.marks,
        this.parts.portals,
        this.parts.pods,
        this.parts.lots,
        this.parts.lattice,
        ...this.parts.roads.map((r) => r.skin),
        ...this.parts.streets.map((s) => s.pulses)
    ];

    chaos = (amount: number, focus: Vec3Tuple, push = 0) => {
        this.construction.undone = amount;
        for (const skin of this.made()) skin.setChaos(amount, focus, push);
        this.parts.ocean.setChaos(amount, focus, push);
        this.parts.citadel.setChaos(amount, focus, push);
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
        this.parts.rain.setActive(this.active && !on);
    };

    /** A quick-time event opens on the causeway: draw what is coming, once. */
    threatened = (attack: AttackId) => {
        const kind = TOLD_BY_ATTACK[attack];
        this.told = kind && { kind, seconds: 0 };
    };

    /** What the causeway run is being hit with, this frame: cells and lamps, none once it is over. */
    drawTold = (dt: number) => {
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
        if (cells.length || this.shownCells) this.parts.toldSkin.setCells(cells);
        this.shownCells = cells.length;
        this.parts.toldBeams.forEach((beam, i) => beam.set(lamps[i], dt));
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
        const far: LatticeSkin[] = [this.parts.wild, this.parts.colossi];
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
        this.parts.ocean.setSpots(spots);
        this.parts.citadel.setSpots(spots);
    };

    /** The sky is still and heavy: no lightning in the city's weather yet. */
    strike = () => {};

    /** React to what the Watcher is doing: the tower's eye follows it. */
    watch = (snapshot: WatcherSnapshot, dt: number) => this.parts.watching.watch(snapshot, dt);

    /** Hold the city in a staged state for the arrival: wards lighting one by one. */
    cinematic = (stage?: { lid: number; stare: number; portals: number }) => {
        this.staged = stage?.portals;
        this.parts.watching.hold(stage);
    };

    /** Whether only the city is to be seen (`quiet`). */
    calmed = false;

    /**
     * What the game walks and reads the city by (its ground and ways, the doors, the pods, lots,
     * and the wrecks and buoy on the water) is the necropolis's: the metropolis is only a view.
     */
    showOurs = () => {
        const mine = this.active && this.standing.is('necropolis');
        // the rock every ward stands on, and the tower, are the necropolis's floor and landmark
        this.parts.citadel.setActive(mine);
        const harbour = mine && wardsNear(this.here).has('harbour');
        this.parts.cover.setActive(harbour);
        this.parts.ground.setActive(harbour);
        for (const skin of [this.parts.portals, this.parts.pods, this.parts.causeway, this.parts.paths, this.parts.marks, this.parts.lots]) skin.setActive(mine);
        for (const mouth of this.parts.mouths) mouth.setActive(mine && !this.construction.staging());
        this.parts.roads.forEach((r) => r.skin.setActive(mine));
        this.parts.streets.forEach(({ pulses }) => pulses.setActive(mine && !this.far.has(pulses)));
    };

    /** The tendrils and the country round: nothing of them while the city is all there is. */
    private showOmens = () => {
        const shown = this.active && !this.calmed && this.standing.is('necropolis');
        for (const skin of [this.parts.lattice, this.parts.wild, this.parts.colossi]) skin.setActive(shown);
    };

    /** The log's barges: the city's own signs, none of them while only the city is shown. */
    private showSigns = () => this.parts.barges.skin.setActive(this.active && !this.calmed);

    quiet = (quiet: boolean) => {
        this.calmed = quiet;
        this.showOmens();
        this.showSigns();
    };

    setActive = (active: boolean) => {
        // the eye was away while you were: it opens again as you come home
        if (active && !this.active) this.parts.watching.reopen();
        this.active = active;
        this.parts.spray.setActive(active);
        this.parts.rain.setActive(active && !this.dried);
        this.showOmens();
        this.parts.cars.skin.setActive(active);
        this.showSigns();
        this.parts.ocean.setActive(active);
        this.showCalm();
        if (!active) {
            this.parts.atmosphere.putOut();
            for (const light of this.parts.toldBeams) light.set(undefined, 0);
            this.told = undefined;
        }
        this.parts.toldSkin.setActive(active);
        // every ward's buildings, however far: they are the city's skyline
        for (const t of this.parts.towns) t.skin.setActive(active);
        for (const d of this.districts) d.setActive(active && wardsNear(this.here).has(d.ward));
        this.near = '';
        this.showOurs();
        this.staged = undefined;
        this.eyes.aimed = undefined;
        this.reach.clear();
    };

    update = (dt: number) => {
        if (this.active) this.list.update(dt);
    };

    /** The city's systems of a frame; each is one thing the city does in time. */
    readonly list: InstanceType<typeof SystemList>;

    /** The names of the city's systems, in the order they run. */
    systems = () => this.list.names();

    rose = () => this.roses.splice(0);
}
