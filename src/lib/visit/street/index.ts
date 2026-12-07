/** What `street` shows the rest of the app: the street as a place, where you stand in it, and its cubes. No screens, no 3D. */
export { LOOKS, SPOTS, STREET, type LookId, type Spot } from './roam';
export { streetCubes } from './cubes';
export { RIDE_SECONDS } from './train';
export { FALL_SECONDS, fallingAt, QUICK, RIFT, type Quick } from './fall';
export {
	LEGS,
	LEG_SECONDS,
	legOf,
	RUN_PACE,
	runSeconds,
	STRUCK_SECONDS,
	type Prize
} from './chase';
export {
	EYES as STREET_EYES,
	isRun,
	LOOK_AT,
	ridingAt,
	runEnds,
	runWay,
	standAt,
	STREET_LAYOUT,
	STREET_WAY,
	type Regard,
	type Stand
} from './stands';
