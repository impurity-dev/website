/**
 * The street's cubes, packed for the GPU: the most of anything in the world, so built off the
 * main thread where a worker can be made (here and now where not), and only once. Started as
 * early as can be (the click on "Hack in"), so it is ready when the world is built.
 */
import { packBlocks } from '$lib/engine/voxels/town';
import { streetBlocks, STREET_FRAME } from './street';

export type Packed = { matrices: Float32Array; count: number };

/** Build them, here. */
export const buildStreetCubes = (): Packed => packBlocks(streetBlocks(), STREET_FRAME);

let pending: Promise<Packed> | undefined;

/** Build them in a worker if one can be made, and only once. */
export const streetCubes = (): Promise<Packed> =>
	(pending ??= new Promise<Packed>((resolve) => {
		if (typeof Worker === 'undefined') return resolve(buildStreetCubes());
		const worker = new Worker(new URL('./cubes.worker.ts', import.meta.url), { type: 'module' });
		worker.onmessage = ({ data }: MessageEvent<Packed>) => {
			worker.terminate();
			resolve(data);
		};
		worker.onerror = () => {
			worker.terminate();
			resolve(buildStreetCubes());
		};
	}));
