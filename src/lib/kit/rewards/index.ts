/** What `rewards` shows the rest of the app: rules and data. No screens, no 3D. */
export { InventoryRepository } from './inventory-repository';
export { INVENTORY, Inventory, type Collected, type Taking } from './inventory';
export { errandFor, progressOf, type Errand } from './errands';
export { REWARDS, type RewardId, evidenceFor, rewardFor } from './rewards';
export type { RewardCommands, RewardEvents, RewardReplies } from './messages';
export { serveRewards } from './serve';
export type { Reward } from './rewards';
