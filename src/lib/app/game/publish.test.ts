import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '#lib/core/messaging/bus';
import type { Events } from '#lib/app/stage/messages';
import { publish } from './publish';

type Fact = { type: string; [key: string]: unknown };

const setup = () => {
    let fact: ((f: Fact) => void) | undefined;
    let snapshot: ((s: { beat: string | undefined }) => void) | undefined;
    let watched: ((what: string) => void) | undefined;
    const story = {
        active: true,
        onFact: (f: (fact: Fact) => void) => ((fact = f), vi.fn()),
        subscribe: (f: (s: { beat: string | undefined }) => void) => ((snapshot = f), vi.fn())
    };
    const watcher = { on: (f: (what: string) => void) => ((watched = f), vi.fn()) };
    const events = new EventBus<Events>();
    const heard: [string, unknown][] = [];
    const listen = (name: keyof Events) => events.on(name, ((payload: unknown) => heard.push([name, payload])) as never);
    const off = publish(events.as('test'), { story: story as never, watcher: watcher as never });
    return { events, heard, listen, off, story, say: (f: Fact) => fact!(f), snap: (beat: string | undefined) => snapshot!({ beat }), watch: (what: string) => watched!(what) };
};

describe('publish', () => {
    it('tells the bus what the Watcher did', () => {
        const { listen, watch, heard } = setup();
        listen('watcher.acted');
        watch('stirring');

        expect(heard).toEqual([['watcher.acted', { what: 'stirring' }]]);
    });

    it('turns each fact of the story into the event of its name, carrying what it carries', () => {
        const { listen, say, heard } = setup();
        listen('opening.travelled');
        listen('opening.paced');
        listen('story.advanced');
        say({ type: 'travelled', from: 'a', to: 'b' });
        say({ type: 'paced', rate: 0.5 });
        say({ type: 'advanced', what: 'caught' });

        expect(heard).toEqual([
            ['opening.travelled', { from: 'a', to: 'b' }],
            ['opening.paced', { rate: 0.5 }],
            ['story.advanced', { what: 'caught' }]
        ]);
    });

    it('announces the beat only when it changes, not on every change of the snapshot', () => {
        const { listen, snap, heard } = setup();
        listen('story.beat');
        snap('ride');
        snap('ride');
        snap('platform');

        expect(heard.map(([, p]) => (p as { beat: string }).beat)).toEqual(['ride', 'platform']);
    });

    it('says there is no beat when the opening is not playing', () => {
        const { listen, snap, story, heard } = setup();
        listen('story.beat');
        story.active = false;
        snap('ride');

        expect(heard).toEqual([['story.beat', { beat: undefined }]]);
    });

    it('works with neither a watcher nor a story, and lets go of both', () => {
        const events = new EventBus<Events>();

        expect(() => publish(events.as('test'), {})()).not.toThrow();
        const { off } = setup();
        expect(() => off()).not.toThrow();
    });
});
