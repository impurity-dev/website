import { afterEach, describe, expect, it, vi } from 'vitest';
import { BrowserService } from '#lib/core/runtime/browser-service';
import { watcherRepository } from '#lib/_test/repositories';
import { EventBus } from '#lib/core/messaging/bus';
import { Watcher } from '#lib/kit/watcher';
import type { AudioEngine } from '#lib/kit/audio';
import { WRECK_WAY } from '#lib/visit/street';
import type { Events } from '#lib/app/stage/messages';
import { directSound } from './sound';
import { AudioDirector } from './audio-director';

const setup = () => {
    vi.stubGlobal('window', { addEventListener: vi.fn(), removeEventListener: vi.fn() });
    const stop = vi.fn();
    const calls: Record<string, ReturnType<typeof vi.fn>> = {};
    const audio = new Proxy({} as Record<string, unknown>, {
        get: (_, name: string) => {
            if (name === 'warp' || name === 'ride' || name === 'depart') return (calls[name] ??= vi.fn(() => ({ stop })));
            return (calls[name] ??= vi.fn());
        }
    }) as unknown as AudioEngine;
    const events = new EventBus<Events>();
    const director = new AudioDirector();
    const sends = vi.spyOn(director, 'send');
    const off = directSound(audio, new Watcher({ repository: watcherRepository() }), events.as('test'), 'hacking', director, new BrowserService({ target: window }));
    const emit = (name: keyof Events, payload: object = {}) => (events.emit as (n: string, p: object) => void)(name, payload);
    const played = () => calls.play?.mock.calls.map(([effect]) => effect) ?? [];
    return { audio: calls, events, emit, off, played, sends, stop };
};

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

describe('what the world sounds like, event by event', () => {
    it('plays the dive rush with the mood, and the break-in’s own sounds', () => {
        const { emit, played, sends } = setup();
        emit('atmosphere.changed', { to: 'diving', where: 'x', track: 1 });
        emit('atmosphere.changed', { to: 'calm', where: 'x', track: 1 });
        emit('intrusion.struck', { sound: 'key' });

        expect(played()).toEqual(['dive', 'key']);
        expect(sends).toHaveBeenCalledWith(expect.objectContaining({ type: 'mood' }));
    });

    it('holds the music back while scanned, and lets it go when let in', () => {
        const { emit, audio } = setup();
        emit('identity.sounded', { sound: 'scan', alias: 'null_wraith' });
        emit('identity.sounded', { sound: 'granted' });
        emit('identity.sounded', { sound: 'beep' });

        expect(audio.setAlias).toHaveBeenCalledWith('null_wraith');
        expect(audio.setScanning.mock.calls).toEqual([[true], [false]]);
    });

    it('chirps as a transmission opens, falls as it docks, and blips in the speaker’s voice', () => {
        const { emit, audio } = setup();
        for (const kind of ['in', 'out', 'blip']) emit('comms.sounded', { kind, pitch: 1.2 });

        expect(audio.play.mock.calls.map(([e]) => e)).toEqual(['msgIn', 'msgOut', 'blip']);
    });

    it('sounds what the Watcher does, and nothing for what it does not sound', () => {
        const { emit, played } = setup();
        for (const what of ['stirring', 'intercept', 'evaded', 'seen', 'traced', 'scare', 'gone']) emit('watcher.acted', { what });

        expect(played()).toEqual(['stirring', 'intercept', 'evaded', 'seen', 'traced', 'seen']);
    });

    it('plays the whoosh for an ordinary trip, and the arrival at the end of one', () => {
        const { emit, played } = setup();
        emit('world.travelling', { to: 'a', duration: 1 });
        emit('world.arrived', { to: 'a' });

        expect(played()).toEqual(['travel', 'arrive']);
    });

    it('fades the rest of a door trip cut short, and says nothing extra for one played out', () => {
        vi.useFakeTimers();
        const early = setup();
        early.emit('world.travelling', { to: 'a', duration: 1, portal: 'in' });
        early.emit('world.arrived', { to: 'a' });
        expect(early.stop).toHaveBeenCalled();
        expect(early.played()).toContain('arrive');
        const full = setup();
        full.emit('world.travelling', { to: 'a', duration: 1, portal: 'in' });
        vi.advanceTimersByTime(20_000);
        full.emit('world.arrived', { to: 'a' });

        expect(full.played()).not.toContain('arrive');
    });

    it('plays the city’s doings: a step, lightning and its thunder, a train, a lurker, a blast, a rise', () => {
        const { emit, played, audio } = setup();
        emit('city.step');
        emit('world.lightning');
        emit('city.trainPassed', { from: 'left' });
        emit('city.lurked');
        emit('city.roared');
        emit('city.blast');
        emit('city.rose', { distance: 3, rise: 1, pan: 0 });
        emit('stage.changed', { to: 'blackout' });
        emit('stage.changed', { to: 'explore' });

        expect(played()).toEqual(['step', 'thunder', 'lurk', 'roar', 'blast', 'glitch']);
        expect(audio.passing).toHaveBeenCalledWith('left');
        expect(audio.rose).toHaveBeenCalledWith(3, 1, 0);
    });

    it('has him look round at you with a horror sting, a glitch seen with its own sound, and being drawn off with a clatter', () => {
        const { emit, played } = setup();
        emit('walk.felt', { kind: 'glare' });
        emit('walk.felt', { kind: 'tear' });
        emit('walk.felt', { kind: 'away' });
        expect(played()).toEqual(['dread', 'glitch', 'clatter']);
    });

    it('beats each time he is nearer, more beats the nearer he is, and a sting when he is closest', () => {
        const { emit, played } = setup();
        const beats = (n: number) => {
            const before = played().length;
            emit('walk.felt', { kind: 'step', n, of: 6 });
            return played().slice(before);
        };
        const heard = [0, 1, 2, 3, 4, 5].map(beats);
        const counts = heard.map((effects) => effects.filter((e) => e === 'thump').length);
        expect(counts[0]).toBe(1);
        expect(counts.at(-1)).toBe(3);
        for (let i = 1; i < counts.length; i++) expect(counts[i]).toBeGreaterThanOrEqual(counts[i - 1]);
        expect(heard.at(-1)).toContain('dread');
        expect(heard[0]).not.toContain('dread');
    });

    it('drops the music out in the air off the roof, and brings it back as you land, once', () => {
        vi.useFakeTimers();
        const { emit, sends } = setup();
        emit('city.moved', { move: 'vault', seconds: 1, way: WRECK_WAY });
        expect(sends).not.toHaveBeenCalledWith({ type: 'hush', hush: true });
        emit('city.moved', { move: 'leap', seconds: 1, way: WRECK_WAY });
        emit('city.moved', { move: 'leap', seconds: 1, way: WRECK_WAY });
        expect(sends.mock.calls.filter(([m]) => (m as { hush?: boolean }).hush === true)).toHaveLength(1);
        vi.advanceTimersByTime(1100);

        expect(sends).toHaveBeenCalledWith({ type: 'hush', hush: false });
    });

    it('slows with the opening’s pace, and follows where the visitor stands', () => {
        const { emit, audio, sends } = setup();
        emit('opening.paced', { rate: 0.2 });
        emit('opening.paced', { rate: 1 });
        emit('city.stood', { ward: 'edge' });
        emit('opening.stood', { place: 'hub', station: 'platform' });

        expect(audio.setSlowed.mock.calls).toEqual([[true], [false]]);
        expect(sends).toHaveBeenCalledWith({ type: 'ward', ward: 'edge' });
    });

    it('hears the arcade’s tells: a dropped beat, a tick, a hum, a shutter, a printer, and what is noticed', () => {
        const { emit, played, audio } = setup();
        for (const tell of ['demo', 'quorum', 'claw', 'photo', 'receipt', 'scores']) emit('arcade.glimpsed', { tell });
        emit('arcade.noticed', { hidden: false });
        emit('arcade.lapped');

        expect(audio.dropBeat).toHaveBeenCalledOnce();
        expect(played()).toEqual(['tick', 'hum', 'shutter', 'ticket', 'noticed']);
    });

    it('rides the train in, and lets it go as you leave, or fades it if skipped', () => {
        const { emit, audio, stop } = setup();
        emit('story.beat', { beat: 'ride' });
        emit('story.beat', { beat: 'platform' });
        emit('story.beat', { beat: 'roam' });
        expect(audio.ride).toHaveBeenCalledOnce();
        expect(audio.depart).toHaveBeenCalledOnce();
        expect(stop).toHaveBeenCalled();
        emit('story.beat', { beat: 'seen' });
        emit('story.beat', { beat: undefined });

        expect(audio.play).toHaveBeenCalledWith('flood');
    });

    it('sounds the blows of the fights: a ripple of bolts ending in a blast, a punch, a hit, a dodge', () => {
        vi.useFakeTimers();
        const { emit, played } = setup();
        for (let i = 0; i < 3; i++) emit('opening.acted', { gesture: 'x', deed: { verb: 'zap', thing: 'husk' } });
        emit('opening.acted', { gesture: 'x', deed: { verb: 'punch', thing: 'husk' } });
        emit('opening.acted', { gesture: 'x', deed: { verb: 'hit', thing: 'you' } });
        emit('opening.acted', { gesture: 'x', deed: { verb: 'strike', thing: 'globe' } });
        emit('opening.acted', { gesture: 'x', deed: { verb: 'dodge', thing: 'slab' } });

        expect(played()).toEqual(expect.arrayContaining(['zap', 'husk', 'blast', 'punch', 'hit', 'glitch', 'evaded']));
    });

    it('sounds a sweep of a whole city’s husks as a handful of bolts, never one for each', () => {
        const { emit, played } = setup();
        for (let i = 0; i < 100; i++) emit('opening.acted', { gesture: 'x', deed: { verb: 'zap', thing: 'husk', pulse: true } });
        expect(played().filter((effect) => effect === 'zap').length).toBeLessThan(10);
        expect(played()).toContain('blast');
    });

    it('whines up as the deck charges and chimes when it is full, but not for a punch', () => {
        const { emit, played } = setup();
        emit('opening.shot', { phase: 'charging', seconds: 1.2, slots: [1], punch: false });
        emit('opening.shot', { phase: 'holding', seconds: 0.5, slots: [1], punch: false });
        expect(played()).toEqual(expect.arrayContaining(['charge', 'charged']));
        const punch = setup();
        punch.emit('opening.shot', { phase: 'charging', seconds: 0.3, slots: [1], punch: true });

        expect(punch.played()).not.toContain('charge');
    });

    it('sounds the pack coming, and a bowl or a cup set down', () => {
        const { emit, played } = setup();
        for (const verb of ['pounce', 'rush', 'swarm', 'eat', 'drink']) emit('opening.acted', { gesture: 'x', deed: { verb, thing: 'x' } });
        emit('opening.acted', { gesture: 'x' });

        expect(played()).toEqual(expect.arrayContaining(['swoop', 'grab', 'flood', 'pickup', 'cleared']));
    });

    it('whispers as the drones draw near, and answers the ambushes, and a way being aimed at', () => {
        const { emit, played, audio } = setup();
        emit('drones.near', { level: 5 });
        emit('ambush.said', { lines: [] });
        emit('ambush.struck', { by: 'drone' });
        emit('ambush.struck', { by: 'eye' });
        emit('shell.aimed', { to: 'about', strength: 1 });
        emit('shell.aimed', { to: 'about', strength: 1 });
        emit('shell.aimed', { to: undefined, strength: 0 });

        expect(audio.setWhisper).toHaveBeenCalledWith(0.5);
        expect(played()).toEqual(['comm', 'swoop', 'reach']);
    });

    it('lets go of all of it when stopped', () => {
        const { emit, played, off } = setup();
        off();
        emit('city.step');

        expect(played()).toEqual([]);
    });
});
