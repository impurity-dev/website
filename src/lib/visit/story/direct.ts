import { EYE_ACTS } from '#lib/kit/stealth';
import type { Listens, Sends } from '#lib/core/messaging/channels';
import type { WorldCommands, WorldEvents } from '#lib/engine/messages';
import { jeer, type WatcherCommands, type WatcherEvents } from '#lib/kit/watcher';
import type { OpeningEvents, StoryEvents } from './messages';
import { HUB_ID } from '#lib/content/locations';
import type { Story } from './story';
import type { Sight } from '#lib/kit/stealth';

/** Signal lost to a mistimed move, and the least the opening will ever leave you. */
const SCARE = { damage: 12, floor: 40 } as const;

/**
 * Plays the opening into the world: takes you between places, makes the eye and drones act
 * their part, and passes later events to the crew for their tips. Returns the unsubscribe.
 */
type Channels = {
    events: Listens<WorldEvents & WatcherEvents & StoryEvents & OpeningEvents>;
    commands: Sends<WorldCommands & WatcherCommands>;
};

export const directStory = (story: Story, { events, commands }: Channels) => {
    let sight: Sight | undefined;
    let visited = false;
    let hits = 0;
    const off = [
        // from one place of the opening to another: a jump
        events.on('opening.travelled', (move) => commands.dispatch('world.travel', move)),
        story.subscribe((snapshot) => {
            if (!snapshot.beat) sight = undefined;
            if (snapshot.beat && snapshot.sight !== sight) {
                sight = snapshot.sight;
                commands.dispatch('watcher.script', { phase: sight ? EYE_ACTS[sight] : 'dormant' });
            }
        }),
        events.on('story.advanced', ({ what: event }) => {
            // caught moving on the approach, or by the city in the chase: signal, never below the floor
            if (event === 'caught' || event === 'struck') commands.dispatch('watcher.scare', SCARE);
            // a clean start, with a quiet spell to look around in
            if (event === 'finished') {
                sight = undefined;
                commands.dispatch('watcher.restore', {});
            }
        }),
        events.on('watcher.acted', ({ what: event }) => {
            if (event === 'stirring') story.notify('stirring');
            if (event === 'intercept') story.notify('intercept');
            if (event === 'evaded') story.notify('evaded');
            if (event === 'seen') story.notify('seen');
            if (event === 'traced') story.notify('traced');
            // every time it hits you, it laughs or remarks (the crew's tip, if any, comes first)
            if (event === 'seen' || event === 'scare') story.taunt(jeer(hits++));
        }),
        events.on('service.killed', () => story.notify('rerouted')),
        events.on('world.arrived', ({ to }) => {
            if (story.active) return;
            if (to !== HUB_ID) {
                visited = true;
                story.notify('realm');
            } else if (visited) story.notify('home');
        })
    ];
    return () => off.forEach((unsubscribe) => unsubscribe());
};
