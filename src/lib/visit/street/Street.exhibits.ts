/** Street pieces alone: the portal's rift and the great mouth's throat. */
import type { Pose } from '$lib/engine/cameras/director';
import { onPlinth, type Exhibit } from '$lib/engine/stage/plinth';
import { MoverSwarm } from '$lib/engine/voxels/movers';
import { critters } from './critters';
import { RIFT } from './fall';
import { RiftDisc } from './rift';
import { Throat, throatMatrix } from './throat';

const LOOP = 10;

const rift = onPlinth(
	'rift',
	'Portal rift',
	({ scene, shaders }) => {
		const disc = new RiftDisc({ scene, shaders, at: [0, 0.2, 0] });
		let time = 0;
		return {
			update: (dt) => {
				time += dt;
				// the seconds since it began to open, so it opens, holds and starts over
				disc.update(dt, time % LOOP);
			},
			setActive: disc.setActive,
			dispose: disc.dispose
		};
	},
	{ position: [0, RIFT.radius * 1.2, -RIFT.radius * 1.6], target: [0, 0, 0] }
);

/** The throat is fixed in the street, so the camera goes to it. */
const [x, y, z] = throatMatrix().slice(12, 15);
const THROAT_POSE: Pose = { position: [x, y + 14, z - 30], target: [x, y, z] };

const throat = onPlinth(
	'throat',
	'Great mouth throat',
	({ scene, shaders }) => {
		const mouth = new Throat({ scene, shaders });
		let time = 0;
		return {
			update: (dt) => {
				time += dt;
				mouth.update(dt, time % LOOP);
			},
			setActive: mouth.setActive,
			dispose: mouth.dispose
		};
	},
	THROAT_POSE
);

/** The cats on the vending machines and the paper on the road: the camera goes to the first cat. */
const movers = critters();
const [cx, cy, cz] = movers[0].way[0];
const critter = onPlinth(
	'critters',
	'Street critters',
	({ scene, shaders }) => {
		const swarm = new MoverSwarm({ scene, shaders, name: 'exhibit-critters', movers });
		return { update: swarm.update, dispose: swarm.dispose };
	},
	{ position: [cx, cy + 4, cz - 9], target: [cx, cy + 1, cz] }
);

export const streetExhibits: readonly Exhibit[] = [rift, throat, critter];
