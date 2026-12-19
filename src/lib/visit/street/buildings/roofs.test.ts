import { describeCubes, cubesOf } from '#lib/_test/cubes';
import { roofs } from './roofs';

describeCubes('the roofs: roofs', () => cubesOf(roofs));
