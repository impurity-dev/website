/** Your arms and legs alone: each act and each move, played again and again. */
import type { Pose } from '../cameras/director';
import { onPlinth, type Exhibit } from '../stage/plinth';
import { ARM_ACTS, ARM_LASTS } from './acts';
import { ViewBody } from './body';
import { LEG_LASTS, LEG_MOVES } from './legs';

/** The arms hang off the camera, so it stays where it was made. */
const POSE: Pose = { position: [0, 2, 0], target: [0, 2, 10] };
const SIZE = { width: 1600, height: 900 } as const;

const body = (
	id: string,
	title: string,
	play: (body: ViewBody) => void,
	every: number
): Exhibit => ({
	...onPlinth(id, title, ({ scene, shaders }) => {
		const arms = new ViewBody({ scene, shaders });
		let time = every;
		return {
			update: (dt) => {
				// the act begins, runs its length, and begins again
				time += dt;
				if (time >= every) {
					time = 0;
					play(arms);
				}
				arms.update(dt, {
					...SIZE,
					walked: 0,
					yaw: 0,
					pitch: 0,
					eye: 2,
					still: false,
					hidden: false
				});
			},
			dispose: arms.dispose
		};
	}),
	pose: POSE
});

export const armExhibits: readonly Exhibit[] = [
	body('arms-rest', 'Arms: at rest', (arms) => arms.raise(false), 4),
	body('arms-deck', 'Arms: the wrist deck raised', (arms) => arms.raise(true), 4),
	...ARM_ACTS.map((act) =>
		body(`arm-${act}`, `Arm: ${act}`, (arms) => arms.act(act, [0.5, 0.45]), ARM_LASTS[act] + 1)
	),
	...LEG_MOVES.map((move) =>
		body(`leg-${move}`, `Legs: ${move}`, (arms) => arms.move(move), LEG_LASTS[move] + 1)
	)
];
