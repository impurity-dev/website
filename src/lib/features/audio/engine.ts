import { writable } from 'svelte/store';
import { soundMood, type SoundMood } from './mood';
import { chordSeconds, nextChord, strays } from './score';
import { createSynth, type Effect, type Synth } from './synth';
import type { Direction, Moments } from './warp';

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
		this.apply();
		const now = this.context.currentTime;
		this.nextChordAt = now + chordSeconds(0);
		this.nextSecondAt = now + 1;
		this.nextBeatAt = now;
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

	play = (effect: Effect) => {
		if (!this.current.muted) this.synth?.play(effect);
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
			for (const event of strays(mood.tension, this.random))
				synth.stray(event, this.nextSecondAt + this.random());
			this.nextSecondAt += 1;
		}
		while (mood.heart && this.nextBeatAt < horizon) {
			synth.heartbeat(this.nextBeatAt, 0.2 + mood.closeness * 0.45);
			this.nextBeatAt += 60 / mood.heart;
		}
	};
}

export const sound = new SoundEngine();
