/**
 * What `waypoints` shows the rest of the app: places to stand as a table, the mesh of ways between
 * them, and the machine that walks it. Rules and data; no screens, no 3D.
 */
export { createGait } from './traveller';
export {
	lengthOfLeg,
	pointAt,
	remaining,
	secondsFor,
	turnedAbout,
	upTo,
	walkThrough,
	type Leg,
	type LegKind,
	type Speeds
} from './legs';
export { Mesh, type Hop } from './mesh';
export { groundOf, layout, type Layout, type Route, type Table, type Waypoint } from './table';
export {
	Traveller,
	type Ground,
	type Passage,
	type Spot,
	type Stance,
	type Told
} from './traveller';
