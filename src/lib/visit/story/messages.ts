import type { None } from '$lib/core/messaging/channels';
import type { Deed, Gesture } from '$lib/kit/explore';
import type { Place } from './script';
import type { Reply, Station, StoryEvent, Where } from './story';

export type StoryEvents = {
	'story.advanced': { what: StoryEvent };
	/** The opening is at another beat (undefined: not running, skipped or over). */
	'story.beat': { beat: string | undefined };
};

/** What the opening tells the world as it happens (see `StoryFact`). */
export type OpeningEvents = {
	/** Something to show in the log; `show` opens the log for it. */
	'opening.said': { lines: string[]; error?: string; show: boolean };
	/** Where you stand now in `place` (none: its own view). */
	'opening.stood': { place: Place; station: Station | undefined };
	/** What your head rests on now in `place` (none: what the stand is for). */
	'opening.regarded': { place: Place; thing: string | undefined };
	/** Something done: seen done by the head, and what it was (the world and sound may follow). */
	'opening.acted': { gesture?: Gesture | 'jolt' | 'dodge'; deed?: Deed };
	/** On to another place. */
	'opening.travelled': { from: Place; to: Place };
	/** A question for the visitor (`[y/N]`): on yes, `then` is typed for them, line by line. */
	'opening.asked': { question: string; then: string[] };
};

export type OpeningCommands = {
	/** Where the opening has you now, for whoever comes in late. */
	'opening.where': None;
	/** A line typed at the shell. `unseen`: the visitor is in ghost mode. */
	'opening.input': { line: string; unseen: boolean; via?: 'tab' | 'history' };
	/** Put away the crew's tip on show. */
	'opening.dismissTip': None;
};

export type OpeningReplies = {
	'opening.input': Reply;
	'opening.where': Where;
};
