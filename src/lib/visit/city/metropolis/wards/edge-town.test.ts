import { describeCubes } from '#lib/_test/cubes';
import { edgeBlocks } from './edge-town';

describeCubes('the edge ward', edgeBlocks, { least: 100 });
