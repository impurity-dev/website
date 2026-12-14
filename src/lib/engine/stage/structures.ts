/**
 * Voxel structures alone: a function that makes cubes (`Block[]`) or voxels (`Voxel[]`) drawn
 * in the skin the game draws them in, with the camera framed on them. If a structure cannot be
 * made by a call with no world round it, it is not a unit yet: that is the thing to refactor.
 */
import type { Rgb } from '$lib/content/locations';
import type { Pose } from '../cameras/director';
import type { Vec3Tuple } from '../shared/math';
import { LatticeSkin } from '../voxels/lattice-skin';
import { VoxelManager } from '../voxels/manager';
import { PLACE_SCALE } from '../voxels/latticed';
import { PlaceSkin } from '../voxels/place-skin';
import type { Voxel } from '../voxels/block';
import type { Cell } from '../voxels/lattice';
import { packBlocks, WORLD_FRAME, type Block, type Frame } from '../voxels/town';
import { Plinth, type Exhibit } from './plinth';

const ACCENT: Rgb = [1, 0.04, 0.07];

/** A camera pose looking at the middle of `points` from far enough to see them all. */
export const frameOf = (points: Iterable<Vec3Tuple>): Pose => {
	const low: Vec3Tuple = [Infinity, Infinity, Infinity];
	const high: Vec3Tuple = [-Infinity, -Infinity, -Infinity];
	for (const p of points)
		for (let i = 0; i < 3; i++) {
			low[i] = Math.min(low[i], p[i]);
			high[i] = Math.max(high[i], p[i]);
		}
	if (low[0] === Infinity) return { position: [0, 8, -20], target: [0, 2, 0] };
	const middle = low.map((v, i) => (v + high[i]) / 2) as Vec3Tuple;
	const radius = Math.max(4, Math.hypot(...high.map((v, i) => (v - low[i]) / 2)));
	const away = Math.hypot(0.4, 0.45, 1);
	const reach = radius * 2.2;
	return {
		position: [
			middle[0] + (0.4 / away) * reach,
			middle[1] + (0.45 / away) * reach,
			middle[2] - (1 / away) * reach
		],
		target: middle
	};
};

/** Cubes laid on their own grid, carried into the world by `frame`, drawn as the town draws them. */
export const blocksExhibit = (
	id: string,
	title: string,
	make: () => Block[],
	frame: Frame = WORLD_FRAME
): Exhibit => ({
	id,
	title,
	framed: true,
	size: () => make().length,
	build: ({ scene, shaders }) => {
		const blocks = make();
		const cells = packBlocks(blocks, frame);
		const skin = new LatticeSkin({
			scene,
			shaders,
			voxelManager: new VoxelManager({ engine: scene.surface.engine }),
			cells,
			accent: ACCENT,
			name: `exhibit-${id}`,
			shader: 'town',
			sway: 0
		});
		const pose = frameOf(blocks.map((b) => frame.at(b.at)));
		return new Plinth(scene, [skin], false, () => pose);
	}
});

/** Voxels in the world, drawn as a place draws them. */
export const voxelsExhibit = (
	id: string,
	title: string,
	make: () => Voxel[],
	{ edge = [0.25, 0.85, 1], scale }: { edge?: Rgb; scale?: number } = {}
): Exhibit => ({
	id,
	title,
	framed: true,
	size: () => make().length,
	build: ({ scene, shaders }) => {
		const voxels = make();
		const skin = new PlaceSkin({
			scene,
			shaders,
			name: `exhibit-${id}`,
			groups: [voxels],
			edge,
			scale
		});
		skin.setGroup(0, 0, true);
		const grown = scale ?? PLACE_SCALE;
		const pose = frameOf(voxels.map((v) => v.p.map((c) => c * grown) as Vec3Tuple));
		return new Plinth(scene, [skin], false, () => pose);
	}
});

/** Lattice cells (spires, tendrils, pods), drawn as the lattice draws them. */
export const cellsExhibit = (
	id: string,
	title: string,
	make: () => Cell[],
	skin: { shader?: 'lattice' | 'pods'; states?: number } = {}
): Exhibit => ({
	id,
	title,
	framed: true,
	size: () => make().length,
	build: ({ scene, shaders }) => {
		const cells = make();
		const lattice = new LatticeSkin({
			scene,
			shaders,
			voxelManager: new VoxelManager({ engine: scene.surface.engine }),
			cells,
			accent: ACCENT,
			name: `exhibit-${id}`,
			...skin
		});
		const pose = frameOf(cells.map((c) => c.at));
		return new Plinth(scene, [lattice], false, () => pose);
	}
});
