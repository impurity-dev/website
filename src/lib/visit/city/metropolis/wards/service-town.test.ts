import { describeCubes } from '#lib/_test/cubes';
import { serviceBlocks } from './service-town';

describeCubes('the service ward', serviceBlocks, { least: 100 });
