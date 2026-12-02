import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '$lib/core/messaging/bus';
import { TRIP } from '$lib/engine/scene/transition';
import { Watcher } from '$lib/features/watcher';
import type { SoundEngine } from '$lib/features/audio';
import type { Events } from './messages';
import { directSound } from './sound';

const setup = () => {
	vi.stubGlobal('window', { addEventListener: vi.fn(), removeEventListener: vi.fn() });
	const stop = vi.fn();
	const sound = {
		start: vi.fn(),
		play: vi.fn(),
		setMood: vi.fn(),
		warp: vi.fn(() => ({ stop }))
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
