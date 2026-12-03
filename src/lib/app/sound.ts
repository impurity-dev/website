import { get, type Readable } from 'svelte/store';
import type { EventBus } from '$lib/core/messaging/bus';
import type { Events } from './messages';
import { scanRequest } from '$lib/features/identity';
import type { Watcher, WatcherEvent } from '$lib/features/watcher';
import { story } from '$lib/features/opening';
import type { SoundEngine } from '$lib/features/audio';
import { soundMood } from '$lib/features/audio';
import type { Effect, Scene } from '$lib/features/audio';
import { TRIP } from '$lib/engine/scene/transition';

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
/** The music for where the visit is: the groove until something notices you, then the score. */
export const sceneFor = (
	app: string | undefined,
	beat: string | undefined,
	started: boolean
): Scene => {
	if (app === 'boot' || app === 'scan') return 'groove';
	if (app !== 'world') return 'eerie';
	// in, and still free outside the city (or about to be)
	if (!started || beat === 'roam') return 'groove';
	return beat === 'stir' || beat === 'notice' ? 'falter' : 'eerie';
};

export const directSound = (
	sound: SoundEngine,
	watcher: Watcher,
	events: EventBus<Events>,
	/** Where the visit is: break-in, scan or the world. */
	experience?: Readable<{ app: string }>
) => {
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
	let warping: { trip: ReturnType<SoundEngine['warp']>; at: number } | undefined;
	let said = story.snapshot().serial;
	let app: string | undefined;
	const pick = () => sound.setScene(sceneFor(app, story.snapshot().beat, story.started));
	const off = [
		experience?.subscribe((now) => {
			app = now.app;
			pick();
		}),
		story.subscribe(({ message, serial }) => {
			pick();
			// a chirp as someone comes on the channel
			if (message && serial !== said) sound.play('comm');
			said = serial;
		}),
		watcher.subscribe((snapshot) => sound.setMood(soundMood(snapshot))),
		events.on('watcher.acted', ({ what }) => {
			const effect = WATCHER_SOUNDS[what];
			if (effect) sound.play(effect);
		}),
		events.on('world.travelling', ({ portal }) => {
			// a trip through a door has a score of its own; any other jump has the old whoosh
			if (!portal) return sound.play('travel');
			warping = { trip: sound.warp(portal, TRIP), at: performance.now() };
		}),
		events.on('world.arrived', () => {
			if (!warping) return sound.play('arrive');
			// cut short (a tap or Escape): the rest of the trip is faded, and the arrival is heard
			const early = performance.now() - warping.at < (TRIP.total - 0.4) * 1000;
			if (early) {
				warping.trip?.stop();
				sound.play('arrive');
			}
			warping = undefined;
		}),
		events.on('city.step', () => sound.play('step')),
		events.on('ambush.said', () => sound.play('comm')),
		events.on('ambush.struck', ({ by }) => {
			if (by === 'drone') sound.play('swoop');
		}),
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
		for (const unsubscribe of off) unsubscribe?.();
	};
};
