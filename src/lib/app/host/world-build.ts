import type { SceneContext } from '@babylonjs/lite';
import type { Settings } from '#lib/core/runtime/settings';
import type { TickTimer } from '#lib/core/machine/tickable';
import { breathe } from '#lib/core/data/time';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { VoxelFactory } from '#lib/engine/voxels/lattice/factory';
import type { Realm } from '#lib/engine/scene/realm';
import type { Live } from '#lib/sims/system';
import type { Avatar } from '#lib/visit/city/metropolis/index';
import type { CityRealm } from '#lib/visit/city/metropolis/world';
import { arcadeFrame, type StreetSet } from '#lib/visit/street/world';
import type { Husk } from '#lib/visit/street';
import type { Sends } from '#lib/core/messaging/channels';
import type { AppCommands, AppReplies } from '#lib/app/game/loading';
import type { EventChannel } from '#lib/core/messaging/channels';
import type { Events } from '#lib/app/stage/messages';
import type { WorldParts } from './host-parts';
import { buildRealm, REALMS, type Fought } from './realms';

/** What the world asks of the app: the street's cubes and the city's scenery and stone (`app/game/loading.ts`). */
export type WorldApp = Sends<AppCommands, AppReplies>;

export type WorldBuild = {
    parts: WorldParts;
    scene: SceneContext;
    shaders: ShaderLibrary;
    voxels: VoxelFactory;
    settings: Settings;
    events: EventChannel<Events>;
    /** Where it asks for what it is built from. */
    app: WorldApp;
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
    const { parts, scene, shaders, voxels, settings, app } = build;
    // the face the signs are lettered in comes first; failing, the system's will do
    const [cubes, built, stone] = await Promise.all([
        app.ask('load.cubes', {}),
        app.ask('load.scenery', {}),
        app.ask('load.stone', {}),
        app.ask('load.face', {})?.catch(() => undefined)
    ]);
    const street = await parts.street({ scene, shaders, voxels, settings, cubes: cubes! });
    street.husks(husked);
    const arcade = parts.arcade({
        scene,
        shaders,
        voxels,
        frame: arcadeFrame,
        settings,
        onLap: (lap) => build.events.emit('arcade.lapped', lap)
    });
    const hub = await parts.city({
        scene,
        shaders,
        voxels,
        districts: [street, arcade],
        settings,
        engine: build.live,
        body: build.avatar,
        time: build.time,
        stone: stone!,
        built: built!
    });
    keep(hub);
    hub.setActive(true);
    await breathe();
    const fought = (place: string) => (r: Fought) => build.events.emit('place.fought', { place, ...r });
    for (const def of REALMS) {
        const realm = buildRealm(def, { scene, shaders, voxels, settings }, fought);
        keep(realm);
        realm.setActive(false);
        await breathe();
    }
    return { street, hub };
};
