import { describeCubes } from '#lib/_test/cubes';
import { canalBlocks } from './canal-town';

describeCubes('the canal ward', canalBlocks, { least: 100 });
