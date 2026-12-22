import type { DeedVerb } from '#lib/kit/explore';
import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '#lib/core/messaging/bus';
import type { Events } from '#lib/app/stage/messages';
import { ARM_DEEDS, CUES, HeadCues } from './cues';

const heard = (cues = CUES) => {
    const events = new EventBus<Events>();
    const head = { gesture: vi.fn(), glance: vi.fn(), act: vi.fn() };
    const listening = new HeadCues({ events, cued: head, cues });
    return { events, head, listening };
};

describe('what the head does about what happens', () => {
    it('looks round for a listing, leans in for a take, bends to a machine', () => {
        const { events, head } = heard();
        events.emit('shell.pinged', { paths: ['/home'] });
        events.emit('rewards.taken', { id: 'x' as never });
        events.emit('hub.worked', {});
        expect(head.gesture.mock.calls.map((c) => c[0])).toEqual(['sweep', 'take', 'work']);
        // the right hand reaches for what is taken and works the deck for a machine
        expect(head.act.mock.calls.map((c) => c[0])).toEqual(['reach', 'work']);
    });

    it('lifts the chin and turns to the way that rises when a puzzle is solved', () => {
        const { events, head } = heard();
        events.emit('hub.solved', { toward: 'ledger' });
        expect(head.gesture).toHaveBeenCalledWith('solved');
        expect(head.glance).toHaveBeenCalledWith('ledger');
    });

    it('turns the head to what the first walk calls it to, with no gesture, and lets it come back of itself', () => {
        const { events, head } = heard();
        events.emit('walk.called', { to: 'street:arcade' });
        expect(head.glance).toHaveBeenCalledWith('street:arcade');
        expect(head.gesture).not.toHaveBeenCalled();
        expect(head.act).not.toHaveBeenCalled();
    });

    it('dodges what is escaped and jolts at what is seen, and does nothing for the rest', () => {
        const { events, head } = heard();
        events.emit('watcher.acted', { what: 'evaded' });
        events.emit('watcher.acted', { what: 'escaped' });
        events.emit('watcher.acted', { what: 'scare' });
        events.emit('watcher.acted', { what: 'seen' });
        expect(head.gesture.mock.calls.map((c) => c[0])).toEqual(['dodge', 'dodge', 'jolt', 'jolt']);
        expect(head.act.mock.calls.map((c) => c[0])).toEqual(['guard', 'guard', 'reel', 'reel']);
        head.gesture.mockClear();
        events.emit('watcher.acted', { what: 'traced' } as never);
        expect(head.gesture).not.toHaveBeenCalled();
    });

    it('holds the head on a drone for a beat when it is killed', () => {
        const { events, head } = heard();
        events.emit('service.killed', { index: 0 });
        expect(head.gesture).toHaveBeenCalledWith('kill');
    });

    it('has the arms guard a dodge, reel from a hit or a grab, reach and work', () => {
        const act = (verb: DeedVerb, thing = '') => ARM_DEEDS[verb]?.(thing);
        expect(act('dodge')).toBe('guard');
        expect(act('hit')).toBe('reel');
        expect(act('strike', 'grab')).toBe('reel');
        expect(act('take')).toBe('reach');
        expect(act('use')).toBe('work');
        expect(act('glance')).toBeUndefined();
    });

    it('stops listening when it is let go, and takes a cue added to the table', () => {
        const { events, head, listening } = heard();
        listening.dispose();
        events.emit('shell.pinged', { paths: [] });
        expect(head.gesture).not.toHaveBeenCalled();
        const extra = heard([{ on: 'city.step', gesture: () => 'work' } as never]);
        extra.events.emit('city.step', {});
        expect(extra.head.gesture).toHaveBeenCalledWith('work');
    });
});

describe('the framed moments of the journey', () => {
    it('each event picks its framing: a way rising, a drone diving, an eye turning, a ward, the tower', () => {
        const { events, head } = heard();
        events.emit('city.rose', { way: 'a', distance: 0, rise: 1, pan: 0 });
        events.emit('city.rose', { way: 'a', distance: 4, rise: 1, pan: 0 });
        events.emit('watcher.acted', { what: 'intercept' });
        events.emit('watcher.acted', { what: 'stirring' });
        events.emit('city.waypoint', { kind: 'arrived', node: 'ward:ledger' });
        events.emit('city.waypoint', { kind: 'passed', node: 'ward:ledger' });
        events.emit('city.waypoint', { kind: 'arrived', node: 'tower:top' });
        expect(head.gesture.mock.calls.map((c) => c[0])).toEqual(['rise', 'dive', 'stare', 'first', 'tower']);
    });
});
