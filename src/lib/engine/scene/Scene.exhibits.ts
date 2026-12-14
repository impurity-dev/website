/** Scene pieces alone: the doorway sheet and the wormhole tunnel. */
import type { Pose } from '../cameras/director';
import { onPlinth, type Exhibit } from '../stage/plinth';
import { Doorway } from './doorway';
import { NO_WORMHOLE, Wormhole } from './wormhole';

const LOOP = 8;

const doorway = onPlinth('doorway', 'Doorway', ({ scene, shaders }) => {
	const sheet = new Doorway({
		scene,
		shaders,
		spec: { at: [0, 3.5, 0], facing: [0, 0, -1], half: [2.2, 3.5], tint: [0.4, 0.8, 1] }
	});
	let time = 0;
	return {
		update: (dt) => {
			time += dt;
			// it burns up and dies down, so the power can be seen at every level
			sheet.update(dt, 0.5 + 0.5 * Math.sin((time / LOOP) * Math.PI * 2));
		},
		dispose: sheet.dispose
	};
});

/** The tunnel forms round the camera, so the camera stays where it is made. */
const INSIDE: Pose = { position: [0, 3, 0], target: [0, 3, 10] };

const wormhole: Exhibit = {
	...onPlinth('wormhole', 'Wormhole', ({ scene, shaders }) => {
		const tunnel = new Wormhole({ scene, shaders });
		let time = 0;
		return {
			update: (dt) => {
				time += dt;
				const phase = (time % LOOP) / LOOP;
				tunnel.update(
					dt,
					{
						...NO_WORMHOLE,
						amount: Math.min(1, phase * 3),
						speed: 18,
						approach: Math.max(0, (phase - 0.6) / 0.4),
						flare: phase > 0.55 && phase < 0.65 ? 1 : 0,
						tint: [0.3, 0.8, 1],
						roll: time * 0.4,
						twist: 0.3
					},
					INSIDE
				);
			},
			dispose: tunnel.dispose
		};
	}),
	pose: INSIDE
};

export const sceneExhibits: readonly Exhibit[] = [doorway, wormhole];
