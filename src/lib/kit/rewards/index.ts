/** What `rewards` shows the rest of the app: rules and data. No screens, no 3D. */
export { collection, createCollection, type Collected, type Taking } from './collection';
export { errandFor, progressOf, type Errand } from './errands';
export { REWARDS, type RewardId, evidenceFor, rewardFor } from './rewards';
export type { RewardCommands, RewardEvents, RewardReplies } from './messages';
export { serveRewards } from './serve';
export type { Reward } from './rewards';
