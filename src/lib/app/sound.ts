import { get } from 'svelte/store';
import type { Atmosphere } from './atmosphere';
import type { EventBus } from '#lib/core/messaging/bus';
import type { Events } from './messages';
import type { Watcher, WatcherEvent } from '#lib/kit/watcher';
import type { SoundEngine } from '#lib/kit/audio';
import { soundMood } from '#lib/kit/audio';
import type { Effect } from '#lib/kit/audio';
import { TRIP } from '#lib/engine/scene/transition';
import { dangerOf } from './world/danger';
import { deedSounds, type Tell } from '#lib/visit/arcade';
import { RIDE_BRAKES, RIDE_SECONDS, WRECK_WAY } from '#lib/visit/street';
import { Ear, driveOf } from './ear';
import { DisposableManager } from '#lib/engine/shared/disposable';

const WATCHER_SOUNDS: Partial<Record<WatcherEvent, Effect>> = {
	stirring: 'stirring',
	intercept: 'intercept',
	evaded: 'evaded',
	seen: 'seen',
	traced: 'traced',
	scare: 'seen'
};

/** What each of the arcade's tells sounds like, if anything (the demo's drops a beat). */
export const TELL_SOUNDS: Partial<Record<Tell, Effect>> = {
	quorum: 'tick',
	claw: 'hum',
	photo: 'shutter',
	receipt: 'ticket'
};

/** What the street's turning sounds like, beat by beat (`visit/street/alive.ts`). */
/**
 * The heart: while signal is under `DANGER.from`, a beat each `dangerOf(signal).beat` seconds
 * (the visor's red pulse, heard). Returns what stops it.
 */
export const heartbeat = (signal: () => number, play: (effect: Effect) => void) => {
	let timer: ReturnType<typeof setTimeout> | undefined;
	const next = () => {
		const { edge, beat } = dangerOf(signal());
		if (edge > 0) play('heart');
		timer = setTimeout(next, (edge > 0 ? beat : 0.5) * 1000);
	};
	timer = setTimeout(next, 500);
	return () => clearTimeout(timer);
};

/** Seconds from a flash to its thunder: it is a way off, never the same way. */
export const thunderAfter = (random = Math.random) => 0.7 + random() * 1.6;

export { driveOf };

/** The pack coming for you, heard: one leaping, one rushing in, all of them at once. */
export const FIGHT_SOUNDS: Partial<Record<string, Effect>> = {
	pounce: 'swoop',
	rush: 'grab',
	swarm: 'flood'
};

/**
 * What the blows of the fights sound like, by the deed that told them: `sudo kill` (a bolt, and
 * the husk coming apart), the right hand's strike, and being hit (the impact, then the signal
 * breaking up). A strike thrown as the snow globe is only the dodge.
 */
export const BLOW_SOUNDS: Partial<Record<string, readonly { effect: Effect; after: number }[]>> = {
	zap: [
		{ effect: 'zap', after: 0 },
		{ effect: 'husk', after: 0.12 }
	],
	punch: [
		{ effect: 'punch', after: 0 },
		{ effect: 'husk', after: 0.1 }
	],
	hit: [
		{ effect: 'hit', after: 0 },
		{ effect: 'glitch', after: 0.08 }
	],
	strike: [
		{ effect: 'hit', after: 0 },
		{ effect: 'glitch', after: 0.08 }
	]
};

/** A `pkill` tells one zap a husk, all at once: the nth within this long is held back so they ripple. */
export const RIPPLE = { within: 60, gap: 0.07, most: 0.5 } as const;

export const BEAT_SOUNDS: Partial<Record<string, Effect>> = {
	platform: 'chime',
	seen: 'flood',
	turned: 'crack',
	cliff: 'crack',
	fall: 'dive',
	through: 'portal',
	valgrind: 'intercept'
};

/**
 * Plays the world: listens to the mood of the visit, the Watcher, the terminal, travel, the
 * break-in's rig and identity scans, all on the event bus. Returns the unsubscribe.
 */
export const directSound = (
	sound: SoundEngine,
	watcher: Watcher,
	events: EventBus<Events>,
	/** The mood of the visit when this starts listening (it hears every change after). */
	now: Atmosphere = 'hacking',
	/** What the visit sounds like, as a machine (`app/ear.ts`); the director's own when it is shown. */
	ear: Ear = new Ear()
) => {
	// any gesture may be the first one the browser will accept
	const wake = () => sound.start();
	const typed = (event: KeyboardEvent) => {
		sound.start();
		if (!(event.target instanceof HTMLInputElement) || event.repeat) return;
		if (event.key === 'Enter') sound.play('enter');
		else if (event.key.length === 1 || event.key === 'Backspace') sound.play('key');
	};
	const disposable = new DisposableManager();
	window.addEventListener('pointerdown', wake, true);
	disposable.addSubscriber(() => window.removeEventListener('pointerdown', wake, true));
	window.addEventListener('keydown', typed, true);
	disposable.addSubscriber(() => window.removeEventListener('keydown', typed, true));

	let reaching: string | undefined;
	let warping: { trip: ReturnType<SoundEngine['warp']>; at: number } | undefined;
	/** The train you are on or have just left, while it is heard. */
	let train: ReturnType<SoundEngine['ride']>;
	let at: string | undefined;
	/** How much signal is left, for the heart. */
	let signal = 100;
	/** When the last bolt of a `kill` was heard, and how many have followed it closely. */
	let zappedAt = -Infinity;
	let rippled = 0;
	// the mood, the place and the chase decide one configuration (`app/ear.ts`); apply what moved
	disposable.addSubscriber(
		ear.onConfig((config, before) => {
			if (
				!before ||
				config.arrangement !== before.arrangement ||
				config.track !== before.track
			) {
				if (config.track === undefined) sound.setArrangement(config.arrangement);
				else sound.setArrangement(config.arrangement, config.track);
			}
			if (!before || JSON.stringify(config.room) !== JSON.stringify(before.room))
				sound.setRoom(config.room);
			if (config.drive !== undefined && config.drive !== before?.drive)
				sound.setDrive(config.drive);
			if (config.hush !== (before?.hush ?? false)) sound.setHush(config.hush);
		})
	);
	ear.start(now);
	disposable.addSubscriber(ear.stop);
	/** In the air off the roof: the music out. */
	let hushed = false;
	const off = [
		// the music follows the mood of the visit; the dive has its own rush as well
		events.on('atmosphere.changed', ({ to, where, track }) => {
			ear.send({ type: 'mood', mood: to, where, track });
			if (to === 'diving') sound.play('dive');
		}),
		// the break-in's rig typing and printing, and the scanner, in step with their screens
		events.on('intrusion.struck', ({ sound: struck }) => sound.play(struck)),
		events.on('identity.sounded', ({ sound: made, alias }) => {
			if (alias) sound.setAlias(alias);
			// the music holds back while you are scanned, and drops as you are let in
			if (made === 'scan') sound.setScanning(true);
			if (made === 'granted') sound.setScanning(false);
			sound.play(made);
		}),
		// transmissions: a chirp as one opens, a falling one as it docks, a blip in the speaker's voice
		events.on('comms.sounded', ({ kind, pitch }) =>
			sound.play(kind === 'in' ? 'msgIn' : kind === 'out' ? 'msgOut' : 'blip', 0, pitch)
		),
		watcher.subscribe((snapshot) => {
			sound.setMood(soundMood(snapshot));
			signal = snapshot.integrity;
		}),
		// your heart under it all as the signal goes, faster the less is left: the red edge, heard
		heartbeat(
			() => signal,
			(beat) => sound.play(beat)
		),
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
		// a strike, and a while after it its thunder; a train going by over the street
		events.on('world.lightning', () => sound.play('thunder', thunderAfter())),
		events.on('city.trainPassed', ({ from }) => void sound.passing(from)),
		events.on('city.lurked', () => sound.play('lurk')),
		events.on('city.blast', () => sound.play('blast')),
		// the last fight: the signal breaks up as it begins
		events.on('stage.changed', ({ to }) => {
			if (to === 'blackout') sound.play('glitch');
		}),
		events.on('city.rose', ({ distance, rise, pan }) => void sound.rose(distance, rise, pan)),
		// off the roof onto the falling train: the music drops out in the air, and hits as you land
		events.on('city.moved', ({ move, seconds, way }) => {
			if (way !== WRECK_WAY || move !== 'leap' || hushed) return;
			hushed = true;
			ear.send({ type: 'hush', hush: true });
			setTimeout(
				() => {
					ear.send({ type: 'hush', hush: false });
					hushed = false;
				},
				(seconds ?? 0.75) * 1000
			);
		}),
		events.on('opening.paced', ({ rate }) => sound.setSlowed(rate < 1)),
		events.on('city.stood', ({ ward }) => ear.send({ type: 'ward', ward })),
		events.on('opening.stood', ({ place, station }) =>
			ear.send({ type: 'stood', place, station })
		),
		// the arcade's tells, heard: a dropped beat, a tick, a hum, a shutter, a printer
		events.on('arcade.glimpsed', ({ tell }) => {
			if (tell === 'demo') sound.dropBeat();
			const heard = TELL_SOUNDS[tell];
			if (heard) sound.play(heard);
		}),
		events.on('arcade.noticed', () => sound.play('noticed')),
		// a kart made a lap: the cannons, and the fanfare (only heard in the arcade)
		events.on('arcade.lapped', () => {
			if (ear.state === 'arcade') sound.play('confetti');
		}),
		// the city wakes behind you, the shutter gives way, and something green opens as you go off
		// (the skip as something stirs is the music's own: the breath before the turn)
		events.on('story.beat', ({ beat }) => {
			// the train: heard all the way in, and pulling out once you are off it; skipped off
			// either, it fades
			if (beat === 'ride') train = sound.ride({ brake: RIDE_BRAKES, stop: RIDE_SECONDS });
			else if (beat !== 'platform') {
				train?.stop(0.6);
				train = at === 'platform' && beat === 'roam' ? sound.depart() : undefined;
			}
			at = beat;
			// the chase builds leg by leg
			ear.send({ type: 'beat', beat });
			const heard = BEAT_SOUNDS[beat ?? ''];
			if (heard) sound.play(heard);
		}),
		// what is done in the arcade: coins, the claw, the booth's flash, tickets
		events.on('opening.acted', ({ deed }) => {
			for (const cue of deed ? deedSounds(deed) : []) sound.play(cue.effect, cue.after);
			// one of the pack coming for you
			const coming = deed && FIGHT_SOUNDS[deed.verb];
			if (coming) sound.play(coming);
			// the blows: a kill's bolt (a sweep of them ripples, ending in one big blast), a punch, a hit
			const blow = deed && BLOW_SOUNDS[deed.verb];
			if (blow && !(deed.verb === 'strike' && deed.thing === 'globe')) {
				const now = performance.now();
				rippled = deed.verb === 'zap' && now - zappedAt < RIPPLE.within ? rippled + 1 : 0;
				if (deed.verb === 'zap') zappedAt = now;
				const late = Math.min(RIPPLE.most, rippled * RIPPLE.gap);
				for (const cue of blow) sound.play(cue.effect, cue.after + late);
				if (rippled === 2) sound.play('blast', late + 0.15);
			}
			// in the fall: an attack twisted clear of (a hit is heard as the Watcher's scare)
			if (deed?.verb === 'dodge') sound.play('evaded');
			// a bowl or a cup on the street: set down, and the chime of a command learned
			if (deed?.verb === 'eat' || deed?.verb === 'drink') {
				sound.play('pickup');
				sound.play('cleared', 0.6);
			}
		}),
		events.on('drones.near', ({ level }) => sound.setWhisper(level / 10)),
		events.on('ambush.said', () => sound.play('comm')),
		events.on('ambush.struck', ({ by }) => {
			if (by === 'drone') sound.play('swoop');
		}),
		events.on('shell.aimed', ({ to }) => {
			if (to && to !== reaching) sound.play('reach');
			reaching = to;
		})
	];
	sound.setMood(soundMood(get(watcher)));

	for (const unsubscribe of off) if (unsubscribe) disposable.addSubscriber(unsubscribe);
	return disposable.dispose;
};
