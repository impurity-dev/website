import { describeCubes } from '#lib/_test/cubes';
import { westBlocks } from './west-town';

describeCubes('the west ward', westBlocks, { least: 100 });
