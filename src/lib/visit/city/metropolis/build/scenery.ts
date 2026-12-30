/**
 * The heaviest of the city's building, done once and handed over whole: the country round the
 * city and the giants (half a million cells, already packed for the GPU) and the walking map's
 * ways (whose clearance checks take the longest). Off the main thread where workers exist, so
 * the page never freezes while the city is built behind it; here and now where they do not.
 */
import { LoadableMachine, LoadWork } from '#lib/core/machine/loadable';
import { packCells } from '#lib/engine/voxels/lattice/lattice';
import { cloudCells, colossiCells, nearCells, wildCells } from '#lib/visit/city/metropolis/skyline/spires';
import { LINKS, type Link } from '#lib/visit/city/metropolis/nav/nav';

type Packed = { matrices: Float32Array; count: number };
export type Scenery = { wild: Packed; colossi: Packed; links: Link[] };

/** Build it all, here. */
export const buildScenery = (): Scenery => ({
    wild: packCells([...wildCells(), ...nearCells()]),
    colossi: packCells([...colossiCells(), ...cloudCells()]),
    links: LINKS()
});

/** Build it in a worker if one can be made. */
const inWorker = () =>
    new Promise<Scenery>((resolve) => {
        if (typeof Worker === 'undefined') return resolve(buildScenery());
        const worker = new Worker(new URL('./scenery.worker.ts', import.meta.url), {
            type: 'module'
        });
        worker.onmessage = ({ data }: MessageEvent<Scenery>) => {
            worker.terminate();
            resolve(data);
        };
        worker.onerror = () => {
            worker.terminate();
            resolve(buildScenery());
        };
    });

/** The scenery, built once: a state's `needs` (`app/game/loading.ts`) starts it; the realm takes the value. */
class SceneryWork extends LoadWork<Scenery> {
    readonly id = 'scenery';
    run = inWorker;
}

// eslint-disable-next-line no-restricted-syntax -- one loadable for the page's life
export const SCENERY = new LoadableMachine({ work: new SceneryWork() });

export const scenery = (): Promise<Scenery> => SCENERY.load();
