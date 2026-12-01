import type { StoryEvent } from './story';

export type StoryEvents = {
	'story.advanced': { what: StoryEvent };
};
