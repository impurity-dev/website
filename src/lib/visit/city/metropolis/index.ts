/** What `city` shows the rest of the app: rules and data. No screens, no 3D. */
export { serveCity } from './serve';
export type { CityCommands, CityEvents, CityReplies } from './messages';
export { PLACES, BUILDINGS, STREETS, neighbours } from '#lib/visit/city/metropolis/nav/plan';
export { AVATAR, createAvatar } from '#lib/visit/city/metropolis/life/avatar';
export type { Avatar } from '#lib/visit/city/metropolis/life/avatar';
export { landmarkNames, LANDMARKS, onFoot, SUMMIT_HEIGHT } from '#lib/visit/city/metropolis/nav/nav';
export { landmark, route, hops, wayBetween, WAYS, type CityWay } from '#lib/visit/city/metropolis/nav/nav';
export { rising, sinkAll, lengthOfWay, TERRAIN } from '#lib/visit/city/metropolis/build/terrain';
export { exposure, type Exposure, type Mark } from '#lib/visit/city/metropolis/look/exposure';
export { SPEED } from '#lib/visit/city/metropolis/nav/nav';
export { pointAt, lengthOfLeg, type Leg } from '#lib/kit/waypoints';
export { SCENERY, scenery, type Scenery } from '#lib/visit/city/metropolis/build/scenery';
export { CITADEL_STONE } from './skyline/citadel';
