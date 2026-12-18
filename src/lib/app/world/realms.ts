import type { Make } from '#lib/core/make';
import type { SceneContext } from '@babylonjs/lite';
import type { Settings } from '#lib/core/settings';
import type { Realm } from '#lib/engine/scene/realm';
import type { VoxelFactory } from '#lib/engine/voxels/factory';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import { createAboutRealm, createContactRealm, createExperienceRealm, createProjectsRealm, createSkillsRealm } from '#lib/visit/city/places/world';
import { createSafehouseRealm } from '#lib/visit/later/world';

/** How a fight in a place ended, as the place tells it. */
export type Fought = { won: boolean; signal: number; landmarks: number };

/** What a realm is built from: the scene, and what to say if it holds a fight. */
export type RealmBuild = {
    scene: SceneContext;
    shaders: ShaderLibrary;
    voxels: VoxelFactory;
    /** Makes the parts a realm builds for itself. */
    make: Make;
    settings: Settings;
    /** Already named for the realm being built: it says `place.fought` with the realm's own id. */
    onFight: (result: Fought) => void;
};

/** One place the camera can travel to besides the city. */
export type RealmDef = {
    /** The realm's `id`: the section's name for a place, else its own. */
    id: string;
    create: (build: RealmBuild) => Realm;
};

/**
 * Every realm but the city, in the order they are built. A new place is one row here (and its
 * own file): nothing else lists them.
 */
export const REALMS: readonly RealmDef[] = [
    {
        id: 'about',
        create: ({ scene, shaders, voxels, make, onFight }) => createAboutRealm(scene, shaders, voxels, undefined, onFight, make)
    },
    {
        id: 'experience',
        create: ({ scene, shaders, voxels, make, onFight }) => createExperienceRealm(scene, shaders, voxels, undefined, onFight, make)
    },
    {
        id: 'projects',
        create: ({ scene, shaders, voxels, make, onFight }) => createProjectsRealm(scene, shaders, voxels, undefined, onFight, make)
    },
    {
        id: 'skills',
        create: ({ scene, shaders, voxels, make, onFight }) => createSkillsRealm(scene, shaders, voxels, undefined, onFight, make)
    },
    {
        id: 'contact',
        create: ({ scene, shaders, voxels, make, onFight }) => createContactRealm(scene, shaders, voxels, undefined, onFight, make)
    },
    {
        id: 'safehouse',
        create: ({ scene, shaders, voxels, make, settings }) => createSafehouseRealm(scene, shaders, voxels, settings, undefined, make)
    }
];

/** Build one realm of the registry, its fights told as `place.fought` of its own id. */
export const buildRealm = (def: RealmDef, build: Omit<RealmBuild, 'onFight'>, fought: (id: string) => RealmBuild['onFight']): Realm => {
    const realm = def.create({ ...build, onFight: fought(def.id) });
    if (realm.id !== def.id) throw new Error(`realm "${realm.id}" was registered as "${def.id}"`);
    return realm;
};
