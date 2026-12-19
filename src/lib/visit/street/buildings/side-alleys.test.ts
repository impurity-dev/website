import { describeCubes, cubesOf } from '#lib/_test/cubes';
import { shadow, alleys, reaching } from './side-alleys';

describeCubes('the side alleys: shadow', () => cubesOf(shadow));
describeCubes('the side alleys: alleys', () => cubesOf(alleys));
describeCubes('the side alleys: reaching', () => cubesOf(reaching));
