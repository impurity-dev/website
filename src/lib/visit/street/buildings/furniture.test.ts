import { describeCubes, cubesOf } from '#lib/_test/cubes';
import { road, pavements, vending, stall, overhead, tentacles, brackets } from './furniture';

describeCubes('the street furniture: road', () => cubesOf(road));
describeCubes('the street furniture: pavements', () => cubesOf(pavements));
describeCubes('the street furniture: vending', () => cubesOf(vending));
describeCubes('the street furniture: stall', () => cubesOf(stall));
describeCubes('the street furniture: overhead', () => cubesOf(overhead));
describeCubes('the street furniture: tentacles', () => cubesOf(tentacles));
describeCubes('the street furniture: brackets', () => cubesOf(brackets));
