/**
 * The street's cubes, and those of the way in to it, packed for the GPU: the most of anything in
 * the world, so built off the main thread where a worker can be made (here and now where not),
 * and only once. Started as early as can be (the click on "Hack in"), so they are ready when the
 * world is built.
 */
import { LoadableMachine, LoadWork } from '#lib/core/machine/loadable';
import { packBlocks } from '#lib/engine/voxels/town';
import { approachBlocks } from '#lib/visit/street/rail/rail-approach';
import { streetBlocks, STREET_FRAME } from './street';

type Packed = { matrices: Float32Array; count: number };
export type StreetCubes = { street: Packed; approach: Packed };

/** Build them, here. */
export const buildStreetCubes = (): StreetCubes => ({
    street: packBlocks(streetBlocks(), STREET_FRAME),
    approach: packBlocks(approachBlocks(), STREET_FRAME)
});

/** Build them in a worker if one can be made. */
const inWorker = () =>
    new Promise<StreetCubes>((resolve) => {
        if (typeof Worker === 'undefined') return resolve(buildStreetCubes());
        const worker = new Worker(new URL('./cubes.worker.ts', import.meta.url), {
            type: 'module'
        });
        worker.onmessage = ({ data }: MessageEvent<StreetCubes>) => {
            worker.terminate();
            resolve(data);
        };
        worker.onerror = () => {
            worker.terminate();
            resolve(buildStreetCubes());
        };
    });

/** The cubes, built once: a state's `needs` (`app/game/loading.ts`) starts it; the set takes the value. */
class StreetCubesWork extends LoadWork<StreetCubes> {
    readonly id = 'street-cubes';
    run = inWorker;
}

// eslint-disable-next-line no-restricted-syntax -- one loadable for the page's life
export const STREET_CUBES = new LoadableMachine({ work: new StreetCubesWork() });

export const streetCubes = (): Promise<StreetCubes> => STREET_CUBES.load();
