/** Voxel creatures alone: the lattice's spires, drifts, tendrils and eyes, and people. */
import type { Rgb } from '$lib/content/locations';
import { onPlinth, type Exhibit } from '../stage/plinth';
import { FigureSwarm } from './figures';
import { eye, floating, spire, tendril, type Cell } from './lattice';
import { LatticeSkin } from './lattice-skin';
import { VoxelManager } from './manager';
import {
	dressed,
	posedFigure,
	posedStances,
	WEARS,
	wearOf,
	type Look,
	type Person,
	type Pose
} from './person';
import { WORLD_FRAME } from './town';

const ACCENT: Rgb = [1, 0.04, 0.07];

/** A creature made of lattice cells, in the lattice's own skin. */
const lattice = (id: string, title: string, make: () => Cell[], height = 12): Exhibit =>
	onPlinth(
		id,
		title,
		({ scene, shaders }) => {
			const skin = new LatticeSkin({
				scene,
				shaders,
				voxelManager: new VoxelManager({ engine: scene.surface.engine }),
				cells: make(),
				accent: ACCENT,
				name: `exhibit-${id}`
			});
			return { update: skin.update, setActive: skin.setActive, dispose: skin.dispose };
		},
		{ position: [0, height * 0.7, -height * 2.2], target: [0, height * 0.45, 0] }
	);

/** The first seed whose wear is `wear`, so each can be seen. */
const seedWearing = (wear: (typeof WEARS)[number]) => {
	for (let seed = 1; seed < 500; seed++) if (wearOf(seed) === wear) return seed;
	throw new Error(`no seed wears ${wear}`);
};

/** A row of people, each in `looks`, all in `pose`. */
const people = (id: string, title: string, pose: Pose, looks: readonly Look[]): Exhibit =>
	onPlinth(
		id,
		title,
		({ scene, shaders }) => {
			const row: Person[] = looks.map((look, i) => ({
				at: [(i - (looks.length - 1) / 2) * 3, 0, 0],
				faces: [0, -1],
				pose,
				look
			}));
			const swarm = new FigureSwarm({
				scene,
				shaders,
				name: `exhibit-${id}`,
				figures: row.map(posedFigure),
				stances: posedStances(row, WORLD_FRAME, 0)
			});
			let time = 0;
			return {
				update: (dt) => {
					time += dt;
					swarm.update(dt, posedStances(row, WORLD_FRAME, time));
				},
				dispose: swarm.dispose
			};
		},
		{ position: [0, 4, -14], target: [0, 3, 0] }
	);

const WEARING = WEARS.map((wear) => dressed(seedWearing(wear)));
const HEADS = (['hair', 'long', 'hood', 'cap'] as const).map((head, i) => dressed(i + 1, { head }));
const CARRYING = (['bag', 'pack', 'box', 'phone', 'ladle'] as const).map((carries, i) =>
	dressed(i + 7, { carries })
);

const POSES: readonly Pose[] = ['stand', 'umbrella', 'sit', 'work', 'play', 'strap', 'phone'];

export const voxelExhibits: readonly Exhibit[] = [
	lattice(
		'spire',
		'Spire',
		() =>
			spire({
				x: 0,
				z: 0,
				height: 36,
				radius: 5,
				ribs: 5,
				bend: 3,
				bulges: { count: 2, amount: 0.3 },
				seed: 3
			}),
		36
	),
	lattice('drift', 'Floating mass', () => floating({ x: 0, y: 10, z: 0, radius: 9, seed: 4 }), 18),
	lattice('tendril', 'Tendril', () =>
		tendril({
			from: [0, 0, 0],
			to: [16, 14, 0],
			sag: 4,
			thickness: 2,
			seed: 5,
			detail: { root: 3, sinew: 2, barbs: 12, pits: 7, hook: true }
		})
	),
	lattice('lattice-eye', 'Lattice eye', () => eye({ at: [0, 6, 0], toward: [0, -1] })),
	people('people-wears', 'People: what they wear', 'stand', WEARING),
	people('people-heads', 'People: heads', 'stand', HEADS),
	people('people-carrying', 'People: what they carry', 'stand', CARRYING),
	...POSES.map((pose) =>
		people(`people-${pose}`, `People: ${pose}`, pose, [dressed(2), dressed(9, { head: 'hood' })])
	)
];
