import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '#lib/core/messaging/bus';
import type { Events } from '#lib/app/stage/messages';
import { DECOY_CALL, DECOY_LINE, Walk } from '#lib/visit/street/folk/walk';
import { FirstWalk } from './first-walk';

const FRAME = 1 / 30;

const setup = (reduced = false) => {
    const events = new EventBus<Events>();
    const host = { direct: vi.fn(), player: { halt: vi.fn(), resume: vi.fn() }, street: { walking: vi.fn(), remarked: vi.fn(() => undefined as string | undefined) } };
    const walk = new Walk({ seed: 3, reduced });
    const first = new FirstWalk({ walk, events, host });
    const spoke = vi.fn();
    const called = vi.fn();
    events.on('walk.spoke', spoke);
    events.on('walk.called', called);
    events.emit('story.beat', { beat: 'roam' });
    const frames = (seconds: number) => {
        for (let t = 0; t < seconds; t += FRAME) first.update(FRAME);
    };
    const pass = (node: string) => events.emit('player.passed', { node, bound: 'door' });
    return { events, host, walk, first, spoke, called, frames, pass };
};

describe('the first walk, joined to the world', () => {
    it('halts the walker at the first alley, holds the head on it, and sets the lamps and the figure each frame', () => {
        const { host, pass, frames } = setup();
        frames(1);
        expect(host.player.halt).not.toHaveBeenCalled();
        pass('lane1');
        frames(FRAME);
        expect(host.player.halt).toHaveBeenCalledTimes(1);
        expect(host.direct).toHaveBeenLastCalledWith('lane1');
        expect(host.street.walking).toHaveBeenCalled();
        expect(host.street.walking.mock.lastCall![0]).toMatchObject({ holding: true, look: 'lane1' });
    });

    it('sets the walker off again when the stop is over, and gives the head back to what the story had it on', () => {
        const { events, host, pass, frames } = setup();
        events.emit('opening.regarded', { place: 'hub', thing: 'cafe' });
        pass('lane1');
        frames(20);
        expect(host.player.resume).toHaveBeenCalledTimes(1);
        expect(host.direct).toHaveBeenLastCalledWith('cafe');
        // nothing more is asked of the head once it is given back
        host.direct.mockClear();
        frames(1);
        expect(host.direct).not.toHaveBeenCalled();
    });

    it('lets any word typed set the walker off', () => {
        const { events, host, pass, frames } = setup();
        pass('lane1');
        frames(0.5);
        events.emit('shell.typed', { line: 'ls' });
        frames(FRAME * 2);
        expect(host.player.resume).toHaveBeenCalledTimes(1);
    });

    it('says WINSLOW’s line once, calling the head to the arcade, and never over a line being typed', () => {
        const { events, spoke, called, pass, frames, walk } = setup();
        pass('lane2');
        events.emit('shell.typing', { typing: true });
        frames(12);
        expect(walk.node).toBe('secondDecoy');
        expect(spoke).not.toHaveBeenCalled();
        events.emit('shell.typing', { typing: false });
        frames(0.2);
        expect(spoke).toHaveBeenCalledWith({ who: 'butler', text: DECOY_LINE });
        expect(called).toHaveBeenCalledWith({ to: DECOY_CALL });
        frames(30);
        expect(spoke).toHaveBeenCalledTimes(1);
        expect(called).toHaveBeenCalledTimes(1);
    });

    it('says the line without calling the head, under reduced motion', () => {
        const { spoke, called, pass, frames } = setup(true);
        pass('lane2');
        frames(15);
        expect(spoke).toHaveBeenCalledTimes(1);
        expect(called).not.toHaveBeenCalled();
    });

    it('does nothing before the street’s own beat, and is used up by the arcade', () => {
        const { events, host, pass, frames, walk } = setup();
        events.emit('story.beat', { beat: 'platform' });
        pass('lane1');
        frames(1);
        expect(host.player.halt).not.toHaveBeenCalled();
        events.emit('story.beat', { beat: 'roam' });
        pass('lane1');
        frames(0.2);
        expect(host.player.halt).toHaveBeenCalledTimes(1);
        events.emit('story.beat', { beat: 'arcade' });
        frames(0.2);
        expect(walk.node).toBe('done');
        expect(host.player.resume).toHaveBeenCalledTimes(1);
    });

    it('is told the beat of a world built late, by `at`', () => {
        const { first, pass, frames, host } = setup();
        first.at('arcade');
        pass('lane1');
        frames(1);
        expect(host.player.halt).not.toHaveBeenCalled();
    });

    it('lets go of the bus when disposed', () => {
        const { first, pass, frames, host } = setup();
        first.dispose();
        pass('lane1');
        frames(1);
        expect(host.player.halt).not.toHaveBeenCalled();
    });
});
