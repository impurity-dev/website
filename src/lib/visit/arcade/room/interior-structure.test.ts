import { describeCubes, cubesOf } from '#lib/_test/cubes';
import { shell, hall, walls, rigs } from './interior-structure';

describeCubes('the arcade structure: shell', () => cubesOf(shell));
describeCubes('the arcade structure: hall', () => cubesOf(hall));
describeCubes('the arcade structure: walls', () => cubesOf(walls));
describeCubes('the arcade structure: rigs', () => cubesOf(rigs));
