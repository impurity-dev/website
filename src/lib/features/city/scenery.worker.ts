/** Builds the city's heaviest parts away from the page (see `scenery.ts`). */
import { buildScenery } from './scenery';

const built = buildScenery();
(self as unknown as Worker).postMessage(built, [
	built.wild.matrices.buffer,
	built.colossi.matrices.buffer,
	built.street.matrices.buffer
]);
