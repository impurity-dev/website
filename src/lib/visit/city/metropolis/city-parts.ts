import type { CityRealmProps, District } from './district';
import { type Make } from '#lib/core/make';
import { type Scenery } from './scenery';
import type { SceneContext } from '@babylonjs/lite';
import type { Vec3Tuple } from '#lib/engine/shared/math';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { VoxelFactory } from '#lib/engine/voxels/factory';
import { type Random } from '#lib/engine/voxels/shapes';
import { groundCells, wreckCells } from '#lib/visit/later/world';
import { TOWNS, townCubes } from '#lib/visit/city/metropolis/wards/towns';
import { rampartCubes } from '#lib/visit/city/metropolis/skyline/rampart';
import { OURS, Turn } from '#lib/engine/effects/turn';
import type { Live } from '#lib/sims/system';
import { Citadel } from '#lib/visit/city/metropolis/skyline/citadel';
import { Atmosphere } from './atmosphere';
import { Construction } from './construction';
import { CityView } from './cityrig';
import { EyeWatch, TowerHost } from './watch';
import { Ocean } from '#lib/visit/city/metropolis/weather/ocean';
import { Portal } from '#lib/engine/scene/portal';
import { STREETS, type Street } from './plan';
import { LatticeSkin } from '#lib/engine/voxels/lattice-skin';
import { DOORS, doorMouth, MOUTHS, portalCells } from './portals';
import { pulseCells, streetCells } from '#lib/visit/city/metropolis/wards/streets';
import { allPodCells, POD_SLOTS } from './pods';
import { homeOf, PARTITIONS, SLOTS } from '#lib/sims/system';
import { allLotCells, lotTargets } from './slots';
import { COLOSSI, latticeCells } from '#lib/visit/city/metropolis/skyline/spires';
import { SprayEmitter } from '#lib/visit/city/metropolis/weather/spray';
import { RainEmitter } from '#lib/visit/city/metropolis/weather/rain';
import { BargeFleet, bargeWays, boats as boatMovers, roadCars } from './traffic';
import type { RealmTheme } from '#lib/engine/scene/realm';
import { CITY_HOLOGRAMS } from './holograms';
import { waterfrontCubes } from '#lib/visit/city/metropolis/skyline/waterfront';
import { circuitCubes } from './circuits';
import { Holograms } from '#lib/engine/effects/holograms';
import { Beam } from '#lib/engine/effects/beam';
import { MoverSwarm } from '#lib/engine/voxels/movers';
import { navCells, wayBetween } from './nav';
import { WATCH_GLOW, WATCH_ROOM } from './exposure';
import { type CityWay } from './nav';
import { type Tile } from './terrain';

export const CITY_THEME: RealmTheme = {
    accent: [1, 0.82, 0.6],
    // a dense crimson smog that takes the far sea and the far country alike
    fogColor: [0.034, 0.01, 0.017],
    fogDensity: 0.0054,
    banks: 1,
    clearColor: [0.008, 0.012, 0.02]
};

/** The sea: its voxels are this far apart, over this many cells each way from the centre. */
export const SEA = { spacing: 3, size: 290 } as const;

/** What the city is made of, made once: its skins, its swarms, its sea and sky. */
export type CityParts = ReturnType<typeof buildCityParts>;

export type CityPartsProps = {
    make: Make;
    own: <T extends { dispose(): void }>(part: T) => T;
    scene: SceneContext;
    shaders: ShaderLibrary;
    voxels: VoxelFactory;
    random: Random;
    engine: Live;
    districts: readonly District[];
    stone: CityRealmProps['stone'];
    built: Scenery;
    eyes: CityView;
    turn: Turn;
    ways: Record<CityWay, { tiles: Tile[]; rise: Float32Array }>;
    construction: Construction;
};

export const buildCityParts = (props: CityPartsProps) => {
    const { scene, shaders, voxels, random, engine, districts, stone, built, eyes, turn, ways, construction, make, own } = props;
    const citadel = make(Citadel, { scene, shaders, voxels: stone });
    const ocean = make(Ocean, {
        scene,
        shaders,
        voxelManager: voxels,
        size: SEA.size,
        spacing: SEA.spacing
    });
    const spray = make(SprayEmitter, { scene, shaders });
    const rain = make(RainEmitter, { scene, shaders });
    const latticeCubes = latticeCells();
    const lattice = make(LatticeSkin, {
        scene,
        shaders,
        voxelManager: voxels,
        cells: latticeCubes,
        accent: [1, 0.04, 0.07],
        name: 'city-lattice'
    });
    const wild = make(LatticeSkin, {
        scene,
        shaders,
        voxelManager: voxels,
        cells: built.wild,
        accent: [1, 0.04, 0.07],
        name: 'city-wild',
        sway: 26
    });
    const colossi = make(LatticeSkin, {
        scene,
        shaders,
        voxelManager: voxels,
        cells: built.colossi,
        accent: [1, 0.04, 0.07],
        name: 'city-colossi',
        sway: 40,
        ceiling: COLOSSI.ceiling
    });
    const portals = make(LatticeSkin, {
        scene,
        shaders,
        voxelManager: voxels,
        cells: portalCells(),
        accent: [1, 0.04, 0.07],
        name: 'city-portals',
        sway: 4
    });
    const mouths = DOORS.map((section) =>
        make(Portal, {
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
    for (const mouth of mouths) own(mouth);
    const pods = make(LatticeSkin, {
        scene,
        shaders,
        voxelManager: voxels,
        cells: allPodCells(),
        accent: [1, 0.04, 0.07],
        name: 'city-pods',
        shader: 'pods',
        states: POD_SLOTS * 3
    });
    const owners = Array.from({ length: SLOTS }, (_, slot) => homeOf(slot));
    const start = lotTargets(owners).map((p) => [...p] as Vec3Tuple);
    const lots = make(LatticeSkin, {
        scene,
        shaders,
        voxelManager: voxels,
        cells: allLotCells(start, owners),
        accent: [1, 0.04, 0.07],
        name: 'city-lots',
        sway: 2
    });
    const causeway = make(LatticeSkin, {
        scene,
        shaders,
        voxelManager: voxels,
        cells: Object.values(ways).flatMap((w) => w.tiles.map((t) => t.cell)),
        accent: OURS,
        calm: OURS,
        name: 'city-causeway',
        sway: 0,
        room: Object.values(ways).reduce((n, w) => n + w.tiles.length, 0)
    });
    const paths = make(LatticeSkin, {
        scene,
        shaders,
        voxelManager: voxels,
        cells: navCells(),
        accent: OURS,
        calm: OURS,
        name: 'city-paths',
        sway: 0
    });
    const marks = make(LatticeSkin, {
        scene,
        shaders,
        voxelManager: voxels,
        cells: [],
        accent: WATCH_GLOW.clear,
        name: 'city-watched',
        sway: 0,
        room: WATCH_ROOM
    });
    const toldSkin = make(LatticeSkin, {
        scene,
        shaders,
        voxelManager: voxels,
        cells: [],
        accent: [1, 0.04, 0.07],
        name: 'city-told',
        sway: 2,
        room: 700
    });
    const toldBeams = Array.from({ length: 3 }, (_, i) => make(Beam, { scene, shaders, name: `city-told-${i}`, tint: [1, 0.1, 0.08] }));
    const cover = make(LatticeSkin, {
        scene,
        shaders,
        voxelManager: voxels,
        cells: wreckCells(random),
        accent: [1, 0.04, 0.07],
        name: 'city-cover',
        sway: 3
    });
    const towns = [
        ...TOWNS.map((town) => ({ name: town.ward, cubes: townCubes(town) })),
        // the outer wall round the side we walk, made and lit as the wards are
        { name: 'rampart', cubes: rampartCubes() },
        // the giant parts of a computer that stand beyond them
        { name: 'circuits', cubes: circuitCubes() },
        // the bridge and the tall towers the ride in looks at across the water
        { name: 'waterfront', cubes: waterfrontCubes() }
    ].map(({ name, cubes }) => ({
        skin: make(LatticeSkin, {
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
    const ground = make(LatticeSkin, {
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
    const roads: { street: Street; skin: LatticeSkin }[] = [];
    const streets: { street: Street; pulses: LatticeSkin }[] = [];
    const shown = STREETS.filter((street) => !isCauseway(street));
    for (const street of shown)
        roads.push({
            street,
            skin: make(LatticeSkin, {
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
        streets.push({
            street,
            pulses: make(LatticeSkin, {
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
    const cars = make(MoverSwarm, {
        make: make,
        scene,
        shaders,
        voxels,
        name: 'city-cars',
        movers: roadCars(shown)
    });
    const boats = make(MoverSwarm, {
        make: make,
        scene,
        shaders,
        voxels,
        name: 'city-boats',
        movers: boatMovers()
    });
    const fleet = make(BargeFleet, { ways: bargeWays(shown), partitions: PARTITIONS });
    const barges = make(MoverSwarm, {
        make: make,
        scene,
        shaders,
        voxels,
        name: 'city-barges',
        movers: fleet.movers
    });
    const watching = make(EyeWatch, {
        engine,
        view: eyes,
        menaced: [lattice, wild]
    });
    const towerHost = make(TowerHost, { watch: watching });
    const atmosphere = make(Atmosphere, {
        make: make,
        scene,
        shaders,
        theme: CITY_THEME,
        turn: turn,
        districts,
        towns: towns,
        construction: construction,
        view: eyes
    });

    const holograms = make(Holograms, {
        scene,
        shaders,
        name: 'city-holograms',
        holograms: CITY_HOLOGRAMS
    });
    holograms.setActive(false);

    for (const part of [
        holograms,
        cars,
        boats,
        barges,
        ...atmosphere.searchlights,
        citadel,
        ocean,
        spray,
        lattice,
        wild,
        colossi,
        portals,
        pods,
        causeway,
        paths,
        marks,
        lots,
        cover,
        toldSkin,
        ...toldBeams,
        ...towns.map((t) => t.skin),
        ground,
        rain,
        ...districts,
        ...roads.map((r) => r.skin),
        ...streets.map((s) => s.pulses)
    ])
        own(part);
    return {
        latticeCubes,
        citadel,
        ocean,
        spray,
        rain,
        lattice,
        wild,
        colossi,
        portals,
        mouths,
        pods,
        lots,
        causeway,
        paths,
        marks,
        toldSkin,
        toldBeams,
        cover,
        towns,
        ground,
        roads,
        streets,
        cars,
        boats,
        fleet,
        barges,
        watching,
        towerHost,
        atmosphere,
        holograms
    };
};

/** A street that is one of the shut ways: it rises out of the water instead of being drawn. */
export const isCauseway = (street: Street) => !!wayBetween(`plaza:${street.from}`, `plaza:${street.to}`);
