import type { CityRealmProps, District } from './district';
import { type Scenery } from './scenery';
import type { SceneContext } from '@babylonjs/lite';
import type { Vec3Tuple } from '#lib/engine/math/math';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { VoxelFactory } from '#lib/engine/voxels/lattice/factory';
import { type Random } from '#lib/engine/voxels/shapes';
import { groundCells, wreckCells } from '#lib/visit/later/world';
import { TOWNS, townCubes } from '#lib/visit/city/metropolis/wards/towns';
import { rampartCubes } from '#lib/visit/city/metropolis/skyline/rampart';
import { OURS, Turn } from '#lib/engine/effects/turn';
import type { Live } from '#lib/sims/system';
import { Citadel } from '#lib/visit/city/metropolis/skyline/citadel';
import { Atmosphere } from '#lib/visit/city/metropolis/look/city-atmosphere';
import { Construction } from './construction';
import { CityView } from '#lib/visit/city/metropolis/life/cityrig';
import { EyeWatch, TowerHost } from '#lib/visit/city/metropolis/life/watch';
import { Ocean } from '#lib/visit/city/metropolis/weather/ocean';
import { Portal } from '#lib/engine/scene/portal';
import { STREETS, type Street } from '#lib/visit/city/metropolis/nav/plan';
import { LatticeSkin } from '#lib/engine/voxels/lattice/lattice-skin';
import { DOORS, doorMouth, MOUTHS, portalCells } from '#lib/visit/city/metropolis/nav/portals';
import { pulseCells, streetCells } from '#lib/visit/city/metropolis/wards/streets';
import { allPodCells, POD_SLOTS } from './pods';
import { homeOf, PARTITIONS, SLOTS } from '#lib/sims/system';
import { allLotCells, lotTargets } from '#lib/visit/city/metropolis/nav/slots';
import { COLOSSI, latticeCells } from '#lib/visit/city/metropolis/skyline/spires';
import { SprayEmitter } from '#lib/visit/city/metropolis/weather/spray';
import { RainEmitter } from '#lib/visit/city/metropolis/weather/rain';
import { BargeFleet, bargeWays, boats as boatMovers, roadCars } from '#lib/visit/city/metropolis/life/city-traffic';
import type { RealmTheme } from '#lib/engine/scene/realm';
import { CITY_HOLOGRAMS } from '#lib/visit/city/metropolis/look/city-holograms';
import { waterfrontCubes } from '#lib/visit/city/metropolis/skyline/waterfront';
import { circuitCubes } from './circuits';
import { HologramBatch } from '#lib/engine/effects/surface/hologram-batch';
import { Beam } from '#lib/engine/effects/light/beam';
import { SEARCHLIGHTS } from '#lib/visit/city/metropolis/weather/searchlights';
import { MoverSwarm } from '#lib/engine/voxels/figures/movers';
import { navCells, wayBetween } from '#lib/visit/city/metropolis/nav/nav';
import { WATCH_GLOW, WATCH_ROOM } from '#lib/visit/city/metropolis/look/exposure';
import { type CityWay } from '#lib/visit/city/metropolis/nav/nav';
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

type Disposable = { dispose(): void };

export const buildCityParts = (props: CityPartsProps) => {
    const { scene, shaders, voxels, random, engine, districts, stone, built, eyes, turn, ways, construction } = props;
    /** What it makes and the city is to let go, in the order made. */
    const owned: Disposable[] = [];
    const own = <T extends Disposable>(part: T): T => {
        owned.push(part);
        return part;
    };
    const citadel = new Citadel({ scene, shaders, voxels: stone });
    const ocean = new Ocean({
        scene,
        shaders,
        voxelManager: voxels,
        size: SEA.size,
        spacing: SEA.spacing
    });
    const spray = new SprayEmitter({ scene, shaders });
    const rain = new RainEmitter({ scene, shaders });
    const latticeCubes = latticeCells();
    const lattice = new LatticeSkin({
        scene,
        shaders,
        voxelManager: voxels,
        cells: latticeCubes,
        accent: [1, 0.04, 0.07],
        name: 'city-lattice'
    });
    const wild = new LatticeSkin({
        scene,
        shaders,
        voxelManager: voxels,
        cells: built.wild,
        accent: [1, 0.04, 0.07],
        name: 'city-wild',
        sway: 26
    });
    const colossi = new LatticeSkin({
        scene,
        shaders,
        voxelManager: voxels,
        cells: built.colossi,
        accent: [1, 0.04, 0.07],
        name: 'city-colossi',
        sway: 40,
        ceiling: COLOSSI.ceiling
    });
    const portals = new LatticeSkin({
        scene,
        shaders,
        voxelManager: voxels,
        cells: portalCells(),
        accent: [1, 0.04, 0.07],
        name: 'city-portals',
        sway: 4
    });
    const mouths = DOORS.map(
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
    for (const mouth of mouths) own(mouth);
    const pods = new LatticeSkin({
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
    const lots = new LatticeSkin({
        scene,
        shaders,
        voxelManager: voxels,
        cells: allLotCells(start, owners),
        accent: [1, 0.04, 0.07],
        name: 'city-lots',
        sway: 2
    });
    const causeway = new LatticeSkin({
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
    const paths = new LatticeSkin({
        scene,
        shaders,
        voxelManager: voxels,
        cells: navCells(),
        accent: OURS,
        calm: OURS,
        name: 'city-paths',
        sway: 0
    });
    const marks = new LatticeSkin({
        scene,
        shaders,
        voxelManager: voxels,
        cells: [],
        accent: WATCH_GLOW.clear,
        name: 'city-watched',
        sway: 0,
        room: WATCH_ROOM
    });
    const toldSkin = new LatticeSkin({
        scene,
        shaders,
        voxelManager: voxels,
        cells: [],
        accent: [1, 0.04, 0.07],
        name: 'city-told',
        sway: 2,
        room: 700
    });
    const toldBeams = Array.from({ length: 3 }, (_, i) => new Beam({ scene, shaders, name: `city-told-${i}`, tint: [1, 0.1, 0.08] }));
    const cover = new LatticeSkin({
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
        skin: new LatticeSkin({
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
    const ground = new LatticeSkin({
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
            skin: new LatticeSkin({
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
            pulses: new LatticeSkin({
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
    const cars = new MoverSwarm({
        scene,
        shaders,
        voxels,
        name: 'city-cars',
        movers: roadCars(shown)
    });
    const boats = new MoverSwarm({
        scene,
        shaders,
        voxels,
        name: 'city-boats',
        movers: boatMovers()
    });
    const fleet = new BargeFleet({ ways: bargeWays(shown), partitions: PARTITIONS });
    const barges = new MoverSwarm({
        scene,
        shaders,
        voxels,
        name: 'city-barges',
        movers: fleet.movers
    });
    const watching = new EyeWatch({
        engine,
        view: eyes,
        menaced: [lattice, wild]
    });
    const towerHost = new TowerHost({ watch: watching });
    const atmosphere = new Atmosphere({
        scene,
        searchlights: Array.from({ length: SEARCHLIGHTS }, (_, i) => new Beam({ scene, shaders, name: `searchlight-${i}`, tint: [0.2, 0.8, 1] })),
        theme: CITY_THEME,
        turn: turn,
        districts,
        towns: towns,
        construction: construction,
        view: eyes
    });

    const holograms = new HologramBatch({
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
        owned,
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
