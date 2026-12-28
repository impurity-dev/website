import type { SceneContext } from '@babylonjs/lite';
import type { Deed } from '#lib/kit/explore';
import type { Settings } from '#lib/core/runtime/settings';
import type { TickTimer } from '#lib/core/machine/tickable';
import type { Mood, Turn } from '#lib/engine/effects/turn';
import type { BuildShape } from '#lib/engine/effects/build';
import type { Vec3Tuple } from '#lib/engine/math/math';
import type { Era } from '#lib/engine/scene/realm';
import type { Sight } from '#lib/engine/scene/realm';
import type { PackedCubes } from '#lib/engine/scene/skyline';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { VoxelFactory } from '#lib/engine/voxels/lattice/factory';
import type { LatticeSkin } from '#lib/engine/voxels/lattice/lattice-skin';
import type { Random } from '#lib/engine/voxels/shapes';
import type { Live } from '#lib/sims/system';
import type { WardId } from '#lib/sims/topology';
import type { Roof } from '#lib/visit/city/metropolis/weather/rain';
import type { Hole } from '#lib/visit/city/metropolis/weather/ocean';
import type { Avatar } from '#lib/visit/city/metropolis/life/avatar';
import type { Rose } from './terrain';
import type { Scenery } from './scenery';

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
    /** The sky stays, but a chasm lies under the horizon (the street falling away). */
    chasm?(): boolean;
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
