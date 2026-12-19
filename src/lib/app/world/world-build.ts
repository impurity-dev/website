import type { SceneContext } from '@babylonjs/lite';
import type { Make } from '#lib/core/make';
import type { Settings } from '#lib/core/settings';
import type { TickTimer } from '#lib/core/tickable';
import { breathe } from '#lib/core/time';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { VoxelFactory } from '#lib/engine/voxels/factory';
import type { Realm } from '#lib/engine/scene/realm';
import type { Live } from '#lib/sims/system';
import type { Avatar, Scenery } from '#lib/visit/city/metropolis/index';
import type { CityRealm, CityRealmProps } from '#lib/visit/city/metropolis/world';
import { arcadeFrame, type StreetSet } from '#lib/visit/street/world';
import type { Husk, StreetCubes } from '#lib/visit/street';
import type { EventBus } from '#lib/core/messaging/bus';
import type { Events } from '#lib/app/messages';
import type { WorldParts } from './parts';
import { buildRealm, REALMS, type Fought } from './realms';

/** What the world's sets are made of, handed in once it has all loaded. */
export type WorldAssets = {
    cubes: StreetCubes;
    scenery: Scenery;
    stone: CityRealmProps['stone'];
};

export type WorldBuild = {
    parts: WorldParts;
    scene: SceneContext;
    shaders: ShaderLibrary;
    voxels: VoxelFactory;
    make: Make;
    settings: Settings;
    events: EventBus<Events>;
    assets: WorldAssets;
    live: Live;
    avatar: Avatar;
    time: TickTimer;
};

/**
 * Builds every realm of the world, one at a time, the page painting between them (the identity
 * scan is animating over this and must not freeze). `keep` takes each as it is made. The street
 * you arrive in stands in the city's world: made first, then handed to the city.
 */
export const buildWorld = async (build: WorldBuild, keep: (realm: Realm) => void, husked: readonly Husk[]): Promise<{ street: StreetSet; hub: CityRealm }> => {
    const { parts, scene, shaders, voxels, make, settings, assets } = build;
    const street = await parts.street({ scene, shaders, voxels, make, settings, cubes: assets.cubes });
    street.husks(husked);
    const arcade = parts.arcade({
        scene,
        shaders,
        voxels,
        make,
        frame: arcadeFrame,
        settings,
        onLap: (lap) => build.events.emit('arcade.lapped', lap)
    });
    const hub = await parts.city({
        scene,
        shaders,
        voxels,
        make,
        districts: [street, arcade],
        settings,
        engine: build.live,
        body: build.avatar,
        time: build.time,
        stone: assets.stone,
        built: assets.scenery
    });
    keep(hub);
    hub.setActive(true);
    await breathe();
    const fought = (place: string) => (r: Fought) => build.events.emit('place.fought', { place, ...r });
    for (const def of REALMS) {
        const realm = buildRealm(def, { scene, shaders, voxels, make, settings }, fought);
        keep(realm);
        realm.setActive(false);
        await breathe();
    }
    return { street, hub };
};
