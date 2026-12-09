/** Packs the street's cubes away from the page (see `cubes.ts`). */
import { buildStreetCubes } from './cubes';

const built = buildStreetCubes();
(self as unknown as Worker).postMessage(built, [
	built.street.matrices.buffer,
	built.approach.matrices.buffer
]);
