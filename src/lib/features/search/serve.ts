import type { Handles } from '$lib/core/messaging/channels';
import type { Hunt } from './hunt';
import type { SearchCommands, SearchReplies } from './messages';

export const serveSearch = (commands: Handles<SearchCommands, SearchReplies>, hunt: Hunt) => {
	const off = [
		commands.handle('search.walk', ({ to, unseen }) => hunt.walk(to, unseen)),
		commands.handle('search.listen', () => hunt.listen())
	];
	return () => off.forEach((release) => release());
};
