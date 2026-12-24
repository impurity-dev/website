import type { BeatId } from '#lib/visit/story';
import type { DeedVerb } from '#lib/kit/explore';
import { WindowService } from '#lib/core/runtime/window-service';
import { watcherRepository } from '#lib/_test/repositories';
import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '#lib/core/messaging/bus';
import { TRIP } from '#lib/engine/scene/transition';
import { Watcher } from '#lib/kit/watcher';
import type { AudioEngine } from '#lib/kit/audio';
import type { Events } from '#lib/app/stage/messages';
import { directSound, driveOf, heartbeat } from './sound';
import { ARRANGEMENT, AudioDirector, situationOf } from './audio-director';
import { MOODS } from './atmosphere';
import { RIDE_BRAKES, RIDE_SECONDS } from '#lib/visit/street';

const setup = () => {
    vi.stubGlobal('window', { addEventListener: vi.fn(), removeEventListener: vi.fn() });
    const stop = vi.fn();
    const audio = {
        start: vi.fn(),
        play: vi.fn(),
        setMood: vi.fn(),
        setArrangement: vi.fn(),
        setRoom: vi.fn(),
        dropBeat: vi.fn(),
        setScanning: vi.fn(),
        setAlias: vi.fn(),
        setDrive: vi.fn(),
        setHush: vi.fn(),
        setStalked: vi.fn(),
        setSlowed: vi.fn(),
        warp: vi.fn(() => ({ stop })),
        ride: vi.fn(() => ({ stop })),
        depart: vi.fn(() => ({ stop }))
    } as unknown as AudioEngine;
    const events = new EventBus<Events>();
    const off = directSound(audio, new Watcher({ repository: watcherRepository() }), events, 'hacking', new AudioDirector(), new WindowService({ target: window }));
    return { audio, events, stop, off };
};

describe('the sound of travel', () => {
    it('plays the warp, with the trip’s own moments, for a trip through a door, and not the old whoosh', () => {
        const { audio, events, off } = setup();
        events.emit('world.travelling', { to: 'about', duration: TRIP.total, portal: 'in' });
        expect(audio.warp).toHaveBeenCalledWith('in', TRIP);
        expect(audio.play).not.toHaveBeenCalledWith('travel');
        events.emit('world.travelling', { to: 'hub', duration: TRIP.total, portal: 'out' });
        expect(audio.warp).toHaveBeenLastCalledWith('out', TRIP);
        off();
    });

    it('keeps the old whoosh and arrival for any other jump', () => {
        const { audio, events, off } = setup();
        events.emit('world.travelling', { to: 'safehouse', duration: 1.1 });
        expect(audio.play).toHaveBeenCalledWith('travel');
        events.emit('world.arrived', { to: 'safehouse' });
        expect(audio.play).toHaveBeenCalledWith('arrive');
        expect(audio.warp).not.toHaveBeenCalled();
        off();
    });

    it('does not play the arrival twice: the warp has its own', () => {
        vi.useFakeTimers();
        const { audio, events, stop, off } = setup();
        events.emit('world.travelling', { to: 'about', duration: TRIP.total, portal: 'in' });
        vi.advanceTimersByTime(TRIP.total * 1000);
        events.emit('world.arrived', { to: 'about' });
        expect(audio.play).not.toHaveBeenCalledWith('arrive');
        expect(stop).not.toHaveBeenCalled();
        off();
        vi.useRealTimers();
    });

    it('fades the warp and plays the arrival when the trip is cut short', () => {
        vi.useFakeTimers();
        const { audio, events, stop, off } = setup();
        events.emit('world.travelling', { to: 'about', duration: TRIP.total, portal: 'in' });
        vi.advanceTimersByTime(900);
        events.emit('world.arrived', { to: 'about' });
        expect(stop).toHaveBeenCalledOnce();
        expect(audio.play).toHaveBeenCalledWith('arrive');
        off();
        vi.useRealTimers();
    });
});

describe('the music for the mood of the visit', () => {
    it('grooves while hacking, wonders in the calm city, is eerie in the safehouse and horror after', () => {
        expect(Object.fromEntries(MOODS.map((m) => [m, ARRANGEMENT[situationOf(m)]]))).toEqual({
            hacking: 'groove',
            diving: 'warp',
            calm: 'calm',
            uneasy: 'falter',
            turning: 'falter',
            angry: 'chase',
            sheltered: 'eerie',
            hunted: 'horror'
        });
    });

    it('follows the mood on the bus, and plays the rush of the dive as it begins', () => {
        const { audio, events } = setup();
        events.emit('atmosphere.changed', { from: 'hacking', to: 'diving' });
        expect(audio.setArrangement).toHaveBeenLastCalledWith('warp');
        expect(audio.play).toHaveBeenCalledWith('dive');
        events.emit('atmosphere.changed', { from: 'diving', to: 'calm' });
        expect(audio.setArrangement).toHaveBeenLastCalledWith('calm');
        expect(audio.play).toHaveBeenCalledTimes(1);
    });

    it('plays the rig’s keys and printing, and the scanner, as they announce them', () => {
        const { audio, events } = setup();
        events.emit('intrusion.struck', { sound: 'print' });
        events.emit('identity.sounded', { sound: 'shutter' });
        expect(audio.play).toHaveBeenCalledWith('print');
        expect(audio.play).toHaveBeenCalledWith('shutter');
    });

    it('gives the break-in’s hats the alias as it is granted, and leaves the groove when skipped', () => {
        const { audio, events } = setup();
        events.emit('identity.sounded', { sound: 'granted', alias: 'hollow_moth.3f' });
        expect(audio.setAlias).toHaveBeenCalledWith('hollow_moth.3f');
        events.emit('atmosphere.changed', { from: 'hacking', to: 'calm' });
        expect(audio.setArrangement).toHaveBeenLastCalledWith('calm');
    });

    it('plays the jukebox’s track and the room round where you stand in the arcade, and stops outside', () => {
        const { audio, events } = setup();
        events.emit('atmosphere.changed', { from: 'calm', to: 'calm', where: 'arcade', track: 3 });
        expect(audio.setArrangement).toHaveBeenLastCalledWith('arcade', 3);
        const room = vi.mocked(audio.setRoom);
        expect(room.mock.lastCall?.[0]?.length).toBeGreaterThan(0);
        events.emit('opening.stood', { place: 'arcade', station: 'row' });
        const row = room.mock.lastCall?.[0];
        events.emit('opening.stood', { place: 'arcade', station: 'booth' });
        expect(room.mock.lastCall?.[0]).not.toEqual(row);
        // out in the street the arcade's mix gives way to the street's own bed
        events.emit('atmosphere.changed', { from: 'calm', to: 'calm', where: 'street' });
        const street = room.mock.lastCall?.[0];
        expect(street?.length).toBeGreaterThan(0);
        expect(street?.every((s) => typeof s.sound === 'object' && 'bed' in s.sound)).toBe(true);
        // standing somewhere in the arcade's terms while outside it turns nothing on
        events.emit('opening.stood', { place: 'arcade', station: 'row' });
        expect(room).toHaveBeenLastCalledWith(undefined);
    });

    it('sounds the blows: a kill’s bolt and husk, a punch, a hit, a sweep rippling to one blast', () => {
        const { audio, events } = setup();
        const deed = (verb: DeedVerb, thing = 'husk') => events.emit('opening.acted', { deed: { verb, thing, detail: 0 } });
        deed('zap');
        expect(audio.play).toHaveBeenCalledWith('zap', 0);
        expect(audio.play).toHaveBeenCalledWith('husk', 0.12);
        deed('punch');
        expect(audio.play).toHaveBeenCalledWith('punch', 0);
        deed('hit', 'pounce');
        expect(audio.play).toHaveBeenCalledWith('hit', 0);
        expect(audio.play).toHaveBeenCalledWith('glitch', 0.08);
        // the signal lost to the city's grab is the same; thrown as the snow globe it is nothing
        vi.mocked(audio.play).mockClear();
        deed('strike', 'globe');
        expect(audio.play).not.toHaveBeenCalled();
        deed('strike', 'grab');
        expect(audio.play).toHaveBeenCalledWith('hit', 0);
    });

    it('ripples a pkill: a zap a husk in one go, each held back a little, and a blast over the lot', () => {
        const { audio, events } = setup();
        const deed = (verb: DeedVerb) => events.emit('opening.acted', { deed: { verb, thing: 'husk', detail: 0 } });
        for (let i = 0; i < 4; i++) deed('zap');
        const zaps = vi.mocked(audio.play).mock.calls.filter(([effect]) => effect === 'zap');
        const afters = zaps.map(([, after]) => after as number);
        expect(afters).toHaveLength(4);
        [0, 0.07, 0.14, 0.21].forEach((want, i) => expect(afters[i]).toBeCloseTo(want, 5));
        expect(audio.play).toHaveBeenCalledWith('blast', expect.any(Number));
    });

    it('changes the bed as you walk the street, and plays the big sounds', () => {
        const { audio, events } = setup();
        const room = vi.mocked(audio.setRoom);
        events.emit('atmosphere.changed', { from: 'diving', to: 'calm', where: 'street' });
        events.emit('opening.stood', { place: 'hub', station: 'platform' });
        const station = room.mock.lastCall?.[0];
        events.emit('opening.stood', { place: 'hub', station: 'backalley' });
        expect(room.mock.lastCall?.[0]).not.toEqual(station);
        events.emit('city.blast', {});
        expect(audio.play).toHaveBeenLastCalledWith('blast');
        events.emit('stage.changed', { from: 'explore', to: 'blackout' });
        expect(audio.play).toHaveBeenLastCalledWith('glitch');
    });

    it('plays what is done in the arcade, each sound at its moment', () => {
        const { audio, events } = setup();
        events.emit('opening.acted', { deed: { verb: 'use', thing: 'changer' } });
        expect(audio.play).toHaveBeenLastCalledWith('coin', 0);
        events.emit('opening.acted', { deed: { verb: 'clear', thing: 'look', detail: 1 } });
        expect(audio.play).toHaveBeenCalledWith('ticket', 0);
        expect(audio.play).toHaveBeenLastCalledWith('cleared', 0.55);
    });

    it('answers the arcade’s tells: a dropped beat for the demo’s frame, a sound for the rest', () => {
        const { audio, events } = setup();
        events.emit('arcade.glimpsed', { tell: 'demo' });
        expect(audio.dropBeat).toHaveBeenCalledOnce();
        expect(audio.play).not.toHaveBeenCalled();
        events.emit('arcade.glimpsed', { tell: 'claw' });
        expect(audio.play).toHaveBeenLastCalledWith('hum');
        events.emit('arcade.glimpsed', { tell: 'scores' });
        expect(audio.play).toHaveBeenCalledTimes(1);
        events.emit('arcade.noticed', { hidden: 'claw-pile' });
        expect(audio.play).toHaveBeenLastCalledWith('noticed');
    });

    it('muffles everything while the world is slowed, and only then', () => {
        const { audio, events } = setup();
        events.emit('opening.paced', { rate: 0.1 });
        expect(audio.setSlowed).toHaveBeenLastCalledWith(true);
        events.emit('opening.paced', { rate: 1 });
        expect(audio.setSlowed).toHaveBeenLastCalledWith(false);
    });

    it('sounds an attack twisted clear of in the fall', () => {
        const { audio, events } = setup();
        vi.mocked(audio.play).mockClear();
        events.emit('opening.acted', {
            gesture: 'dodge',
            deed: { verb: 'dodge', thing: 'slab', detail: 0 }
        });
        expect(vi.mocked(audio.play).mock.calls.map(([effect]) => effect)).toContain('evaded');
        vi.mocked(audio.play).mockClear();
        events.emit('opening.acted', {
            gesture: 'jolt',
            deed: { verb: 'hit', thing: 'slab', detail: 0 }
        });
        expect(vi.mocked(audio.play).mock.calls.map(([effect]) => effect)).not.toContain('evaded');
    });

    it('sets a bowl or a cup down on the street, and chimes the command learned', () => {
        const { audio, events } = setup();
        for (const verb of ['eat', 'drink'] as const) {
            vi.mocked(audio.play).mockClear();
            events.emit('opening.acted', { gesture: 'take', deed: { verb, thing: 'x' } });
            expect(vi.mocked(audio.play).mock.calls).toEqual([['pickup'], ['cleared', 0.6]]);
        }
    });

    it('runs the train in with the ride’s own moments, pulls it out behind you, and fades it if skipped', () => {
        const { audio, events, stop, off } = setup();
        events.emit('story.beat', { beat: 'ride' });
        expect(audio.ride).toHaveBeenCalledWith({ brake: RIDE_BRAKES, stop: RIDE_SECONDS });
        events.emit('story.beat', { beat: 'platform' });
        expect(stop).not.toHaveBeenCalled();
        events.emit('story.beat', { beat: 'roam' });
        expect(audio.depart).toHaveBeenCalledOnce();
        vi.mocked(stop).mockClear();
        events.emit('story.beat', { beat: 'ride' });
        vi.mocked(stop).mockClear();
        events.emit('story.beat', { beat: 'stir' });
        expect(stop).toHaveBeenCalled();
        expect(audio.depart).toHaveBeenCalledOnce();
        off();
    });

    it('sounds the city waking, the shutter giving way and the way out, beat by beat', () => {
        const { audio, events } = setup();
        const heard = (beat: BeatId) => {
            vi.mocked(audio.play).mockClear();
            events.emit('story.beat', { beat });
            return vi.mocked(audio.play).mock.calls.map(([effect]) => effect);
        };
        expect(heard('ride')).toEqual([]);
        expect(heard('platform')).toEqual(['chime']);
        expect(heard('notice')).toEqual([]);
        expect(heard('seen')).toEqual(['flood']);
        expect(heard('chase1')).toEqual([]);
        expect(heard('cliff')).toEqual(['crack']);
        expect(heard('fall')).toEqual(['dive']);
        expect(heard('through')).toEqual(['portal']);
        expect(heard('safe')).toEqual([]);
    });
});

describe('the sound of the channel', () => {
    it('chirps as a transmission opens, falls as it docks, and blips at the speaker’s pitch', () => {
        const { audio, events, off } = setup();
        events.emit('comms.sounded', { kind: 'in', pitch: 1.3 });
        expect(audio.play).toHaveBeenLastCalledWith('msgIn', 0, 1.3);
        events.emit('comms.sounded', { kind: 'blip', pitch: 0.5 });
        expect(audio.play).toHaveBeenLastCalledWith('blip', 0, 0.5);
        events.emit('comms.sounded', { kind: 'out', pitch: 1 });
        expect(audio.play).toHaveBeenLastCalledWith('msgOut', 0, 1);
        off();
    });

    it('builds the chase leg by leg, and drops out in the air off the roof onto the train', () => {
        vi.useFakeTimers();
        const { events, audio } = setup();
        expect(driveOf('chase1')).toBe(0);
        expect(driveOf('chase7')).toBe(1);
        expect(driveOf('roam')).toBeUndefined();
        events.emit('story.beat', { beat: 'chase4' });
        expect(audio.setDrive).toHaveBeenLastCalledWith(driveOf('chase4'));
        events.emit('city.moved', { move: 'leap', seconds: 0.75, way: 'gap' });
        expect(audio.setHush).not.toHaveBeenCalled();
        events.emit('city.moved', { move: 'leap', seconds: 0.75, way: 'train' });
        expect(audio.setHush).toHaveBeenLastCalledWith(true);
        vi.advanceTimersByTime(800);
        expect(audio.setHush).toHaveBeenLastCalledWith(false);
        vi.useRealTimers();
    });

    it('drops the song to a heart and dread while the walk holds you on the man, and sounds the visor’s alarms', () => {
        const { audio, events } = setup();
        events.emit('walk.held', { held: true });
        expect(audio.setStalked).toHaveBeenLastCalledWith(true);
        events.emit('walk.held', { held: false });
        expect(audio.setStalked).toHaveBeenLastCalledWith(false);
        events.emit('alert.sounded', { kind: 'warning' });
        expect(audio.play).toHaveBeenLastCalledWith('warn');
        events.emit('alert.sounded', { kind: 'danger' });
        expect(audio.play).toHaveBeenLastCalledWith('alarm');
    });

    it('beats a heart under it all once signal is low, faster the less is left', () => {
        vi.useFakeTimers();
        let signal = 100;
        const heard = vi.fn();
        const stop = heartbeat(() => signal, heard);
        vi.advanceTimersByTime(3000);
        expect(heard).not.toHaveBeenCalled();
        signal = 70;
        vi.advanceTimersByTime(3000);
        const some = heard.mock.calls.length;
        expect(some).toBeGreaterThan(1);
        signal = 40;
        heard.mockClear();
        vi.advanceTimersByTime(3000);
        expect(heard.mock.calls.length).toBeGreaterThan(some);
        expect(heard).toHaveBeenCalledWith('heart');
        stop();
        heard.mockClear();
        vi.advanceTimersByTime(3000);
        expect(heard).not.toHaveBeenCalled();
        vi.useRealTimers();
    });
});

describe('the sound of the page itself', () => {
    const heard = (type: string) => (window.addEventListener as ReturnType<typeof vi.fn>).mock.calls.find(([name]) => name === type)![1] as (event: unknown) => void;

    it('wakes the audio on the first touch of any kind, the browser having said not before', () => {
        const { audio, off } = setup();
        heard('pointerdown')({});

        expect(audio.start).toHaveBeenCalled();
        off();
    });

    it('ticks a key typed into a field, and a stroke on Enter, but not one held down or typed anywhere else', () => {
        class Field {}
        vi.stubGlobal('HTMLInputElement', Field);
        const { audio, off } = setup();
        const keydown = heard('keydown');
        const field = new Field();
        keydown({ target: field, key: 'a', repeat: false });
        keydown({ target: field, key: 'Backspace', repeat: false });
        keydown({ target: field, key: 'Enter', repeat: false });
        keydown({ target: field, key: 'a', repeat: true });
        keydown({ target: field, key: 'Shift', repeat: false });
        keydown({ target: {}, key: 'a', repeat: false });

        expect(audio.play).toHaveBeenCalledWith('enter');
        expect((audio.play as ReturnType<typeof vi.fn>).mock.calls.filter(([n]) => n === 'key')).toHaveLength(2);
        off();
    });
});
