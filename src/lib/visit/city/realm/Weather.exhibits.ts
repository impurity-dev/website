/** The city's weather alone: rain, the sea's spray and the sea. */
import { onPlinth, type Exhibit } from '$lib/engine/stage/plinth';
import { VoxelManager } from '$lib/engine/voxels/manager';
import { OceanManager } from './ocean';
import { RainManager } from './rain';
import { SprayManager } from './spray';
import { createStormState, type StormState } from './storm';

/** A flash every few seconds, so the light the storm throws can be seen on each piece. */
const flashing = () => {
	const storm = createStormState();
	let time = 0;
	return (dt: number): StormState => {
		time += dt;
		storm.flash = Math.max(0, 1 - ((time % 5) / 5) * 6);
		storm.position = [0, 30, 0];
		return storm;
	};
};

const rain = onPlinth('rain', 'Rain', ({ scene, shaders }) => {
	const streaks = new RainManager({ scene, shaders });
	const storm = flashing();
	streaks.setActive(true);
	return { update: (dt) => streaks.update(dt, storm(dt)), dispose: streaks.dispose };
});

const spray = onPlinth('spray', 'Sea spray', ({ scene, shaders }) => {
	const mist = new SprayManager({ scene, shaders });
	const storm = flashing();
	mist.setActive(true);
	return { update: (dt) => mist.update(dt, storm(dt)), dispose: mist.dispose };
});

const ocean = onPlinth(
	'ocean',
	'Ocean',
	({ scene, shaders }) => {
		const sea = new OceanManager({
			scene,
			shaders,
			voxelManager: new VoxelManager({ engine: scene.surface.engine }),
			size: 30,
			spacing: 3
		});
		const storm = flashing();
		sea.setActive(true);
		return { update: (dt) => sea.update(dt, storm(dt)), dispose: sea.dispose };
	},
	{ position: [0, 14, -40], target: [0, 0, 0] }
);

export const weatherExhibits: readonly Exhibit[] = [rain, spray, ocean];
