/** What `hub` shows the rest of the app: rules and data. No screens, no 3D. */
export { createHub } from './hub';
export { CHAPTERS } from './chapters';
export type { Hub } from './hub';
export { serveHub } from './serve';
export { owns as hubOwns, OWNED } from './world';
export { WORDS as HUB_WORDS } from './hub';
export type { HubCommands, HubEvents, HubReplies } from './messages';
