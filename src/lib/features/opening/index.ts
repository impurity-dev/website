/** What `opening` shows the rest of the app: rules and data. No screens, no 3D. */
export { directStory } from './direct';
export { SPEAKERS } from './script';
export { Story, story } from './story';
export { facingOutside, LOOKS, SPOTS, type LookId, type Spot } from './outside';
export type { OpeningCommands, OpeningReplies, StoryEvents } from './messages';
export { serveOpening } from './serve';
export type { Reply } from './story';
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
