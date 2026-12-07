/**
 * What the head does about what happens: each cue is an event of the world and the gesture it is
 * seen as (`engine/cameras/gesture.ts`, a machine of the head's posture). With no body drawn, the
 * head is how a typed thing is seen to be done: `ls` looks round, `take` leans in, a machine
 * command bends to it, a solved puzzle lifts the chin. Add a row to see another event.
 */
import type { EventBus } from '$lib/core/messaging/bus';
import type { GestureName } from '$lib/engine/cameras/gesture';
import type { Events } from '../messages';

export type Cue<K extends keyof Events = keyof Events> = {
	on: K;
	/** The gesture the event is seen as; nothing, for a payload that is not worth one. */
	gesture: (payload: Events[K]) => GestureName | undefined;
	/** Where the head then turns for a moment, unasked. */
	glance?: (payload: Events[K]) => string | undefined;
};

const cue = <K extends keyof Events>(c: Cue<K>): Cue => c as unknown as Cue;

export const CUES: readonly Cue[] = [
	// `ls` and the searches: look round at what is here
	cue({ on: 'shell.pinged', gesture: () => 'sweep' }),
	cue({ on: 'rewards.taken', gesture: () => 'take' }),
	cue({ on: 'hub.worked', gesture: () => 'work' }),
	// the chin comes up, and the head turns to the way that rises
	cue({ on: 'hub.solved', gesture: () => 'solved', glance: ({ toward }) => toward }),
	cue({
		on: 'watcher.acted',
		gesture: ({ what }) =>
			what === 'evaded' || what === 'escaped'
				? 'dodge'
				: what === 'seen' || what === 'scare'
					? 'jolt'
					: undefined
	})
];

/** What the head can be told to do about an event. */
export type Head = { gesture: (name: GestureName) => void; glance: (what: string) => void };

/** Listen for every cue and have the head do it. Returns what stops listening. */
export const cueHead = (events: EventBus<Events>, head: Head, cues: readonly Cue[] = CUES) =>
	cues.map((c) =>
		events.on(c.on, (payload) => {
			const gesture = c.gesture(payload as never);
			if (gesture) head.gesture(gesture);
			const toward = c.glance?.(payload as never);
			if (toward) head.glance(toward);
		})
	);
