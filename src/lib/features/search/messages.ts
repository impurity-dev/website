import type { None } from '$lib/core/messaging/channels';
import type { HuntEvent, HuntReply } from './hunt';

export type SearchEvents = {
	'search.reported': HuntEvent;
};

export type SearchCommands = {
	/** Walk to a neighbouring ward while searching. `unseen`: the visitor is in ghost mode. */
	'search.walk': { to: string; unseen: boolean };
	/** Hear which way the signal comes from. */
	'search.listen': None;
};

export type SearchReplies = {
	'search.walk': HuntReply;
	'search.listen': HuntReply;
};
