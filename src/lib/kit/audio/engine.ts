import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
import type { BrowserService } from '#lib/core/runtime/browser-service';
import { UNSEEDED, type Draws } from '#lib/core/data/rng';
import { writable, type Writable } from 'svelte/store';
import { AudioRepository, type SoundSettings } from './audio-repository';
import { soundMood, type SoundMood } from '#lib/kit/audio/mixer/mood';
import { chordSeconds, nextChord, strays } from '#lib/kit/audio/beds/score';
import { Synth, type Effect } from '#lib/kit/audio/synth/synth';
import type { Direction, Moments } from '#lib/kit/audio/synth/warp';
import type { RideMoments } from '#lib/kit/audio/synth/train-sound';
import { DREAD, STEPS_PER_BAR, STRAYS, stepEvents, stepSeconds, type BandState, type Arrangement } from '#lib/kit/audio/synth/groove';
import { tuneNote, type Room } from '#lib/kit/audio/mixer/audio-room';
import { stepAfter } from '#lib/kit/audio/beds/jukebox';
import { token } from '#lib/core/lifecycle/scope';

/** Milliseconds between looks at what should sound next, and how far ahead it is booked. */
const TICK = 100;
const AHEAD = 0.8;

/** Arrangements cut to and from at once; between any others the change waits for a bar line. */
const CUTS: readonly Arrangement[] = ['warp', 'arcade'];
/** Fewer sixteenths than this to the bar line, and the change waits for the one after. */
const RUN_UP = 6;
/** The sixteenths of silence before something worse lands. */
const BREATH = 4;
/** Beats a minute of the heart while stalked. */
const STALKED_HEART = 74;

/** Arrangements with a beat of their own, or none wanted: no heart out of time with them. */
const KEEPS_TIME: readonly Arrangement[] = ['groove', 'warp', 'calm', 'falter', 'chase'];

export type AudioEngineProps = {
    /** The page: it makes the audio context. */
    browser: BrowserService;
    dice?: Draws;
    /** The synth and the session of each run, which need its context: a test hands in fakes. */
    parts?: AudioParts;
    /** Where the volume and mute are kept between visits; the default keeps nothing. */
    repository: AudioRepository;
};

/**
 * Runs the soundtrack. Browsers only allow sound after the visitor does something, so
 * `start` must be called from a click or a key press; until then every call is a no-op.
 */
/** What one run of the sound holds (its clock, its listener, the synth, the context). */
type AudioSessionProps = {
    context: AudioContext;
    synth: Synth;
    tick: () => void;
    onVisibility: () => void;
};

class AudioSession extends Lifecycle {
    constructor(props: AudioSessionProps) {
        super();
        const { context, synth, tick, onVisibility } = props;
        // the synth goes quiet before its context closes
        this.own(synth);
        this.ownSubscriber(() => void context.close());
        const timer = setInterval(tick, TICK);
        this.ownSubscriber(() => clearInterval(timer));
        document.addEventListener('visibilitychange', onVisibility);
        this.ownSubscriber(() => document.removeEventListener('visibilitychange', onVisibility));
    }
}

export class AudioParts {
    synth = (props: ConstructorParameters<typeof Synth>[0]) => new Synth(props);

    session = (props: AudioSessionProps) => new AudioSession(props);
}

export class AudioEngine {
    private context: AudioContext | undefined;
    private synth: Synth | undefined;
    private mood: SoundMood = soundMood(undefined);
    private current: SoundSettings;
    private chord = 0;
    private nextChordAt = 0;
    private nextSecondAt = 0;
    private nextBeatAt = 0;
    private arrangement: Arrangement = 'groove';
    /** The song's next sixteenth, and its number. */
    private nextStepAt = 0;
    private step = 0;
    readonly settings: Writable<SoundSettings>;

    private readonly browser: BrowserService;
    private readonly dice: Draws;
    private readonly random: () => number;
    private readonly repository: AudioRepository;
    private readonly parts: AudioParts;

    constructor(props: AudioEngineProps) {
        const { browser, dice = UNSEEDED, repository, parts = new AudioParts() } = props;
        this.parts = parts;
        this.browser = browser;
        this.dice = dice;
        this.random = dice.next;
        this.repository = repository;
        this.current = repository.settings();
        this.settings = writable<SoundSettings>(this.current);
    }

    /** What one run of the sound holds (its clock, its listener, the synth, the context), let go on `stop`. */
    private session: AudioSession | undefined;

    get started() {
        return !!this.synth;
    }

    start = () => {
        if (this.context) {
            if (this.context.state === 'suspended') void this.context.resume();
            return;
        }
        const made = this.browser.audioContext();
        if (!made) return;
        const context = (this.context = made);
        const synth = (this.synth = this.parts.synth({
            context,
            destination: context.destination,
            dice: this.dice
        }));
        this.synth.setMood(this.mood);
        this.synth.setWhisper(this.whispering);
        this.synth.setArrangement(this.arrangement, undefined, true);
        this.synth.setRoom(this.room);
        this.synth.setSlowed(this.slowed);
        this.apply();
        const now = this.context.currentTime;
        this.nextChordAt = now + chordSeconds(0);
        this.nextSecondAt = now + 1;
        this.nextBeatAt = now;
        this.nextStepAt = now + 0.1;
        if (this.arrangement === 'groove') this.boot();
        this.session = this.parts.session({
            context,
            synth,
            tick: this.tick,
            onVisibility: this.onVisibility
        });
    };

    stop = () => {
        if (!this.context) return;
        this.session?.dispose();
        this.session = undefined;
        this.context = this.synth = undefined;
    };

    /** Play an effect now, or `after` seconds from now. */
    play = (effect: Effect, after = 0, pitch = 1) => {
        if (!this.current.muted && this.synth && this.context) this.synth.play(effect, this.context.currentTime + after, pitch);
    };

    /** The groove's step until which it holds its breath (a beat dropped). */
    private droppedUntil = 0;
    /** Drop the next beat of the music: a moment of nothing, then on as if it never happened. */
    dropBeat = () => {
        this.droppedUntil = this.step + 4;
    };

    /** The world slowed or not: muffled, with a fall in pitch as it begins. */
    private slowed = false;
    setSlowed = (slowed: boolean) => {
        if (slowed === this.slowed) return;
        this.slowed = slowed;
        this.synth?.setSlowed(slowed);
        if (slowed) this.play('drag');
    };

    /** The room around the visitor (none: not in one). */
    private room: Room | undefined;
    setRoom = (room: Room | undefined) => {
        this.room = room;
        this.synth?.setRoom(room);
    };

    /** A trip through a door: played from now, and `stop` fades it if the trip is cut short. */
    warp = (direction: Direction, moments: Moments) => (this.current.muted ? undefined : this.synth?.warp(direction, moments));

    /** The ride in, and its pulling out: each can be faded with `stop` if left early. */
    ride = (moments: RideMoments) => (this.current.muted ? undefined : this.synth?.ride(moments));
    depart = () => (this.current.muted ? undefined : this.synth?.depart());
    passing = (from: number) => (this.current.muted ? undefined : this.synth?.passing(from));
    rose = (distance: number, rise: number, pan: number) => (this.current.muted ? undefined : this.synth?.rose(distance, rise, pan));

    /** A drone is this near, 0..1: it whispers. */
    setWhisper = (level: number) => {
        this.whispering = level;
        this.synth?.setWhisper(level);
    };
    private whispering = 0;

    setMood = (mood: SoundMood) => {
        const { tension, heart, closeness } = this.mood;
        if (mood.tension === tension && mood.heart === heart && mood.closeness === closeness) return;
        this.mood = mood;
        this.synth?.setMood(mood);
    };

    /** What the player is doing that the music answers. */
    private state: BandState = {};

    /**
     * Stalked (the first walk's two alleys, while the man is held): the song drops out, and what is left is a heart and the odd
     * dread, which the tick plays.
     */
    setStalked = (stalked: boolean) => {
        if (stalked === this.stalked) return;
        this.stalked = stalked;
        this.nextDreadAt = 0;
        if (!stalked) this.play('crack');
    };
    private stalked = false;
    private nextDreadAt = 0;

    /** The machine coming on, once per start of the song. */
    private booted = false;
    private boot = () => {
        if (this.booted) return;
        this.booted = true;
        this.play('boot');
    };

    /** The break-in's scan: the machine comes on, and the music plays on under it, never held back or restarted. */
    setScanning = (scanning: boolean) => {
        if (scanning === !!this.state.scanning) return;
        this.state = { ...this.state, scanning };
        if (scanning) this.boot();
    };

    /** The visitor's alias, which the break-in's open hats tap in Morse. */
    setAlias = (alias: string) => {
        if (alias !== this.state.alias) this.state = { ...this.state, alias };
    };

    /** How hard the chase drives (0 to 1): the music builds with it. */
    setDrive = (drive: number) => {
        if (drive === this.state.drive) return;
        this.state = { ...this.state, drive };
    };

    /** In the air off the roof: the music drops out, and comes back on the landing with a hit. */
    setHush = (hush: boolean) => {
        if (hush === !!this.state.hush) return;
        this.state = { ...this.state, hush };
        if (!hush) this.play('crack');
    };

    /** The jukebox's track, while the arrangement is the arcade's. */
    private track = 1;

    /** A change of arrangement waiting for its bar line. */
    private pending: { arrangement: Arrangement; step: number } | undefined;

    /**
     * Which arrangement of the song plays; in the arcade, which of the jukebox's tracks (a new
     * track starts on its downbeat). A change lands on a bar line, and something worse is climbed
     * into and met with a breath of silence; the dive and the arcade's door cut at once.
     */
    setArrangement = (arrangement: Arrangement, track = 1) => {
        if (arrangement === 'arcade' && track !== this.track) {
            this.track = track;
            this.step = 0;
            // a beat dropped was counted in the old track's steps
            this.droppedUntil = 0;
            this.nextStepAt = (this.context?.currentTime ?? 0) + 0.15;
        }
        if (arrangement === (this.pending?.arrangement ?? this.arrangement)) return;
        this.state = { ...this.state, scanning: false };
        const synth = this.synth;
        if (!synth || CUTS.includes(arrangement) || CUTS.includes(this.arrangement)) {
            this.pending = undefined;
            this.enter(arrangement);
            return;
        }
        let left = (STEPS_PER_BAR - (this.step % STEPS_PER_BAR)) % STEPS_PER_BAR;
        if (left < RUN_UP) left += STEPS_PER_BAR;
        this.pending = { arrangement, step: this.pending?.step ?? this.step + left };
        if (DREAD[arrangement] > DREAD[this.arrangement]) {
            const steps = this.pending.step - this.step;
            synth.grooveStep({ kind: 'riser', steps }, this.nextStepAt, stepSeconds(this.arrangement));
        }
    };

    private enter = (arrangement: Arrangement, at?: number) => {
        // the dive carries the break-in on as it fades; every other arrangement starts at its start
        if (arrangement !== 'warp') {
            this.step = 0;
            this.droppedUntil = 0;
        }
        this.arrangement = arrangement;
        this.synth?.setArrangement(arrangement, at);
    };

    get currentArrangement() {
        return this.arrangement;
    }

    configure = (changes: Partial<SoundSettings>) => {
        this.current = { ...this.current, ...changes };
        this.current.volume = Math.min(1, Math.max(0, this.current.volume));
        this.settings.set(this.current);
        this.repository.saveSettings(this.current);
        this.apply();
    };

    get config() {
        return this.current;
    }

    private apply = () => this.synth?.setVolume(this.current.muted ? 0 : this.current.volume);

    /** Nothing should keep playing in a tab nobody is looking at. */
    private onVisibility = () => {
        if (document.hidden) void this.context?.suspend();
        else void this.context?.resume();
    };

    private tick = () => {
        const { context, synth, mood } = this;
        if (!context || !synth || context.state !== 'running' || this.current.muted) return;
        const horizon = context.currentTime + AHEAD;
        // after a pause, pick up from now rather than playing everything missed at once
        const late = context.currentTime - 1;
        this.nextSecondAt = Math.max(this.nextSecondAt, late);
        this.nextBeatAt = Math.max(this.nextBeatAt, context.currentTime);
        if (horizon >= this.nextChordAt) {
            this.chord = nextChord(this.chord, this.random);
            synth.setChord(this.chord);
            this.nextChordAt = context.currentTime + chordSeconds(mood.tension);
        }
        while (this.nextSecondAt < horizon) {
            // nothing of the score's strays while the song has the floor to itself
            if (STRAYS[this.arrangement] && !this.stalked) for (const event of strays(mood.tension, this.random)) synth.stray(event, this.nextSecondAt + this.random());
            this.nextSecondAt += 1;
        }
        // held up (a busy page), the missed sixteenths are skipped: the beat itself never moves
        while (this.nextStepAt < context.currentTime) {
            this.nextStepAt += stepSeconds(this.arrangement);
            this.step++;
        }
        while (this.nextStepAt < horizon) {
            if (this.pending && this.step >= this.pending.step) {
                this.enter(this.pending.arrangement, this.nextStepAt);
                this.pending = undefined;
            }
            const seconds = this.arrangement === 'arcade' ? stepAfter(this.track, this.step) : stepSeconds(this.arrangement);
            const breath = !!this.pending && DREAD[this.pending.arrangement] > DREAD[this.arrangement] && this.pending.step - this.step <= BREATH;
            if (!breath && !this.stalked && this.step >= this.droppedUntil)
                for (const event of stepEvents(this.step, this.arrangement, this.track, this.state)) synth.grooveStep(event, this.nextStepAt, seconds);
            for (const source of this.room ?? []) {
                const note = tuneNote(source, this.step);
                if (note !== undefined) synth.roomNote(source.id, note, this.nextStepAt);
            }
            this.step++;
            this.nextStepAt += seconds;
        }
        if (this.stalked) {
            // nothing but a heart, faster than at rest, and now and then something wrong
            while (this.nextBeatAt < horizon) {
                synth.heartbeat(this.nextBeatAt, 0.55);
                this.nextBeatAt += 60 / STALKED_HEART;
            }
            if (context.currentTime >= this.nextDreadAt) {
                this.play(this.random() < 0.5 ? 'dread' : 'glitch', 0.1 + this.random());
                this.nextDreadAt = context.currentTime + 2.5 + this.random() * 3;
            }
        }
        while (!this.stalked && mood.heart && !KEEPS_TIME.includes(this.arrangement) && this.nextBeatAt < horizon) {
            synth.heartbeat(this.nextBeatAt, 0.2 + mood.closeness * 0.45);
            this.nextBeatAt += 60 / mood.heart;
        }
    };
}

/** Where the composition root (`app/game/services.ts`) provides the one sound engine. */
export const SOUND = token<AudioEngine>('sound');
