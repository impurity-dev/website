/** What `city` shows the rest of the app: rules and data. No screens, no 3D. */
export { serveCity } from './serve';
export type { CityCommands, CityEvents, CityReplies } from './messages';
export { PLACES, BUILDINGS, STREETS, neighbours } from './plan';
export { AVATAR, createAvatar } from './avatar';
export type { Avatar } from './avatar';
export { landmarkNames, LANDMARKS, onFoot, SUMMIT_HEIGHT } from './nav';
export { landmark, route, hops, wayBetween, WAYS, type CityWay } from './nav';
export { rising, sinkAll, lengthOfWay, TERRAIN } from './terrain';
export { exposure, type Exposure, type Mark } from './exposure';
export { SPEED } from './nav';
export { pointAt, lengthOfLeg, type Leg } from '#lib/kit/waypoints';
export { SCENERY, scenery, type Scenery } from './scenery';
export { CITADEL_STONE } from './skyline/citadel';
