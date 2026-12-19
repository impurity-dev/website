import { describeCubes } from '#lib/_test/cubes';
import { yardBlocks } from './yard-town';

describeCubes('the yard ward', yardBlocks, { least: 100 });
