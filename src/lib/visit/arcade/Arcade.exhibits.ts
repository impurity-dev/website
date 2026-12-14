/** The arcade's cabinet screens alone, each playing its demo. */
import type { Exhibit } from '$lib/engine/stage/plinth';
import { onPlinth } from '$lib/engine/stage/plinth';
import { CabinetScreens, DEMO_SECONDS, SCREENS } from './screens';

const cabinets = onPlinth(
	'cabinets',
	'Cabinet screens',
	({ scene, shaders }) => {
		const row = new CabinetScreens({ scene, shaders });
		let time = DEMO_SECONDS * 2;
		return {
			update: (dt) => {
				time += dt;
				// each demo is played, runs its length, and is played again
				if (time >= DEMO_SECONDS * 2) {
					time = 0;
					SCREENS.forEach(({ id }) => row.play(id));
					row.glimpse();
				}
				row.update(dt);
			},
			dispose: row.dispose
		};
	},
	{ position: [0, 5, -16], target: [0, 5, 0] }
);

export const arcadeExhibits: readonly Exhibit[] = [cabinets];
