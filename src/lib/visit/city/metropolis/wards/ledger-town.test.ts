import { describeCubes } from '#lib/_test/cubes';
import { ledgerBlocks } from './ledger-town';

describeCubes('the ledger ward', ledgerBlocks, { least: 100 });
