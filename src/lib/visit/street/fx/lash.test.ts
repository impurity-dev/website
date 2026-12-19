import { describeCubes, cubesOf } from '#lib/_test/cubes';
import { lash } from './lash';

describeCubes('the lash: lash', () => cubesOf(lash));
