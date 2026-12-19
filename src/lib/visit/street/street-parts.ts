import type { SceneContext } from '@babylonjs/lite';
import type { Rgb } from '#lib/content/locations';
import type { Make } from '#lib/core/make';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { VoxelFactory } from '#lib/engine/voxels/factory';
import type { Crowd } from '#lib/visit/street/folk/crowd';
import type { StreetCubes } from './cubes';
import type { streetLine } from './alive';
import type { spectacleMovers } from '#lib/visit/street/fx/spectacle';
import type { stages } from './plunge-stages';
import type { streetHolograms, streetScreens } from '#lib/visit/street/signage/ads';
import type { townHolograms } from '#lib/visit/street/signage/holograms';
import type { trainPanes } from '#lib/visit/street/fx/glass';
import { SteamEmitter } from '#lib/engine/effects/steam';
import { LatticeSkin } from '#lib/engine/voxels/lattice-skin';
import { posedStances } from '#lib/engine/voxels/person';
import { passengerFigures, PASSENGERS } from '#lib/visit/street/folk/passengers';
import { PEOPLE } from '#lib/visit/street/folk/people';
import { townCars } from '#lib/visit/street/ways/traffic';
import { whiffOptions } from '#lib/visit/street/fx/whiff';
import { FigureSwarm, type Figure, type Stance } from '#lib/engine/voxels/jointed-figures';
import { critters } from '#lib/visit/street/folk/critters';
import { birds, hoverCars } from './sky';
import { Screens } from '#lib/engine/effects/screens';
import { ALLEYS, DARK, ventOf } from '#lib/visit/street/buildings/side-alleys';
import { Holograms } from '#lib/engine/effects/holograms';
import { PaneGlass } from '#lib/engine/effects/glass';
import { MoverSwarm } from '#lib/engine/voxels/movers';
import { NeonSigns, SIGN_FONT } from '#lib/engine/effects/neon';
import { StreetLamps } from '#lib/visit/street/signage/lamps';
import { STREET_FRAME } from './layout';
import { Throat } from './throat';
import { riftAt } from '#lib/visit/street/fx/fall';
import { DebrisEmitter } from '#lib/engine/effects/debris';
import { RiftDisc } from '#lib/visit/street/fx/rift';
import { SIGNS, STALL_STEAM, CAFE_STEAM, CUP_STEAM } from './street';

/** The street's own light while calm: the neon and the wash on its lower walls. */
const CALM: Rgb = [0.25, 0.85, 1];
/** Its light once the world has turned. */
const ANGRY: Rgb = [1, 0.04, 0.07];

/** What the street is made of: the cubes, the folk and the swarms, steam, lamps and signs. */
export type StreetParts = {
    skin: LatticeSkin;
    approach: LatticeSkin;
    passengers: FigureSwarm;
    crowd: FigureSwarm;
    regulars: FigureSwarm;
    chasers: FigureSwarm;
    life: MoverSwarm;
    moments: MoverSwarm;
    plunge: MoverSwarm;
    adverts: Holograms;
    screens: Screens;
    vents: SteamEmitter[];
    cars: MoverSwarm;
    glass: PaneGlass;
    doorGlass: PaneGlass;
    debris: DebrisEmitter;
    holograms: Holograms;
    steam: SteamEmitter;
    crema: SteamEmitter;
    cups: SteamEmitter[];
    whiffPlume: SteamEmitter;
    neon: NeonSigns;
    rift: RiftDisc;
    throat: Throat;
    lamps: StreetLamps;
};

/** What the parts are made from: what the street has made already, and how to make and own the rest. */
export type StreetPartsProps = {
    make: Make;
    own: <T extends { dispose(): void }>(part: T) => T;
    scene: SceneContext;
    shaders: ShaderLibrary;
    voxels: VoxelFactory;
    cubes: StreetCubes;
    folk: Crowd;
    line: ReturnType<typeof streetLine>;
    regularFigures: Figure[];
    chaserFigures: Figure[];
    flyers: ReturnType<typeof hoverCars>;
    momentMovers: ReturnType<typeof spectacleMovers>;
    stageList: ReturnType<typeof stages>;
    streetAds: ReturnType<typeof streetHolograms>;
    wallScreens: ReturnType<typeof streetScreens>;
    townAds: ReturnType<typeof townHolograms>;
    panes: ReturnType<typeof trainPanes>;
    steadyLight: boolean;
    /** The chasers as they stand first (the street makes them from its pack). */
    chaserStances: () => Stance[];
};

export const buildStreetParts = (props: StreetPartsProps): StreetParts => {
    const {
        folk,
        line,
        regularFigures,
        chaserFigures,
        flyers,
        momentMovers,
        stageList,
        streetAds,
        wallScreens,
        townAds,
        panes,
        steadyLight,
        make,
        own,
        scene,
        shaders,
        voxels,
        cubes,
        chaserStances
    } = props;
    const skin = make(LatticeSkin, {
        scene,
        shaders,
        voxelManager: voxels,
        cells: cubes.street,
        accent: ANGRY,
        calm: CALM,
        name: 'street',
        shader: 'town',
        sway: 4
    });
    const approach = make(LatticeSkin, {
        scene,
        shaders,
        voxelManager: voxels,
        cells: cubes.approach,
        accent: ANGRY,
        calm: CALM,
        name: 'approach',
        shader: 'town',
        sway: 0
    });
    // nothing of the street's story reaches it: told once where the line runs
    approach.setMarks([0, 0, -1, -1], [-1, -1, -1, -1], line);
    approach.setActive(false);
    const passengers = make(FigureSwarm, {
        make,
        scene,
        shaders,
        voxels,
        name: 'passengers',
        figures: passengerFigures(),
        stances: posedStances(PASSENGERS, STREET_FRAME, 0),
        accent: ANGRY,
        calm: CALM
    });
    const crowd = make(FigureSwarm, {
        make,
        scene,
        shaders,
        voxels,
        name: 'crowd',
        figures: folk.figures,
        stances: folk.stances(),
        accent: ANGRY,
        calm: CALM
    });
    own(crowd);
    const regulars = make(FigureSwarm, {
        make,
        scene,
        shaders,
        voxels,
        name: 'regulars',
        figures: regularFigures,
        stances: posedStances(PEOPLE, STREET_FRAME, 0),
        accent: ANGRY,
        calm: CALM
    });
    own(regulars);
    const chasers = make(FigureSwarm, {
        make,
        scene,
        shaders,
        voxels,
        name: 'chasers',
        figures: chaserFigures,
        stances: chaserStances(),
        accent: ANGRY,
        calm: CALM
    });
    chasers.skin.setActive(false);
    own(chasers);
    const life = make(MoverSwarm, {
        make,
        scene,
        shaders,
        voxels,
        name: 'street-life',
        movers: [...flyers, ...birds(), ...critters()],
        accent: ANGRY,
        calm: CALM
    });
    own(life);
    const moments = make(MoverSwarm, {
        make,
        scene,
        shaders,
        voxels,
        name: 'street-moments',
        movers: momentMovers.map((m) => m.mover),
        accent: ANGRY,
        calm: CALM
    });
    own(moments);
    const plunge = make(MoverSwarm, {
        make,
        scene,
        shaders,
        voxels,
        name: 'street-plunge',
        movers: stageList.map((s) => s.mover),
        accent: ANGRY,
        calm: CALM
    });
    own(plunge);
    const adverts = make(Holograms, {
        scene,
        shaders,
        name: 'street-holograms',
        holograms: streetAds
    });
    own(adverts);
    const screens = make(Screens, {
        scene,
        shaders,
        name: 'street-screens',
        screens: wallScreens
    });
    own(screens);
    const vents = ALLEYS.filter((a) => a !== DARK).map((alley, i) => {
        const vent = make(SteamEmitter, {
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
        own(vent);
        return vent;
    });
    const cars = make(MoverSwarm, {
        make,
        scene,
        shaders,
        voxels,
        name: 'town-cars',
        movers: townCars(),
        accent: ANGRY,
        calm: CALM
    });
    cars.skin.setActive(false);
    cars.skin.setMarks([0, 0, -1, -1], [-1, -1, -1, -1], line);
    passengers.skin.setMarks([0, 0, -1, -1], [-1, -1, -1, -1], line);
    const glass = make(PaneGlass, {
        scene,
        shaders,
        name: 'train-glass',
        count: panes.length
    });
    const doorGlass = make(PaneGlass, { scene, shaders, name: 'arcade-glass', count: 2 });
    own(doorGlass);
    const debris = make(DebrisEmitter, { scene, shaders, capacity: 260 });
    own(debris);
    const holograms = make(Holograms, {
        scene,
        shaders,
        name: 'town-holograms',
        holograms: townAds
    });
    holograms.setActive(false);
    own(holograms);
    own(passengers);
    own(cars);
    own(glass);
    const steam = make(SteamEmitter, {
        scene,
        shaders,
        name: 'stall-steam',
        options: { ...STALL_STEAM, puffs: 46, life: 4.5, rise: 11, size: 2.6, strength: 0.42 }
    });
    const crema = make(SteamEmitter, {
        scene,
        shaders,
        name: 'cafe-steam',
        options: { ...CAFE_STEAM, puffs: 30, life: 3, rise: 3.6, size: 1.5, strength: 0.34 }
    });
    own(crema);
    const cups = CUP_STEAM.map((cup, i) => {
        const wisp = make(SteamEmitter, {
            scene,
            shaders,
            name: `cup-steam-${i}`,
            options: { ...cup, puffs: 22, life: 2.6, rise: 2.8, size: 0.95, strength: 0.24 }
        });
        own(wisp);
        return wisp;
    });
    const whiffPlume = make(SteamEmitter, {
        scene,
        shaders,
        name: 'whiff-steam',
        options: whiffOptions([0, 0, 0], steadyLight)
    });
    whiffPlume.setActive(false);
    own(whiffPlume);
    const neon = make(NeonSigns, {
        scene,
        shaders,
        name: 'street-signs',
        signs: SIGNS,
        font: SIGN_FONT
    });
    own(neon);
    const rift = make(RiftDisc, { scene, shaders, at: riftAt() });
    const throat = make(Throat, { scene, shaders });
    own(throat);
    const lamps = own(
        make(StreetLamps, {
            make,
            scene,
            shaders,
            lit: [skin, crowd.skin, regulars.skin, chasers.skin, life.skin],
            steady: steadyLight
        })
    );
    if (steadyLight) skin.holdStill();
    own(skin);
    own(approach);
    own(steam);
    own(rift);
    return {
        skin,
        approach,
        passengers,
        crowd,
        regulars,
        chasers,
        life,
        moments,
        plunge,
        adverts,
        screens,
        vents,
        cars,
        glass,
        doorGlass,
        debris,
        holograms,
        steam,
        crema,
        cups,
        whiffPlume,
        neon,
        rift,
        throat,
        lamps
    };
};
