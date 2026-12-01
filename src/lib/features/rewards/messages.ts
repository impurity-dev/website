import type { Reward } from './rewards';

export type RewardCommands = {
	/** Take what the district the visitor is in holds. */
	'rewards.take': { realm: string };
};

export type RewardReplies = {
	/** Nothing to take, or already taken: no reward. */
	'rewards.take': { reward: Reward | undefined };
};
