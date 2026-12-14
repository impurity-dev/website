/** The arcade's cabinet screens alone, each playing its demo. */
import { controlsFor, type Control } from '$lib/engine/stage/controls';
import type { Exhibit } from '$lib/engine/stage/plinth';
import { onPlinth } from '$lib/engine/stage/plinth';
import { CabinetScreens, DEMO_SECONDS, SCREENS } from './screens';

const classOf = controlsFor('class');
const showcase = controlsFor('showcase');

const controls: readonly Control[] = [
	classOf.select(
		'play',
		'all',
		['all', ...SCREENS.map((s) => s.id)],
		'Which cabinet’s demo is played (each runs its length, DEMO_SECONDS).',
		{
			on: 'CabinetScreens.play(id)',
			live: true
		}
	),
	classOf.boolean(
		'glimpse',
		true,
		'Show the eye for a frame, a moment into PACKET RUN’s demo (the tell).',
		{
			on: 'CabinetScreens.glimpse()',
			live: true
		}
	),
	showcase.number(
		'every',
		DEMO_SECONDS * 2,
		[DEMO_SECONDS, 60],
		'Seconds before the demo is played again.',
		{
			live: true
		}
	)
];

const cabinets = onPlinth(
	'cabinets',
	'Cabinet screens',
	({ scene, shaders }, v) => {
		const row = new CabinetScreens({ scene, shaders });
		let time = Infinity;
		return {
			update: (dt) => {
				time += dt;
				// each demo is played, runs its length, and is played again
				if (time >= Number(v.every)) {
					time = 0;
					SCREENS.forEach(({ id }) => {
						if (v.play === 'all' || v.play === id) row.play(id);
					});
					if (v.glimpse) row.glimpse();
				}
				row.update(dt);
			},
			dispose: row.dispose
		};
	},
	{ position: [0, 5, -16], target: [0, 5, 0] },
	{ thing: 'CabinetScreens', controls }
);

export const arcadeExhibits: readonly Exhibit[] = [cabinets];
