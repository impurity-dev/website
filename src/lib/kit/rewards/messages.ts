import type { Taking } from './inventory';
import type { Reward, RewardId } from './rewards';

export type RewardCommands = {
    /** Take what the district the visitor is in holds. */
    'rewards.take': { realm: string };
    /** Hand it over without the errand. */
    'rewards.skip': { realm: string };
};

export type RewardReplies = {
    /** Nothing to take, or already taken: neither a reward nor anything to do. */
    'rewards.take': Taking;
    'rewards.skip': { reward: Reward | undefined };
};

export type RewardEvents = {
    /** The crew has something to say about a reward. */
    'rewards.said': { lines: string[] };
    /** A reward has been taken, errand or no. */
    'rewards.taken': { id: RewardId };
};
