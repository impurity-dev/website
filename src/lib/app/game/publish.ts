/**
 * Puts what the rule objects announce onto the event bus. They know nothing of the bus,
 * and nothing else needs to know of them to hear what they did.
 */
import type { BeatId } from '#lib/visit/story';
import type { EventChannel } from '#lib/core/messaging/channels';
import type { Events } from '#lib/app/stage/messages';
import type { Story } from '#lib/visit/story';
import type { Watcher } from '#lib/kit/watcher';

export type Announcers = { watcher?: Watcher; story?: Story };

/** Calls `run` each time the opening's beat changes (not on every change of its snapshot). */
const beats = (story: Story, run: (beat: BeatId | undefined) => void) => {
    let last: BeatId | undefined | null = null;
    return story.subscribe(({ beat }) => {
        const now = story.active ? beat : undefined;
        if (now === last) return;
        last = now;
        run(now);
    });
};

export const publish = (events: EventChannel<Events>, { watcher, story }: Announcers) => {
    const off = [
        watcher?.on((what) => events.emit('watcher.acted', { what })),
        story?.onFact((fact) => {
            switch (fact.type) {
                case 'advanced':
                    return events.emit('story.advanced', { what: fact.what });
                case 'said':
                    return events.emit('opening.said', {
                        lines: fact.lines,
                        error: fact.error,
                        show: fact.show
                    });
                case 'stood':
                    return events.emit('opening.stood', {
                        place: fact.place,
                        station: fact.station
                    });
                case 'regarded':
                    return events.emit('opening.regarded', {
                        place: fact.place,
                        thing: fact.thing
                    });
                case 'acted':
                    return events.emit('opening.acted', { gesture: fact.gesture, deed: fact.deed });
                case 'glimpsed':
                    return events.emit('arcade.glimpsed', { tell: fact.tell });
                case 'noticed':
                    return events.emit('arcade.noticed', { hidden: fact.hidden });
                case 'travelled':
                    return events.emit('opening.travelled', { from: fact.from, to: fact.to });
                case 'offered':
                    return events.emit('opening.offered', { ways: fact.ways, tones: fact.tones });
                case 'paced':
                    return events.emit('opening.paced', { rate: fact.rate });
                case 'threatened':
                    return events.emit('opening.threatened', {
                        attack: fact.attack,
                        seconds: fact.seconds
                    });
                case 'shot':
                    return events.emit('opening.shot', { phase: fact.phase, seconds: fact.seconds, slots: fact.slots, punch: fact.punch });
                case 'incoming':
                    return events.emit('opening.incoming', { slots: fact.slots, kind: fact.kind, seconds: fact.seconds });
                case 'husks':
                    return events.emit('opening.husks', { list: fact.list });
                case 'pursued':
                    return events.emit('opening.pursued', { phase: fact.phase, gap: fact.gap, closing: fact.closing, shown: fact.shown });
                case 'hurled':
                    return events.emit('opening.hurled', {
                        way: fact.way,
                        id: fact.id,
                        slot: fact.slot,
                        kind: fact.kind,
                        word: fact.word,
                        phase: fact.phase,
                        seconds: fact.seconds
                    });
            }
        }),
        story && beats(story, (beat) => events.emit('story.beat', { beat }))
    ];
    return () => off.forEach((unsubscribe) => unsubscribe?.());
};
