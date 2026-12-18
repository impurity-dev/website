import type { SceneContext } from '@babylonjs/lite';
import type { Settings } from '#lib/core/settings';
import type { Realm } from '#lib/engine/scene/realm';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import {
	createAboutRealm,
	createContactRealm,
	createExperienceRealm,
	createProjectsRealm,
	createSkillsRealm
} from '#lib/visit/city/places/world';
import { createSafehouseRealm } from '#lib/visit/later/world';

/** How a fight in a place ended, as the place tells it. */
export type Fought = { won: boolean; signal: number; landmarks: number };

/** What a realm is built from: the scene, and what to say if it holds a fight. */
export type RealmBuild = {
	scene: SceneContext;
	shaders: ShaderLibrary;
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
		create: ({ scene, shaders, onFight }) =>
			createAboutRealm(scene, shaders, undefined, onFight)
	},
	{
		id: 'experience',
		create: ({ scene, shaders, onFight }) =>
			createExperienceRealm(scene, shaders, undefined, onFight)
	},
	{
		id: 'projects',
		create: ({ scene, shaders, onFight }) =>
			createProjectsRealm(scene, shaders, undefined, onFight)
	},
	{
		id: 'skills',
		create: ({ scene, shaders, onFight }) =>
			createSkillsRealm(scene, shaders, undefined, onFight)
	},
	{
		id: 'contact',
		create: ({ scene, shaders, onFight }) =>
			createContactRealm(scene, shaders, undefined, onFight)
	},
	{
		id: 'safehouse',
		create: ({ scene, shaders, settings }) => createSafehouseRealm(scene, shaders, settings)
	}
];

/** Build one realm of the registry, its fights told as `place.fought` of its own id. */
export const buildRealm = (
	def: RealmDef,
	build: Omit<RealmBuild, 'onFight'>,
	fought: (id: string) => RealmBuild['onFight']
): Realm => {
	const realm = def.create({ ...build, onFight: fought(def.id) });
	if (realm.id !== def.id) throw new Error(`realm "${realm.id}" was registered as "${def.id}"`);
	return realm;
};
