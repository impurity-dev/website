import type { None } from '$lib/core/messaging/channels';
import type { Reply, StoryEvent } from './story';

export type StoryEvents = {
	'story.advanced': { what: StoryEvent };
	/** The opening is at another beat (undefined: not running, skipped or over). */
	'story.beat': { beat: string | undefined };
};

export type OpeningCommands = {
	/** A line typed at the shell. `unseen`: the visitor is in ghost mode. */
	'opening.input': { line: string; unseen: boolean };
	/** Put away the crew's tip on show. */
	'opening.dismissTip': None;
};

export type OpeningReplies = {
	'opening.input': Reply;
};
