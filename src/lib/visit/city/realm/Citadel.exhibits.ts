/** The rock every ward stands on, alone: the `monolith` shader. */
import { type Exhibit } from '$lib/engine/stage/plinth';
import type { StageWorld } from '$lib/engine/stage/stage';
import { Plinth } from '$lib/engine/stage/plinth';
import { CitadelManager, generateCitadelVoxels } from './citadel';
import { createStormState } from './storm';

const citadel: Exhibit = {
	id: 'citadel',
	title: 'Citadel rock',
	pose: { position: [0, 160, -420], target: [0, 0, 0] },
	build: async ({ scene, shaders }: StageWorld) => {
		const rock = new CitadelManager({ scene, shaders, voxels: await generateCitadelVoxels() });
		const storm = createStormState();
		// no plinth floor: the rock is the ground
		return new Plinth(
			scene,
			[{ update: (dt) => rock.update(dt, storm), dispose: rock.dispose }],
			false
		);
	}
};

export const citadelExhibits: readonly Exhibit[] = [citadel];
