/**
 * The heaviest of the city's building, done once and handed over whole: the country round the
 * city and the giants (half a million cells, already packed for the GPU) and the walking map's
 * ways (whose clearance checks take the longest). Off the main thread where workers exist, so
 * the page never freezes while the city is built behind it; here and now where they do not.
 */
import { packCells } from '$lib/engine/voxels/lattice';
import { cloudCells, colossiCells, nearCells, wildCells } from './spires';
import { LINKS, type Link } from './nav';
import { packBlocks } from '$lib/engine/voxels/town';
import { streetBlocks, STREET_FRAME } from '$lib/features/opening';

export type Packed = { matrices: Float32Array; count: number };
export type Scenery = { wild: Packed; colossi: Packed; street: Packed; links: Link[] };

/** Build it all, here. */
export const buildScenery = (): Scenery => ({
	wild: packCells([...wildCells(), ...nearCells()]),
	colossi: packCells([...colossiCells(), ...cloudCells()]),
	// the street you land in, a proper voxel city: the most cubes of all, so built here too
	street: packBlocks(streetBlocks(), STREET_FRAME),
	links: LINKS()
});

let pending: Promise<Scenery> | undefined;

/** Build it in a worker if one can be made, and only once. */
export const scenery = (): Promise<Scenery> =>
	(pending ??= new Promise<Scenery>((resolve) => {
		if (typeof Worker === 'undefined') return resolve(buildScenery());
		const worker = new Worker(new URL('./scenery.worker.ts', import.meta.url), { type: 'module' });
		const fallBack = () => {
			worker.terminate();
			resolve(buildScenery());
		};
		worker.onmessage = ({ data }: MessageEvent<Scenery>) => {
			worker.terminate();
			resolve(data);
		};
		worker.onerror = fallBack;
	}));
