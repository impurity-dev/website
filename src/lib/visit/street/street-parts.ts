import type { SceneContext } from '@babylonjs/lite';
import type { Rgb } from '#lib/content/locations';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { VoxelFactory } from '#lib/engine/voxels/lattice/factory';
import type { Crowd } from '#lib/visit/street/folk/crowd';
import type { StreetCubes } from './cubes';
import type { streetLine } from '#lib/visit/street/town/alive';
import type { spectacleMovers } from '#lib/visit/street/fx/spectacle';
import { hurlMovers } from '#lib/visit/street/fx/hurl-flight';
import type { stages } from '#lib/visit/street/plunge/plunge-stages';
import type { streetHolograms, streetScreens } from '#lib/visit/street/signage/ads';
import type { townHolograms } from '#lib/visit/street/signage/street-holograms';
import type { trainPanes } from '#lib/visit/street/fx/street-glass';
import { SteamEmitter } from '#lib/engine/effects/particles/steam';
import { LatticeSkin } from '#lib/engine/voxels/lattice/lattice-skin';
import { personFigure, posedStances } from '#lib/engine/voxels/figures/person';
import { passengerFigures, PASSENGERS } from '#lib/visit/street/folk/passengers';
import { PEOPLE } from '#lib/visit/street/folk/people';
import { townCars } from '#lib/visit/street/ways/traffic';
import type { StreetPeople } from '#lib/visit/street/street-people';
import { whiffOptions } from '#lib/visit/street/fx/whiff';
import { FigureSwarm, type Figure, type Stance } from '#lib/engine/voxels/figures/jointed-figures';
import { critters } from '#lib/visit/street/folk/critters';
import type { AlleyRats } from '#lib/visit/street/folk/rats';
import { birds, hoverCars } from '#lib/visit/street/town/sky';
import { ScreenBatch } from '#lib/engine/effects/surface/screen-batch';
import { ALLEYS, DARK, ventOf } from '#lib/visit/street/buildings/side-alleys';
import { HologramBatch } from '#lib/engine/effects/surface/hologram-batch';
import { Pane } from '#lib/engine/effects/surface/pane';
import { PaneBatch } from '#lib/engine/effects/surface/pane-batch';
import { MoverSwarm } from '#lib/engine/voxels/figures/movers';
import { NeonBatch, NeonSign, SIGN_FONT } from '#lib/engine/effects/light/neon';
import { StreetLamps, WELCOME_LAMPS } from '#lib/visit/street/signage/street-lamps';
import { Beam } from '#lib/engine/effects/light/beam';
import { STREET_FRAME } from './layout';
import { Throat } from '#lib/visit/street/plunge/throat';
import { riftAt } from '#lib/visit/street/fx/fall';
import { DebrisEmitter } from '#lib/engine/effects/particles/debris';
import { Dissolve } from '#lib/engine/effects/particles/shot-dissolve';
import { Rising, risingMovers } from '#lib/visit/street/plunge/rising';
import { Pursuer } from '#lib/visit/street/fx/pursuer';
import { tableOf } from '#lib/core/data/table';
import { CREW, CREW_WHO, type CrewWho } from '#lib/visit/street/crew/crew';
import { Crew } from '#lib/visit/street/crew/crew-fx';

/** What the mouth that pursues turns the city to as it eats it: an ember, over-bright for the bloom (never the deck's green). */
const MAW_COLOUR = [1.5, 0.3, 0.08] as const;

/** What each helper's laser takes turns to (over-bright, for a shader): VESPER's orange, ORIN's blue. */
const CREW_DISSOLVE: Readonly<Record<CrewWho, readonly [number, number, number]>> = { vesper: [1.6, 0.75, 0.1], orin: [0.1, 0.8, 1.7] };
import { TargetField } from '#lib/engine/effects/surface/target-field';
import { RiftDisc } from '#lib/visit/street/fx/rift';
import { SIGNS, STALL_STEAM, CAFE_STEAM, CUP_STEAM } from './street';

/** The street's own light while calm: the neon and the wash on its lower walls. */
const CALM: Rgb = [0.25, 0.85, 1];
/** Its light once the world has turned. */
const ANGRY: Rgb = [1, 0.04, 0.07];

/** What the street is made of: the cubes, the folk and the swarms, steam, lamps and signs. */
type Disposable = { dispose(): void };

export type StreetParts = {
    /** What the street lets go with itself. */
    owned: readonly Disposable[];
    skin: LatticeSkin;
    approach: LatticeSkin;
    passengers: FigureSwarm;
    crowd: FigureSwarm;
    regulars: FigureSwarm;
    chasers: FigureSwarm;
    /** VESPER and ORIN above you in the chase, and their lasers. */
    crew: Crew;
    life: MoverSwarm;
    moments: MoverSwarm;
    /** What is thrown at you on the runs: the one in the air drawn. */
    hurls: MoverSwarm;
    /** What may be thrown, each with the mover of its flight. */
    hurlMovers: ReturnType<typeof hurlMovers>;
    plunge: MoverSwarm;
    /** The tentacles, eyes and mouths that come up out of the chasm. */
    rising: Rising;
    adverts: HologramBatch;
    screens: ScreenBatch;
    vents: SteamEmitter[];
    cars: MoverSwarm;
    glass: PaneBatch;
    doorGlass: PaneBatch;
    debris: DebrisEmitter;
    /** What the shot takes, eaten away in the beam's colour. */
    dissolve: Dissolve;
    /** What a helper's laser takes: the same dissolve, VESPER's in orange and ORIN's in blue. */
    crewDissolve: Readonly<Record<CrewWho, Dissolve>>;
    /** The mouth that pursues you (`MOUTH-*`): told by the story where it is, it follows you along the street, eating the city in its own colour. */
    pursuer: Pursuer;
    /** What the visor has hold of, outlined in the world: scanned or attacked. */
    marks: TargetField;
    holograms: HologramBatch;
    steam: SteamEmitter;
    crema: SteamEmitter;
    cups: SteamEmitter[];
    whiffPlume: SteamEmitter;
    neon: NeonBatch;
    rift: RiftDisc;
    throat: Throat;
    lamps: StreetLamps;
};

/** What the parts are made from: what the street has made already, and how to make and own the rest. */
export type StreetPartsProps = {
    scene: SceneContext;
    shaders: ShaderLibrary;
    voxels: VoxelFactory;
    cubes: StreetCubes;
    folk: Crowd;
    line: ReturnType<typeof streetLine>;
    regularFigures: Figure[];
    chaserFigures: Figure[];
    flyers: ReturnType<typeof hoverCars>;
    rats: AlleyRats;
    momentMovers: ReturnType<typeof spectacleMovers>;
    stageList: ReturnType<typeof stages>;
    streetAds: ReturnType<typeof streetHolograms>;
    wallScreens: ReturnType<typeof streetScreens>;
    townAds: ReturnType<typeof townHolograms>;
    panes: ReturnType<typeof trainPanes>;
    steadyLight: boolean;
    /** Its people: the chasers stand as it first makes them from the pack. */
    people: StreetPeople;
};

export const buildStreetParts = (props: StreetPartsProps): StreetParts => {
    const {
        folk,
        line,
        regularFigures,
        chaserFigures,
        flyers,
        rats,
        momentMovers,
        stageList,
        streetAds,
        wallScreens,
        townAds,
        panes,
        steadyLight,
        scene,
        shaders,
        voxels,
        cubes,
        people
    } = props;
    /** What it makes and the street is to let go, in the order made. */
    const owned: Disposable[] = [];
    const own = <T extends Disposable>(part: T): T => {
        owned.push(part);
        return part;
    };
    const skin = new LatticeSkin({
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
    const approach = new LatticeSkin({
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
    const passengers = new FigureSwarm({
        scene,
        shaders,
        voxels,
        name: 'passengers',
        figures: passengerFigures(),
        stances: posedStances(PASSENGERS, STREET_FRAME, 0),
        accent: ANGRY,
        calm: CALM
    });
    const crowd = new FigureSwarm({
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
    const regulars = new FigureSwarm({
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
    const chasers = new FigureSwarm({
        scene,
        shaders,
        voxels,
        name: 'chasers',
        figures: chaserFigures,
        stances: people.chaserStances(),
        accent: ANGRY,
        calm: CALM
    });
    chasers.skin.setActive(false);
    own(chasers);
    const crewSwarm = new FigureSwarm({
        scene,
        shaders,
        voxels,
        name: 'crew',
        figures: CREW_WHO.map((who) => personFigure(CREW[who].look)),
        stances: CREW_WHO.map(() => ({ at: [0, -50, 0], facing: [0, 1], hidden: true }) as Stance),
        accent: [1, 0.7, 0.35],
        calm: [1, 0.7, 0.35]
    });
    crewSwarm.skin.setActive(false);
    own(crewSwarm);
    const crew = new Crew({
        swarm: crewSwarm,
        beams: {
            vesper: own(new Beam({ scene, shaders, name: 'crew-vesper', tint: CREW.vesper.tint })),
            orin: own(new Beam({ scene, shaders, name: 'crew-orin', tint: CREW.orin.tint }))
        },
        steady: steadyLight
    });
    const life = new MoverSwarm({
        scene,
        shaders,
        voxels,
        name: 'street-life',
        movers: [...flyers, ...birds(), ...critters(), ...rats.movers],
        accent: ANGRY,
        calm: CALM
    });
    own(life);
    const moments = new MoverSwarm({
        scene,
        shaders,
        voxels,
        name: 'street-moments',
        movers: momentMovers.map((m) => m.mover),
        accent: ANGRY,
        calm: CALM
    });
    own(moments);
    const thrownMovers = hurlMovers();
    const hurls = new MoverSwarm({
        scene,
        shaders,
        voxels,
        name: 'street-hurls',
        // (a flier's bolt is a mover of its own after all of them, so every slot keeps its number)
        movers: [...thrownMovers.map((m) => m.mover), ...thrownMovers.flatMap((m) => (m.bolt ? [m.bolt] : []))],
        accent: ANGRY,
        calm: CALM
    });
    hurls.skin.setActive(false);
    own(hurls);
    const rising = new MoverSwarm({ scene, shaders, voxels, name: 'street-rising', movers: risingMovers(), accent: ANGRY, calm: CALM });
    rising.skin.setActive(false);
    own(rising);
    const risen = new Rising({ swarm: rising });
    const plunge = new MoverSwarm({
        scene,
        shaders,
        voxels,
        name: 'street-plunge',
        movers: stageList.map((s) => s.mover),
        accent: ANGRY,
        calm: CALM
    });
    own(plunge);
    const adverts = new HologramBatch({
        scene,
        shaders,
        name: 'street-holograms',
        holograms: streetAds
    });
    own(adverts);
    const screens = new ScreenBatch({
        scene,
        shaders,
        name: 'street-screens',
        screens: wallScreens
    });
    own(screens);
    const vents = ALLEYS.filter((a) => a !== DARK).map((alley, i) => {
        const vent = new SteamEmitter({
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
    const cars = new MoverSwarm({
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
    const glass = new PaneBatch({
        scene,
        shaders,
        name: 'train-glass',
        panes: panes.map(() => new Pane())
    });
    const doorGlass = new PaneBatch({ scene, shaders, name: 'arcade-glass', panes: [new Pane(), new Pane()] });
    own(doorGlass);
    const debris = new DebrisEmitter({ scene, shaders, capacity: 260 });
    own(debris);
    const dissolve = new Dissolve({ scene, shaders, capacity: 360, reduced: props.steadyLight });
    own(dissolve);
    const crewDissolve = tableOf(CREW_WHO, (who) => {
        const taken = new Dissolve({ scene, shaders, capacity: 160, reduced: props.steadyLight, colour: CREW_DISSOLVE[who] });
        own(taken);
        return taken;
    });
    const eaten = new Dissolve({ scene, shaders, capacity: 200, reduced: props.steadyLight, colour: MAW_COLOUR });
    own(eaten);
    const blasts = new DebrisEmitter({ scene, shaders, capacity: 96 });
    own(blasts);
    const marks = new TargetField({ scene, shaders });
    own(marks);
    const holograms = new HologramBatch({
        scene,
        shaders,
        name: 'town-holograms',
        holograms: townAds.map((ad) => ad.hologram)
    });
    holograms.setActive(false);
    own(holograms);
    own(passengers);
    own(cars);
    own(glass);
    const steam = new SteamEmitter({
        scene,
        shaders,
        name: 'stall-steam',
        options: { ...STALL_STEAM, puffs: 46, life: 4.5, rise: 11, size: 2.6, strength: 0.42 }
    });
    const crema = new SteamEmitter({
        scene,
        shaders,
        name: 'cafe-steam',
        options: { ...CAFE_STEAM, puffs: 30, life: 3, rise: 3.6, size: 1.5, strength: 0.34 }
    });
    own(crema);
    const cups = CUP_STEAM.map((cup, i) => {
        const wisp = new SteamEmitter({
            scene,
            shaders,
            name: `cup-steam-${i}`,
            options: { ...cup, puffs: 22, life: 2.6, rise: 2.8, size: 0.95, strength: 0.24 }
        });
        own(wisp);
        return wisp;
    });
    const whiffPlume = new SteamEmitter({
        scene,
        shaders,
        name: 'whiff-steam',
        options: whiffOptions([0, 0, 0], steadyLight)
    });
    whiffPlume.setActive(false);
    own(whiffPlume);
    const neon = new NeonBatch({
        scene,
        shaders,
        name: 'street-signs',
        signs: SIGNS.map((sign) => new NeonSign(sign)),
        font: SIGN_FONT
    });
    own(neon);
    const rift = new RiftDisc({ scene, shaders, at: riftAt() });
    const throat = new Throat({ scene, shaders });
    own(throat);
    const lamps = own(
        new StreetLamps({
            welcome: WELCOME_LAMPS.map((_, i) => new Beam({ scene, shaders, name: `street-welcome-${i}`, tint: [1, 0.86, 0.6] })),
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
        owned,
        skin,
        approach,
        passengers,
        crowd,
        regulars,
        chasers,
        crew,
        life,
        moments,
        hurls,
        hurlMovers: thrownMovers,
        plunge,
        rising: risen,
        adverts,
        screens,
        vents,
        cars,
        glass,
        doorGlass,
        debris,
        dissolve,
        crewDissolve,
        pursuer: new Pursuer({ skin, eaten, blasts, steady: steadyLight }),
        marks,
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
