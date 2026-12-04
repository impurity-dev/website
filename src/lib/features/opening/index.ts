/** What `opening` shows the rest of the app: rules and data. No screens, no 3D. */
export { directStory } from './direct';
export { SPEAKERS, type Place } from './script';
export { Story, story } from './story';
export { LOOKS, SPOTS, STREET, type LookId, type Spot } from './roam';
export type { OpeningCommands, OpeningReplies, OpeningEvents, StoryEvents } from './messages';
export { serveOpening } from './serve';
export type { Reply, Station, StoryFact, Where } from './story';
export {
	distanceTo,
	EYES,
	HARBOUR,
	pointOn,
	SHORE,
	SHORE_LENGTH,
	walkToward,
	type ShoreId,
	type Walk
} from './shore';
export { fromStreet, streetBlocks, STREET_FRAME } from './street';
