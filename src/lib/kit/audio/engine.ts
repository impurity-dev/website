import { writable } from 'svelte/store';
import { soundMood, type SoundMood } from './mood';
import { chordSeconds, nextChord, strays } from './score';
import { createSynth, type Effect, type Synth } from './synth';
import type { Direction, Moments } from './warp';
import { STEP, STRAYS, stepEvents, type Scene } from './groove';
import { tuneNote, type Room } from './room';
import { stepAfter } from './jukebox';

export type SoundSettings = { muted: boolean; volume: number };

export const SOUND_KEY = 'sound';
export const DEFAULT_VOLUME = 0.7;
const DEFAULTS: SoundSettings = { muted: false, volume: DEFAULT_VOLUME };

const load = (): SoundSettings => {
	try {
		const saved = JSON.parse(globalThis.localStorage?.getItem(SOUND_KEY) ?? 'null');
		if (typeof saved?.muted === 'boolean' && saved.volume >= 0 && saved.volume <= 1) return saved;
	} catch {
		// unreadable settings fall back to the defaults
	}
	return { ...DEFAULTS };
};

/** Milliseconds between looks at what should sound next, and how far ahead it is booked. */
const TICK = 200;
const AHEAD = 0.4;
/** Seconds the groove keeps playing under its fade once the eye has you. */
const FADE_OUT = 4;

/**
 * Runs the soundtrack. Browsers only allow sound after the visitor does something, so
 * `start` must be called from a click or a key press; until then every call is a no-op.
 */
export class SoundEngine {
	private context: AudioContext | undefined;
	private synth: Synth | undefined;
	private timer: ReturnType<typeof setInterval> | undefined;
	private mood: SoundMood = soundMood(undefined);
	private current: SoundSettings = load();
	private chord = 0;
	private nextChordAt = 0;
	private nextSecondAt = 0;
	private nextBeatAt = 0;
	private scene: Scene = 'eerie';
	/** The groove's next sixteenth, its number, and how long it plays on after it ends (fading). */
	private nextStepAt = 0;
	private step = 0;
	private grooveUntil = 0;
	readonly settings = writable<SoundSettings>(this.current);

	constructor(
		private readonly createContext: () => AudioContext = () => new AudioContext(),
		private readonly random: () => number = Math.random
	) {}

	get started() {
		return !!this.synth;
	}

	start = () => {
		if (this.context) {
			if (this.context.state === 'suspended') void this.context.resume();
			return;
		}
		if (typeof AudioContext === 'undefined') return;
		this.context = this.createContext();
		this.synth = createSynth(this.context, this.context.destination, this.random);
		this.synth.setMood(this.mood);
		this.synth.setScene(this.scene, undefined, true);
		this.synth.setRoom(this.room);
		this.apply();
		const now = this.context.currentTime;
		this.nextChordAt = now + chordSeconds(0);
		this.nextSecondAt = now + 1;
		this.nextBeatAt = now;
		this.nextStepAt = now + 0.1;
		this.grooveUntil = this.scene === 'eerie' ? 0 : Infinity;
		this.timer = setInterval(this.tick, TICK);
		document.addEventListener('visibilitychange', this.onVisibility);
	};

	stop = () => {
		if (!this.context) return;
		clearInterval(this.timer);
		document.removeEventListener('visibilitychange', this.onVisibility);
		this.synth?.dispose();
		void this.context.close();
		this.context = this.synth = undefined;
	};

	/** Play an effect now, or `after` seconds from now. */
	play = (effect: Effect, after = 0) => {
		if (!this.current.muted && this.synth && this.context)
			this.synth.play(effect, this.context.currentTime + after);
	};

	/** The groove's step until which it holds its breath (a beat dropped). */
	private droppedUntil = 0;
	/** Drop the next beat of the music: a moment of nothing, then on as if it never happened. */
	dropBeat = () => {
		this.droppedUntil = this.step + 4;
	};

	/** The room around the visitor (none: not in one). */
	private room: Room | undefined;
	setRoom = (room: Room | undefined) => {
		this.room = room;
		this.synth?.setRoom(room);
	};

	/** A trip through a door: played from now, and `stop` fades it if the trip is cut short. */
	warp = (direction: Direction, moments: Moments) =>
		this.current.muted ? undefined : this.synth?.warp(direction, moments);

	setMood = (mood: SoundMood) => {
		const { tension, heart, closeness } = this.mood;
		if (mood.tension === tension && mood.heart === heart && mood.closeness === closeness) return;
		this.mood = mood;
		this.synth?.setMood(mood);
	};

	/** The jukebox's track, while the scene is the arcade's. */
	private track = 1;

	/**
	 * What the music is doing: the groove, the groove faltering, or the eerie score; in the
	 * arcade, which of the jukebox's tracks (a new track starts on its downbeat).
	 */
	setScene = (scene: Scene, track = 1) => {
		if (scene === 'arcade' && track !== this.track) {
			this.track = track;
			this.step = 0;
			this.nextStepAt = (this.context?.currentTime ?? 0) + 0.15;
		}
		if (scene === this.scene) return;
		const was = this.scene;
		this.scene = scene;
		this.synth?.setScene(scene);
		const now = this.context?.currentTime ?? 0;
		if (scene === 'eerie') this.grooveUntil = now + FADE_OUT;
		else {
			// starting afresh lands on a downbeat; carrying on keeps the bar
			if (was === 'eerie' && now > this.grooveUntil) {
				this.step = 0;
				this.nextStepAt = now + 0.1;
			}
			this.grooveUntil = Infinity;
		}
	};

	get currentScene() {
		return this.scene;
	}

	configure = (changes: Partial<SoundSettings>) => {
		this.current = { ...this.current, ...changes };
		this.current.volume = Math.min(1, Math.max(0, this.current.volume));
		this.settings.set(this.current);
		globalThis.localStorage?.setItem(SOUND_KEY, JSON.stringify(this.current));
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
			// nothing of the score's strays while the groove has the floor
			if (STRAYS[this.scene])
				for (const event of strays(mood.tension, this.random))
					synth.stray(event, this.nextSecondAt + this.random());
			this.nextSecondAt += 1;
		}
		this.nextStepAt = Math.max(this.nextStepAt, context.currentTime);
		// the groove: after it ends it keeps time under its fade, still faltering
		const playing = this.scene === 'eerie' ? 'falter' : this.scene;
		while (this.nextStepAt < Math.min(horizon, this.grooveUntil)) {
			if (this.step >= this.droppedUntil)
				for (const event of stepEvents(this.step, playing, this.track))
					synth.grooveStep(event, this.nextStepAt);
			for (const source of this.room ?? []) {
				const note = tuneNote(source, this.step);
				if (note !== undefined) synth.roomNote(source.id, note, this.nextStepAt);
			}
			this.step++;
			this.nextStepAt += playing === 'arcade' ? stepAfter(this.track, this.step - 1) : STEP;
		}
		while (mood.heart && this.nextBeatAt < horizon) {
			synth.heartbeat(this.nextBeatAt, 0.2 + mood.closeness * 0.45);
			this.nextBeatAt += 60 / mood.heart;
		}
	};
}

export const sound = new SoundEngine();
