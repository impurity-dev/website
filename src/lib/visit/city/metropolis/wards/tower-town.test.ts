import { describeCubes } from '#lib/_test/cubes';
import { towerBlocks } from './tower-town';

describeCubes('the tower ward', towerBlocks, { least: 100 });
