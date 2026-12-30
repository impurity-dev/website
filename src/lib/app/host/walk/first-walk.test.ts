import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '#lib/core/messaging/bus';
import type { Events } from '#lib/app/stage/messages';
import { AWAY_CALL, DECOY_CALL, DECOY_LINE, FIX_LINE, SCAN_FOR, Walk } from '#lib/visit/street/folk/walk';
import { FirstWalk } from './first-walk';

const FRAME = 1 / 30;

const setup = (reduced = false) => {
    const events = new EventBus<Events>();
    const host = {
        direct: vi.fn(),
        player: { halt: vi.fn(), resume: vi.fn(), zoomTo: vi.fn() },
        street: {
            walking: vi.fn(),
            remarked: vi.fn(() => undefined as string | undefined),
            glitching: vi.fn(() => false),
            manAt: vi.fn(() => undefined as [number, number, number] | undefined)
        }
    };
    const walk = new Walk({ seed: 3, reduced });
    const first = new FirstWalk({ walk, events: events.as('test'), host });
    const spoke = vi.fn();
    const called = vi.fn();
    const felt = vi.fn();
    const alerts = vi.fn();
    const tracked = vi.fn();
    events.on('alert.raised', alerts);
    events.on('alert.tracked', tracked);
    const startled = vi.fn();
    events.on('walk.spoke', spoke);
    events.on('walk.called', called);
    events.on('walk.felt', felt);
    events.on('watcher.startled', startled);
    events.emit('story.beat', { beat: 'roam' });
    const frames = (seconds: number) => {
        for (let t = 0; t < seconds; t += FRAME) first.update(FRAME);
    };
    const pass = (node: string) => events.emit('player.passed', { node, bound: 'door' });
    return { events, host, walk, first, spoke, called, felt, startled, alerts, tracked, frames, pass };
};

describe('the first walk, joined to the world: the visor alerts', () => {
    it('warns toward the first alley the moment the walk stops, and glitches again as he looks round', () => {
        const { alerts, pass, frames } = setup();
        pass('lane1');
        frames(0.2);
        expect(alerts.mock.calls[0][0]).toMatchObject({ kind: 'warning' });
        frames(30);
        const kinds = alerts.mock.calls.map(([a]) => a.kind);

        expect(kinds).toEqual(expect.arrayContaining(['warning', 'glitch']));
        expect(alerts.mock.calls.every(([a]) => a.at !== undefined)).toBe(true);
    });

    it('has WINSLOW say it is fixed, only a glitch, once the head is drawn off the first alley', () => {
        const { spoke, pass, frames } = setup();
        pass('lane1');
        frames(30);

        expect(spoke).toHaveBeenCalledWith({ who: 'butler', text: FIX_LINE });
    });

    it('tries to lock on the man while he looks at you, then lets go', () => {
        const { host, tracked, first } = setup();
        host.street.manAt.mockReturnValue([1, 2, 3]);
        first.update(FRAME);
        host.street.manAt.mockReturnValue(undefined);
        first.update(FRAME);
        first.update(FRAME);

        expect(tracked.mock.calls).toEqual([[{ at: [1, 2, 3] }], [{ at: undefined }]]);
    });

    it('puts the head on the man from the moment the walk stops, with nothing to scan first, and holds it there between his steps', () => {
        const { host, pass, frames } = setup();
        const post: [number, number, number] = [7, 8, 9];
        host.street.manAt.mockReturnValue(post);
        pass('lane1');
        frames(0.2);
        expect(host.direct.mock.calls[0][0]).toBe(post);
        host.street.manAt.mockReturnValue([7, 8, 12]);
        frames(0.2);

        expect(host.direct.mock.calls.every(([look]) => Array.isArray(look))).toBe(true);
    });

    it('warns toward the second alley as the walk stops at it', () => {
        const { alerts, pass, frames } = setup();
        pass('lane2');
        frames(5);

        expect(alerts.mock.calls.some(([a]) => a.kind === 'warning')).toBe(true);
    });
});

describe('the first walk, joined to the world: what is felt', () => {
    it('is told when the rat knocks the bin over: a clatter, and a small start in the panel', () => {
        const { felt, startled, pass, frames } = setup();
        pass('lane1');
        frames(30);
        expect(felt.mock.calls.filter(([c]) => c.kind === 'knock')).toHaveLength(1);
        expect(startled).toHaveBeenCalledWith({ level: 1 });
    });

    it('is told when he looks round: a horror sting and the panel’s nerves at their worst', () => {
        const { felt, startled, pass, frames } = setup();
        pass('lane1');
        frames(30);
        expect(felt.mock.calls.filter(([c]) => c.kind === 'glare')).toHaveLength(1);
        expect(startled).toHaveBeenCalledWith({ level: 3 });
    });

    it('draws the head off the first alley once, toward the espresso bar, and says so', () => {
        const { felt, called, pass, frames } = setup();
        pass('lane1');
        frames(30);
        expect(felt.mock.calls.filter(([c]) => c.kind === 'away')).toHaveLength(1);
        expect(called).toHaveBeenCalledWith({ to: AWAY_CALL });
    });

    it('beats once each time he is nearer, six times, the panel spiking harder each time', () => {
        const { felt, startled, pass, frames } = setup();
        pass('lane1');
        frames(30);
        pass('lane2');
        frames(30);
        const steps = felt.mock.calls.filter(([c]) => c.kind === 'step').map(([c]) => [c.n, c.of]);
        expect(steps).toEqual([0, 1, 2, 3, 4, 5].map((n) => [n, 6]));
        const levels = startled.mock.calls.map(([c]) => c.level);
        expect(Math.max(...levels)).toBe(3);
        expect(levels.filter((l) => l === 1).length).toBeGreaterThanOrEqual(1);
    });

    it('is told when anyone glitches in sight, the walk’s man or an arcade person, once as each begins', () => {
        const { felt, host, frames } = setup();
        host.street.glitching.mockReturnValue(true);
        frames(1);
        host.street.glitching.mockReturnValue(false);
        frames(1);
        host.street.glitching.mockReturnValue(true);
        frames(1);
        expect(felt.mock.calls.filter(([c]) => c.kind === 'tear')).toHaveLength(2);
    });

    it('asks the visor to zoom as the walk says, and to let go', () => {
        const { host, pass, frames } = setup();
        pass('lane1');
        frames(1.5);
        expect(host.player.zoomTo).toHaveBeenLastCalledWith(0);
        frames(20);
        expect(Math.max(...host.player.zoomTo.mock.calls.map(([z]) => z))).toBeGreaterThan(0.5);
    });
});

describe('the first walk, joined to the world', () => {
    it('halts the walker at the first alley, holds the head on it, and sets the lamps and the figure each frame', () => {
        const { host, pass, frames } = setup();
        frames(1);
        expect(host.player.halt).not.toHaveBeenCalled();
        pass('lane1');
        frames(FRAME);
        expect(host.player.halt).toHaveBeenCalledTimes(1);
        // held still, the head not turned: a rat is running to a bin, and the noise is what turns it
        expect(host.street.walking.mock.lastCall![0]).toMatchObject({ holding: true, look: undefined, rat: true, knocked: false });
        frames(3);
        expect(host.direct).toHaveBeenLastCalledWith('lane1');
        expect(host.street.walking.mock.lastCall![0]).toMatchObject({ holding: true, look: 'lane1', knocked: true });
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
        // (the visor scans the empty place for a while, and finds nothing, before the line)
        frames(SCAN_FOR + 0.2);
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
