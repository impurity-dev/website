/**
 * What `waypoints` shows the rest of the app: places to stand as a table, the mesh of ways between
 * them, and the machine that walks it. Rules and data; no screens, no 3D.
 */
export { GaitMachine } from './nav-agent';
export { lengthOfLeg, pointAt, remaining, secondsFor, turnedAbout, upTo, walkThrough, type Leg, type LegKind, type Speeds } from './waypoint-legs';
export { NavMesh, type Hop } from './nav-mesh';
export { groundOf, Layout, type LayoutProps, type Route, type Table, type Waypoint } from './waypoint-table';
export { NavAgent, type Ground, type Passage, type Stance, type Told } from './nav-agent';
