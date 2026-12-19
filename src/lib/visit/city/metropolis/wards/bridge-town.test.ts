import { describeCubes } from '#lib/_test/cubes';
import { bridgeBlocks } from './bridge-town';

describeCubes('the bridge ward', bridgeBlocks, { least: 100 });
