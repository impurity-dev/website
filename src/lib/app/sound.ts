import { get } from 'svelte/store';
import type { EventBus } from '$lib/core/messaging/bus';
import type { Events } from './messages';
import { scanRequest } from '$lib/features/identity/verify';
import type { Watcher, WatcherEvent } from '$lib/features/watcher/watcher';
import { story } from '$lib/features/opening/story';
import type { SoundEngine } from '$lib/features/audio/engine';
import { soundMood } from '$lib/features/audio/mood';
import type { Effect } from '$lib/features/audio/synth';

const WATCHER_SOUNDS: Partial<Record<WatcherEvent, Effect>> = {
	stirring: 'stirring',
	intercept: 'intercept',
	evaded: 'evaded',
	seen: 'seen',
	traced: 'traced',
	scare: 'seen'
};

/** Seconds into the identity scan that its camera flash fires. */
const FLASH_AFTER = 3050;

/**
 * Plays the world: listens to the Watcher, the terminal, travel and identity scans.
 * Returns the unsubscribe.
 */
export const directSound = (sound: SoundEngine, watcher: Watcher, events: EventBus<Events>) => {
	// any gesture may be the first one the browser will accept
	const wake = () => sound.start();
	const typed = (event: KeyboardEvent) => {
		sound.start();
		if (!(event.target instanceof HTMLInputElement) || event.repeat) return;
		if (event.key === 'Enter') sound.play('enter');
		else if (event.key.length === 1 || event.key === 'Backspace') sound.play('key');
	};
	window.addEventListener('pointerdown', wake, true);
	window.addEventListener('keydown', typed, true);

	let flash: ReturnType<typeof setTimeout> | undefined;
	let reaching: string | undefined;
	let said = story.snapshot().serial;
	const off = [
		story.subscribe(({ message, serial }) => {
			// a chirp as someone comes on the channel
			if (message && serial !== said) sound.play('comm');
			said = serial;
		}),
		watcher.subscribe((snapshot) => sound.setMood(soundMood(snapshot))),
		events.on('watcher.acted', ({ what }) => {
			const effect = WATCHER_SOUNDS[what];
			if (effect) sound.play(effect);
		}),
		events.on('world.travelling', () => sound.play('travel')),
		events.on('world.arrived', () => sound.play('arrive')),
		events.on('shell.aimed', ({ to }) => {
			if (to && to !== reaching) sound.play('reach');
			reaching = to;
		}),
		scanRequest.subscribe((request) => {
			clearTimeout(flash);
			if (!request) return;
			sound.play('scan');
			flash = setTimeout(() => sound.play('shutter'), FLASH_AFTER);
		})
	];
	sound.setMood(soundMood(get(watcher)));

	return () => {
		clearTimeout(flash);
		window.removeEventListener('pointerdown', wake, true);
		window.removeEventListener('keydown', typed, true);
		for (const unsubscribe of off) unsubscribe();
	};
};
