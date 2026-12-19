import { describeCubes } from '#lib/_test/cubes';
import { marketBlocks } from './market-town';

describeCubes('the market ward', marketBlocks, { least: 100 });
