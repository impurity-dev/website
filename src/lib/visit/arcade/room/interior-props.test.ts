import { describeCubes, cubesOf } from '#lib/_test/cubes';
import { claw, booth, change, counter, scores, back } from './interior-props';

describeCubes('the arcade props: claw', () => cubesOf(claw));
describeCubes('the arcade props: booth', () => cubesOf(booth));
describeCubes('the arcade props: change', () => cubesOf(change));
describeCubes('the arcade props: counter', () => cubesOf(counter));
describeCubes('the arcade props: scores', () => cubesOf(scores));
describeCubes('the arcade props: back', () => cubesOf(back));
