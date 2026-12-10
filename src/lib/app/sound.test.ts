import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '$lib/core/messaging/bus';
import { TRIP } from '$lib/engine/scene/transition';
import { Watcher } from '$lib/kit/watcher';
import type { SoundEngine } from '$lib/kit/audio';
import type { Events } from './messages';
import { directSound, driveOf, heartbeat, SCENE_OF } from './sound';
import { RIDE_BRAKES, RIDE_SECONDS } from '$lib/visit/street';

const setup = () => {
	vi.stubGlobal('window', { addEventListener: vi.fn(), removeEventListener: vi.fn() });
	const stop = vi.fn();
	const sound = {
		start: vi.fn(),
		play: vi.fn(),
		setMood: vi.fn(),
		setScene: vi.fn(),
		setRoom: vi.fn(),
		dropBeat: vi.fn(),
		setScanning: vi.fn(),
		setDrive: vi.fn(),
		setHush: vi.fn(),
		setSlowed: vi.fn(),
		warp: vi.fn(() => ({ stop })),
		ride: vi.fn(() => ({ stop })),
		depart: vi.fn(() => ({ stop }))
	} as unknown as SoundEngine;
	const events = new EventBus<Events>();
	const off = directSound(sound, new Watcher(), events);
	return { sound, events, stop, off };
};

describe('the sound of travel', () => {
	it('plays the warp, with the trip’s own moments, for a trip through a door, and not the old whoosh', () => {
		const { sound, events, off } = setup();
		events.emit('world.travelling', { to: 'about', duration: TRIP.total, portal: 'in' });
		expect(sound.warp).toHaveBeenCalledWith('in', TRIP);
		expect(sound.play).not.toHaveBeenCalledWith('travel');
		events.emit('world.travelling', { to: 'hub', duration: TRIP.total, portal: 'out' });
		expect(sound.warp).toHaveBeenLastCalledWith('out', TRIP);
		off();
	});

	it('keeps the old whoosh and arrival for any other jump', () => {
		const { sound, events, off } = setup();
		events.emit('world.travelling', { to: 'safehouse', duration: 1.1 });
		expect(sound.play).toHaveBeenCalledWith('travel');
		events.emit('world.arrived', { to: 'safehouse' });
		expect(sound.play).toHaveBeenCalledWith('arrive');
		expect(sound.warp).not.toHaveBeenCalled();
		off();
	});

	it('does not play the arrival twice: the warp has its own', () => {
		vi.useFakeTimers();
		const { sound, events, stop, off } = setup();
		events.emit('world.travelling', { to: 'about', duration: TRIP.total, portal: 'in' });
		vi.advanceTimersByTime(TRIP.total * 1000);
		events.emit('world.arrived', { to: 'about' });
		expect(sound.play).not.toHaveBeenCalledWith('arrive');
		expect(stop).not.toHaveBeenCalled();
		off();
		vi.useRealTimers();
	});

	it('fades the warp and plays the arrival when the trip is cut short', () => {
		vi.useFakeTimers();
		const { sound, events, stop, off } = setup();
		events.emit('world.travelling', { to: 'about', duration: TRIP.total, portal: 'in' });
		vi.advanceTimersByTime(900);
		events.emit('world.arrived', { to: 'about' });
		expect(stop).toHaveBeenCalledOnce();
		expect(sound.play).toHaveBeenCalledWith('arrive');
		off();
		vi.useRealTimers();
	});
});

describe('the music for the mood of the visit', () => {
	it('grooves while hacking, wonders in the calm city, is eerie in the safehouse and horror after', () => {
		expect(SCENE_OF).toEqual({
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
		const { sound, events } = setup();
		events.emit('atmosphere.changed', { from: 'hacking', to: 'diving' });
		expect(sound.setScene).toHaveBeenLastCalledWith('warp');
		expect(sound.play).toHaveBeenCalledWith('dive');
		events.emit('atmosphere.changed', { from: 'diving', to: 'calm' });
		expect(sound.setScene).toHaveBeenLastCalledWith('calm');
		expect(sound.play).toHaveBeenCalledTimes(1);
	});

	it('plays the rig’s keys and printing, and the scanner, as they announce them', () => {
		const { sound, events } = setup();
		events.emit('intrusion.struck', { sound: 'print' });
		events.emit('identity.sounded', { sound: 'shutter' });
		expect(sound.play).toHaveBeenCalledWith('print');
		expect(sound.play).toHaveBeenCalledWith('shutter');
	});

	it('plays the jukebox’s track and the room round where you stand in the arcade, and stops outside', () => {
		const { sound, events } = setup();
		events.emit('atmosphere.changed', { from: 'calm', to: 'calm', where: 'arcade', track: 3 });
		expect(sound.setScene).toHaveBeenLastCalledWith('arcade', 3);
		const room = vi.mocked(sound.setRoom);
		expect(room.mock.lastCall?.[0]?.length).toBeGreaterThan(0);
		events.emit('opening.stood', { place: 'arcade', station: 'row' });
		const row = room.mock.lastCall?.[0];
		events.emit('opening.stood', { place: 'arcade', station: 'booth' });
		expect(room.mock.lastCall?.[0]).not.toEqual(row);
		events.emit('atmosphere.changed', { from: 'calm', to: 'calm', where: 'street' });
		expect(room).toHaveBeenLastCalledWith(undefined);
		// standing somewhere in the arcade's terms while outside it turns nothing on
		events.emit('opening.stood', { place: 'arcade', station: 'row' });
		expect(room).toHaveBeenLastCalledWith(undefined);
	});

	it('plays what is done in the arcade, each sound at its moment', () => {
		const { sound, events } = setup();
		events.emit('opening.acted', { deed: { verb: 'use', thing: 'changer' } });
		expect(sound.play).toHaveBeenLastCalledWith('coin', 0);
		events.emit('opening.acted', { deed: { verb: 'clear', thing: 'look', detail: 1 } });
		expect(sound.play).toHaveBeenCalledWith('ticket', 0);
		expect(sound.play).toHaveBeenLastCalledWith('cleared', 0.55);
	});

	it('answers the arcade’s tells: a dropped beat for the demo’s frame, a sound for the rest', () => {
		const { sound, events } = setup();
		events.emit('arcade.glimpsed', { tell: 'demo' });
		expect(sound.dropBeat).toHaveBeenCalledOnce();
		expect(sound.play).not.toHaveBeenCalled();
		events.emit('arcade.glimpsed', { tell: 'claw' });
		expect(sound.play).toHaveBeenLastCalledWith('hum');
		events.emit('arcade.glimpsed', { tell: 'scores' });
		expect(sound.play).toHaveBeenCalledTimes(1);
		events.emit('arcade.noticed', { hidden: 'claw-pile' });
		expect(sound.play).toHaveBeenLastCalledWith('noticed');
	});

	it('muffles everything while the world is slowed, and only then', () => {
		const { sound, events } = setup();
		events.emit('opening.paced', { rate: 0.1 });
		expect(sound.setSlowed).toHaveBeenLastCalledWith(true);
		events.emit('opening.paced', { rate: 1 });
		expect(sound.setSlowed).toHaveBeenLastCalledWith(false);
	});

	it('sounds an attack twisted clear of in the fall', () => {
		const { sound, events } = setup();
		vi.mocked(sound.play).mockClear();
		events.emit('opening.acted', {
			gesture: 'dodge',
			deed: { verb: 'dodge', thing: 'slab', detail: 0 }
		});
		expect(vi.mocked(sound.play).mock.calls.map(([effect]) => effect)).toContain('evaded');
		vi.mocked(sound.play).mockClear();
		events.emit('opening.acted', {
			gesture: 'jolt',
			deed: { verb: 'hit', thing: 'slab', detail: 0 }
		});
		expect(vi.mocked(sound.play).mock.calls.map(([effect]) => effect)).not.toContain('evaded');
	});

	it('sets a bowl or a cup down on the street, and chimes the command learned', () => {
		const { sound, events } = setup();
		for (const verb of ['eat', 'drink']) {
			vi.mocked(sound.play).mockClear();
			events.emit('opening.acted', { gesture: 'take', deed: { verb, thing: 'x' } });
			expect(vi.mocked(sound.play).mock.calls).toEqual([['pickup'], ['cleared', 0.6]]);
		}
	});

	it('runs the train in with the ride’s own moments, pulls it out behind you, and fades it if skipped', () => {
		const { sound, events, stop, off } = setup();
		events.emit('story.beat', { beat: 'ride' });
		expect(sound.ride).toHaveBeenCalledWith({ brake: RIDE_BRAKES, stop: RIDE_SECONDS });
		events.emit('story.beat', { beat: 'platform' });
		expect(stop).not.toHaveBeenCalled();
		events.emit('story.beat', { beat: 'roam' });
		expect(sound.depart).toHaveBeenCalledOnce();
		vi.mocked(stop).mockClear();
		events.emit('story.beat', { beat: 'ride' });
		vi.mocked(stop).mockClear();
		events.emit('story.beat', { beat: 'stir' });
		expect(stop).toHaveBeenCalled();
		expect(sound.depart).toHaveBeenCalledOnce();
		off();
	});

	it('sounds the city waking, the shutter giving way and the way out, beat by beat', () => {
		const { sound, events } = setup();
		const heard = (beat: string) => {
			vi.mocked(sound.play).mockClear();
			events.emit('story.beat', { beat });
			return vi.mocked(sound.play).mock.calls.map(([effect]) => effect);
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
		const { sound, events, off } = setup();
		events.emit('comms.sounded', { kind: 'in', pitch: 1.3 });
		expect(sound.play).toHaveBeenLastCalledWith('msgIn', 0, 1.3);
		events.emit('comms.sounded', { kind: 'blip', pitch: 0.5 });
		expect(sound.play).toHaveBeenLastCalledWith('blip', 0, 0.5);
		events.emit('comms.sounded', { kind: 'out', pitch: 1 });
		expect(sound.play).toHaveBeenLastCalledWith('msgOut', 0, 1);
		off();
	});

	it('builds the chase leg by leg, and drops out in the air off the roof onto the train', () => {
		vi.useFakeTimers();
		const { events, sound } = setup();
		expect(driveOf('chase1')).toBe(0);
		expect(driveOf('chase7')).toBe(1);
		expect(driveOf('roam')).toBeUndefined();
		events.emit('story.beat', { beat: 'chase4' });
		expect(sound.setDrive).toHaveBeenLastCalledWith(driveOf('chase4'));
		events.emit('city.moved', { move: 'leap', seconds: 0.75, way: 'gap' });
		expect(sound.setHush).not.toHaveBeenCalled();
		events.emit('city.moved', { move: 'leap', seconds: 0.75, way: 'train' });
		expect(sound.setHush).toHaveBeenLastCalledWith(true);
		vi.advanceTimersByTime(800);
		expect(sound.setHush).toHaveBeenLastCalledWith(false);
		vi.useRealTimers();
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
