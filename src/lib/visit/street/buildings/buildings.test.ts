import { describeCubes, cubesOf } from '#lib/_test/cubes';
import { behind, arcade, gate } from './buildings';

describeCubes('the street buildings: behind', () => cubesOf(behind));
describeCubes('the street buildings: arcade', () => cubesOf(arcade));
describeCubes('the street buildings: gate', () => cubesOf(gate));
