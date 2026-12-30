import type { BeatId } from '#lib/visit/story';
import type { WindowService } from '#lib/core/runtime/window-service';
import { get } from 'svelte/store';
import type { Atmosphere } from './atmosphere';
import type { EventBus } from '#lib/core/messaging/bus';
import type { Events } from '#lib/app/stage/messages';
import type { Watcher, WatcherEvent } from '#lib/kit/watcher';
import type { DeedVerb } from '#lib/kit/explore';
import type { AudioEngine } from '#lib/kit/audio';
import { soundMood } from '#lib/kit/audio';
import type { Effect } from '#lib/kit/audio';
import { TRIP } from '#lib/engine/scene/transition';
import { dangerOf } from '#lib/app/host/visor/danger';
import { deedSounds, type Tell } from '#lib/visit/arcade';
import { RIDE_BRAKES, RIDE_SECONDS, WRECK_WAY } from '#lib/visit/street';
import { AudioDirector, driveOf } from './audio-director';
import { Lifecycle } from '#lib/core/lifecycle/lifecycle';

const WATCHER_SOUNDS: Partial<Record<WatcherEvent, Effect>> = {
    stirring: 'stirring',
    intercept: 'intercept',
    evaded: 'evaded',
    seen: 'seen',
    traced: 'traced',
    scare: 'seen'
};

/** What each of the arcade's tells sounds like, if anything (the demo's drops a beat). */
const TELL_SOUNDS: Partial<Record<Tell, Effect>> = {
    quorum: 'tick',
    claw: 'hum',
    photo: 'shutter',
    receipt: 'ticket'
};

/** What the street's turning sounds like, beat by beat (`visit/street/town/alive.ts`). */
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
const thunderAfter = (random = Math.random) => 0.7 + random() * 1.6;

export { driveOf };

/** The pack coming for you, heard: one leaping, one rushing in, all of them at once. */
const FIGHT_SOUNDS: Partial<Record<DeedVerb, Effect>> = {
    pounce: 'swoop',
    rush: 'grab',
    swarm: 'flood'
};

/**
 * What the blows of the fights sound like, by the deed that told them: `sudo kill` (a bolt, and
 * the husk coming apart), the right hand's strike, and being hit (the impact, then the signal
 * breaking up). A strike thrown as the snow globe is only the dodge.
 */
const BLOW_SOUNDS: Partial<Record<DeedVerb, readonly { effect: Effect; after: number }[]>> = {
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

/** A `pkill` tells one zap a husk, all at once: the nth within this long is held back so they ripple, and past `voices` of them there are no more to hear (a city's worth would stack and hang on). */
const RIPPLE = { within: 60, gap: 0.07, most: 0.5, voices: 6 } as const;

const BEAT_SOUNDS: Partial<Record<BeatId, Effect>> = {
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
 * break-in's rig and identity scans, all on the event bus; `dispose` stops listening.
 */
type SoundDirectorProps = {
    audio: AudioEngine;
    watcher: Watcher;
    events: EventBus<Events>;
    now: Atmosphere;
    audioDirector: AudioDirector;
    windowService: WindowService;
};

class SoundDirector extends Lifecycle {
    constructor(props: SoundDirectorProps) {
        super();
        const { audio, watcher, events, now, audioDirector, windowService } = props;
        // any gesture may be the first one the browser will accept
        const wake = () => audio.start();
        const typed = (event: KeyboardEvent) => {
            audio.start();
            if (!(event.target instanceof HTMLInputElement) || event.repeat) return;
            if (event.key === 'Enter') audio.play('enter');
            else if (event.key.length === 1 || event.key === 'Backspace') audio.play('key');
        };
        this.ownSubscriber(windowService.listen('pointerdown', wake, true));
        this.ownSubscriber(windowService.listen('keydown', typed, true));

        let reaching: string | undefined;
        let warping: { trip: ReturnType<AudioEngine['warp']>; at: number } | undefined;
        /** The train you are on or have just left, while it is heard. */
        let train: ReturnType<AudioEngine['ride']>;
        let at: BeatId | undefined;
        /** How much signal is left, for the heart. */
        let signal = 100;
        /** When the last bolt of a `kill` was heard, and how many have followed it closely. */
        let zappedAt = -Infinity;
        let rippled = 0;
        // the mood, the place and the chase decide one configuration (`app/ear.ts`); apply what moved
        this.ownSubscriber(
            audioDirector.onConfig((config, before) => {
                if (!before || config.arrangement !== before.arrangement || config.track !== before.track) {
                    if (config.track === undefined) audio.setArrangement(config.arrangement);
                    else audio.setArrangement(config.arrangement, config.track);
                }
                if (!before || JSON.stringify(config.room) !== JSON.stringify(before.room)) audio.setRoom(config.room);
                if (config.drive !== undefined && config.drive !== before?.drive) audio.setDrive(config.drive);
                if (config.hush !== (before?.hush ?? false)) audio.setHush(config.hush);
            })
        );
        audioDirector.start(now);
        this.ownSubscriber(audioDirector.stop);
        /** In the air off the roof: the music out. A guard against a second leap, not a state with moves, so no machine. */
        let hushed = false;
        const off = [
            // the music follows the mood of the visit; the dive has its own rush as well
            events.on('atmosphere.changed', ({ to, where, track }) => {
                audioDirector.send({ type: 'mood', mood: to, where, track });
                if (to === 'diving') audio.play('dive');
            }),
            // the break-in's rig typing and printing, and the scanner, in step with their screens
            events.on('intrusion.struck', ({ sound: struck }) => audio.play(struck)),
            events.on('identity.sounded', ({ sound: made, alias }) => {
                if (alias) audio.setAlias(alias);
                // the music holds back while you are scanned, and drops as you are let in
                if (made === 'scan') audio.setScanning(true);
                if (made === 'granted') audio.setScanning(false);
                audio.play(made);
            }),
            // transmissions: a chirp as one opens, a falling one as it docks, a blip in the speaker's voice
            events.on('comms.sounded', ({ kind, pitch }) => audio.play(kind === 'in' ? 'msgIn' : kind === 'out' ? 'msgOut' : 'blip', 0, pitch)),
            watcher.subscribe((snapshot) => {
                audio.setMood(soundMood(snapshot));
                signal = snapshot.integrity;
            }),
            // your heart under it all as the signal goes, faster the less is left: the red edge, heard
            heartbeat(
                () => signal,
                (beat) => audio.play(beat)
            ),
            events.on('watcher.acted', ({ what }) => {
                const effect = WATCHER_SOUNDS[what];
                if (effect) audio.play(effect);
            }),
            events.on('world.travelling', ({ portal }) => {
                // a trip through a door has a score of its own; any other jump has the old whoosh
                if (!portal) return audio.play('travel');
                warping = { trip: audio.warp(portal, TRIP), at: performance.now() };
            }),
            events.on('world.arrived', () => {
                if (!warping) return audio.play('arrive');
                // cut short (a tap or Escape): the rest of the trip is faded, and the arrival is heard
                const early = performance.now() - warping.at < (TRIP.total - 0.4) * 1000;
                if (early) {
                    warping.trip?.stop();
                    audio.play('arrive');
                }
                warping = undefined;
            }),
            events.on('city.step', () => audio.play('step')),
            // a strike, and a while after it its thunder; a train going by over the street
            events.on('world.lightning', () => audio.play('thunder', thunderAfter())),
            events.on('city.trainPassed', ({ from }) => void audio.passing(from)),
            events.on('city.lurked', () => audio.play('lurk')),
            events.on('city.roared', () => audio.play('roar')),
            events.on('city.blast', () => audio.play('blast')),
            // the first walk: he looks round (horror), something draws you off, he is nearer (a beat, more of them the nearer), a glitch seen
            events.on('walk.held', ({ held }) => audio.setStalked(held)),
            events.on('alert.sounded', ({ kind }) => audio.play(kind === 'danger' ? 'alarm' : 'warn')),
            events.on('walk.felt', ({ kind, n = 0, of = 1 }) => {
                if (kind === 'glare') audio.play('dread');
                if (kind === 'away' || kind === 'knock') audio.play('clatter');
                if (kind === 'tear') audio.play('glitch');
                if (kind === 'step') {
                    // a beat each time, and a second and a third close behind as he gets near
                    const beats = [0, ...(n >= Math.floor(of / 2) ? [0.16] : []), ...(n >= of - 2 ? [0.3] : [])];
                    for (const after of beats) audio.play('thump', after);
                    if (n >= of - 1) audio.play('dread', 0.1);
                }
            }),
            // the last fight: the signal breaks up as it begins
            events.on('stage.changed', ({ to }) => {
                if (to === 'blackout') audio.play('glitch');
            }),
            events.on('city.rose', ({ distance, rise, pan }) => void audio.rose(distance, rise, pan)),
            // off the roof onto the falling train: the music drops out in the air, and hits as you land
            events.on('city.moved', ({ move, seconds, way }) => {
                if (way !== WRECK_WAY || move !== 'leap' || hushed) return;
                hushed = true;
                audioDirector.send({ type: 'hush', hush: true });
                const back = setTimeout(
                    () => {
                        audioDirector.send({ type: 'hush', hush: false });
                        hushed = false;
                    },
                    (seconds ?? 0.75) * 1000
                );
                this.ownSubscriber(() => clearTimeout(back));
            }),
            events.on('opening.paced', ({ rate }) => audio.setSlowed(rate < 1)),
            events.on('city.stood', ({ ward }) => audioDirector.send({ type: 'ward', ward })),
            events.on('opening.stood', ({ place, station }) => audioDirector.send({ type: 'stood', place, station })),
            // the arcade's tells, heard: a dropped beat, a tick, a hum, a shutter, a printer
            events.on('arcade.glimpsed', ({ tell }) => {
                if (tell === 'demo') audio.dropBeat();
                const heard = TELL_SOUNDS[tell];
                if (heard) audio.play(heard);
            }),
            events.on('arcade.noticed', () => audio.play('noticed')),
            // a kart made a lap: the cannons, and the fanfare (only heard in the arcade)
            events.on('arcade.lapped', () => {
                if (audioDirector.state === 'arcade') audio.play('confetti');
            }),
            // the city wakes behind you, the shutter gives way, and something green opens as you go off
            // (the skip as something stirs is the music's own: the breath before the turn)
            events.on('story.beat', ({ beat }) => {
                // the train: heard all the way in, and pulling out once you are off it; skipped off
                // either, it fades
                if (beat === 'ride') train = audio.ride({ brake: RIDE_BRAKES, stop: RIDE_SECONDS });
                else if (beat !== 'platform') {
                    train?.stop(0.6);
                    train = at === 'platform' && beat === 'roam' ? audio.depart() : undefined;
                }
                at = beat;
                // the chase builds leg by leg
                audioDirector.send({ type: 'beat', beat });
                const heard = beat ? BEAT_SOUNDS[beat] : undefined;
                if (heard) audio.play(heard);
            }),
            // what is done in the arcade: coins, the claw, the booth's flash, tickets
            events.on('opening.acted', ({ deed }) => {
                for (const cue of deed ? deedSounds(deed) : []) audio.play(cue.effect, cue.after);
                // one of the pack coming for you
                const coming = deed && FIGHT_SOUNDS[deed.verb];
                if (coming) audio.play(coming);
                // the blows: a kill's bolt (a sweep of them ripples, ending in one big blast), a punch, a hit
                const blow = deed && BLOW_SOUNDS[deed.verb];
                if (blow && !(deed.verb === 'strike' && deed.thing === 'globe')) {
                    const now = performance.now();
                    rippled = deed.verb === 'zap' && now - zappedAt < RIPPLE.within ? rippled + 1 : 0;
                    if (deed.verb === 'zap') zappedAt = now;
                    if (rippled > RIPPLE.voices) return;
                    const late = Math.min(RIPPLE.most, rippled * RIPPLE.gap);
                    for (const cue of blow) audio.play(cue.effect, cue.after + late);
                    if (rippled === 2) audio.play('blast', late + 0.15);
                }
                // in the fall: an attack twisted clear of (a hit is heard as the Watcher's scare)
                if (deed?.verb === 'dodge') audio.play('evaded');
                // a bowl or a cup on the street: set down, and the chime of a command learned
                if (deed?.verb === 'eat' || deed?.verb === 'drink') {
                    audio.play('pickup');
                    audio.play('cleared', 0.6);
                }
            }),
            // the deck's charge: it whines up as the shot gathers, and chimes when it is full
            events.on('opening.shot', ({ phase, punch }) => {
                if (punch) return;
                if (phase === 'charging') audio.play('charge');
                if (phase === 'holding') audio.play('charged');
            }),
            events.on('drones.near', ({ level }) => audio.setWhisper(level / 10)),
            events.on('ambush.said', () => audio.play('comm')),
            events.on('ambush.struck', ({ by }) => {
                if (by === 'drone') audio.play('swoop');
            }),
            events.on('shell.aimed', ({ to }) => {
                if (to && to !== reaching) audio.play('reach');
                reaching = to;
            })
        ];
        audio.setMood(soundMood(get(watcher)));

        for (const unsubscribe of off) if (unsubscribe) this.ownSubscriber(unsubscribe);
    }
}

/** Plays the world (see `SoundDirector`). Returns the unsubscribe. */
export const directSound = (
    audio: AudioEngine,
    watcher: Watcher,
    events: EventBus<Events>,
    /** The mood of the visit when this starts listening (it hears every change after). */
    now: Atmosphere = 'hacking',
    /** What the visit sounds like, as a machine (`app/audio/audio-director.ts`). */
    audioDirector: AudioDirector,
    /** The page's window: where the first gesture and the typing are heard. */
    windowService: WindowService
) => new SoundDirector({ audio, watcher, events, now, audioDirector, windowService }).dispose;
