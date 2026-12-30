import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '#lib/core/messaging/bus';
import { CommandBus } from '#lib/core/messaging/command-bus';
import { HUB_ID } from '#lib/content/locations';
import type { WorldCommands, WorldEvents } from '#lib/engine/messages';
import { EYE_ACTS } from '#lib/kit/stealth';
import { jeer, type WatcherCommands, type WatcherEvents } from '#lib/kit/watcher';
import { directStory } from './direct';
import type { OpeningEvents, StoryEvents } from './messages';
import type { Story, StorySnapshot } from './story';

const setup = () => {
    let listener: ((s: StorySnapshot) => void) | undefined;
    const story = { active: false, subscribe: (f: (s: StorySnapshot) => void) => ((listener = f), () => {}), notify: vi.fn(), taunt: vi.fn() };
    const events = new EventBus<WorldEvents & WatcherEvents & StoryEvents & OpeningEvents>();
    const commands = new CommandBus<WorldCommands & WatcherCommands>();
    const sent: [string, unknown][] = [];
    for (const name of ['world.travel', 'watcher.script', 'watcher.scare', 'watcher.restore'] as const) commands.handle(name, (p) => void sent.push([name, p]));
    const off = directStory(story as unknown as Story, { events: events.as('test'), commands: commands.as('test') });
    return { story, events, sent, off, snap: (s: Partial<StorySnapshot>) => listener!(s as StorySnapshot) };
};

describe('directStory', () => {
    it('takes you from one place of the opening to another with a jump', () => {
        const { events, sent } = setup();
        events.emit('opening.travelled', { from: 'hub', to: 'arcade' });

        expect(sent).toEqual([['world.travel', { from: 'hub', to: 'arcade' }]]);
    });

    it('has the eye act the part of what it is seen doing, and rest when the opening is over', () => {
        const { snap, sent } = setup();
        snap({ beat: 'stare', sight: 'sweeping' });
        snap({ beat: 'stare', sight: 'sweeping' });
        snap({ beat: undefined });

        expect(sent).toEqual([['watcher.script', { phase: EYE_ACTS.sweeping }]]);
    });

    it('costs signal for being caught or struck, and gives a clean start when it is finished', () => {
        const { events, sent } = setup();
        events.emit('story.advanced', { what: 'caught' });
        events.emit('story.advanced', { what: 'struck' });
        events.emit('story.advanced', { what: 'finished' });

        expect(sent.map(([name]) => name)).toEqual(['watcher.scare', 'watcher.scare', 'watcher.restore']);
        expect(sent[0][1]).toEqual({ damage: 12, floor: 40 });
    });

    it('passes what the Watcher does to the crew as tips, and has it laugh each time it hits', () => {
        const { events, story } = setup();
        for (const what of ['stirring', 'intercept', 'evaded'] as const) events.emit('watcher.acted', { what });
        events.emit('watcher.acted', { what: 'seen' });
        events.emit('watcher.acted', { what: 'scare' });

        expect(story.notify.mock.calls.map(([id]) => id)).toEqual(['stirring', 'intercept', 'evaded', 'seen']);
        expect(story.taunt.mock.calls).toEqual([[jeer(0)], [jeer(1)]]);
    });

    it('tells the crew a service was killed', () => {
        const { events, story } = setup();
        events.emit('service.killed', { index: 1 });

        expect(story.notify).toHaveBeenCalledWith('rerouted');
    });

    it('speaks of a realm once left the hub, and of home on coming back, never while the opening plays', () => {
        const { events, story } = setup();
        events.emit('world.arrived', { to: HUB_ID });
        expect(story.notify).not.toHaveBeenCalled();
        events.emit('world.arrived', { to: 'experience' });
        events.emit('world.arrived', { to: HUB_ID });
        expect(story.notify.mock.calls.map(([id]) => id)).toEqual(['realm', 'home']);
        story.active = true;
        events.emit('world.arrived', { to: 'projects' });

        expect(story.notify).toHaveBeenCalledTimes(2);
    });

    it('stops hearing once let go', () => {
        const { events, story, off } = setup();
        off();
        events.emit('service.killed', { index: 0 });

        expect(story.notify).not.toHaveBeenCalled();
    });
});
