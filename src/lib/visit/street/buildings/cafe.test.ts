import { describeCubes, cubesOf } from '#lib/_test/cubes';
import { cafe } from './cafe';

describeCubes('the café: cafe', () => cubesOf(cafe));
