import type { Handles } from '$lib/core/messaging/channels';
import type { createCollection } from './collection';
import type { RewardCommands, RewardReplies } from './messages';

export const serveRewards = (
	commands: Handles<RewardCommands, RewardReplies>,
	collection: ReturnType<typeof createCollection>
) => {
	const off = [
		commands.handle('rewards.take', ({ realm }) => ({ reward: collection.take(realm) }))
	];
	return () => off.forEach((release) => release());
};
