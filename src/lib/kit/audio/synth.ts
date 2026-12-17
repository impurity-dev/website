import { DisposableManager } from '#lib/engine/shared/disposable';
/**
 * Every sound on the site, made from oscillators and noise at run time. No recordings or
 * samples are used, so there is nothing to license or download.
 */
import { CHORDS, pitch, type ScoreEvent } from './score';
import type { SoundMood } from './mood';
import { warpCues, type Cue, type Direction, type Moments } from './warp';
import { riseCues } from './rise';
import { departCues, passCues, rideCues, type RideMoments } from './train';
import type { Room } from './room';
import { BEDS, type BedId } from './beds';
import { EFFECT_FAMILY, familyParts, type Family } from './family';
import { ARRANGEMENT_LEVELS, stepSeconds, type GrooveEvent, type Arrangement } from './groove';
import { Band } from './band';
import { Mixer } from './mixer';

/** Seconds of the dive's rush before its light (`FLASH` in `visit/breakin/dive.ts`). */
export const DIVE_RUSH = 5.5;
/** Seconds of one pass of the identity scanner (`SWEEP_SECONDS` in `kit/identity`). */
export const SCAN_PASS = 1.6;

export type Effect =
	| 'key'
	/** A computer coming on: relay clunk, fan and hum swelling, drive chirps, a ready beep. */
	| 'boot'
	/** The dive into the grid: a rush rising to a bright bloom as the light fills the view. */
	| 'dive'
	/** The scanner counting down. */
	| 'beep'
	/** Let in: a bright chime up. */
	| 'granted'
	/** A machine printing its answer: a soft, quick chatter of data. */
	| 'print'
	| 'enter'
	| 'error'
	| 'travel'
	| 'arrive'
	| 'reach'
	| 'stirring'
	| 'intercept'
	| 'swoop'
	| 'evaded'
	| 'seen'
	| 'traced'
	| 'scan'
	| 'shutter'
	| 'comm'
	/** A transmission coming in: a keyed-up chirp rising. */
	| 'msgIn'
	/** A transmission closing: the chirp falling away. */
	| 'msgOut'
	/** One syllable of a speaker typing; its pitch is the speaker's own. */
	| 'blip'
	| 'step'
	/** The change machine paying out: tokens clinking into the tray. */
	| 'coin'
	/** The claw's motor running, and its drop. */
	| 'claw'
	/** The claw closing on something and lifting it. */
	| 'grab'
	/** A counter bell. */
	| 'bell'
	/** A ticket chattering out of a machine. */
	| 'ticket'
	/** A lesson done: a short bright jingle. */
	| 'cleared'
	/** A jukebox's needle dropping. */
	| 'needle'
	/** A kart makes a lap: a pop of the cannons, then a fanfare over a rain of paper. */
	| 'confetti'
	/** A cabinet starting a game: a quick chiptune run. */
	| 'cabinet'
	/** Something small picked up. */
	| 'pickup'
	/** A low tick under everything, once. */
	| 'tick'
	/** A machine's motor humming while nothing runs it. */
	| 'hum'
	/** Something noticed: a faint high shimmer. */
	| 'noticed'
	/** The sea coming down the street: a deep rush building as the water rises. */
	| 'flood'
	/** Our ground knitting itself under you: quick bright ticks running outward. */
	| 'knit'
	/** The crew's portal: a warm green hum, rising out of the ground with it. */
	| 'portal'
	/** Something lashing out of the sea: a crack, and the slap of water. */
	| 'crack'
	/** The train's doors: a two-note chime, and the hiss of them opening. */
	| 'chime'
	/** Time dragging as the world slows: a long fall in pitch. */
	| 'drag'
	/** Your heart, as the signal goes: lub-dub, low and dull. */
	| 'heart'
	/** Thunder: a crack far off, then a long roll dying away. */
	| 'thunder'
	/** Something in the dark: a long wet breath in, and a run of clicks from its throat. */
	| 'lurk'
	/** Something big going off: the explosion family at its largest. */
	| 'blast'
	/** A signal breaking up: the glitch family. */
	| 'glitch'
	/** `sudo kill`: the glove fires, a bright bolt that cracks. */
	| 'zap'
	/** A husk coming apart: a small explosion. */
	| 'husk'
	/** The right hand's `strike`: a hard thud. */
	| 'punch'
	/** Being hit: an impact, and the signal dropping. */
	| 'hit';

/** Seconds a changed level takes to settle. */
const GLIDE = 0.6;

/** The band's level in a arrangement at full: set by measuring (`scripts/render-audio.mjs`). */
const BAND = 0.34;

/** The cut of the filter everything goes through, open and muffled. */
const OPEN = 20000;
const MUFFLED = 650;

export type SynthProps = {
	context: BaseAudioContext;
	destination: AudioNode;
	random?: () => number;
};

/** The game's whole sound, synthesised: the bed, the score, the groove and every effect, as one Web Audio graph. */
export class Synth {
	private readonly sampleRate: number;
	private readonly limiter: DynamicsCompressorNode;
	private readonly master: GainNode;
	private readonly muffle: BiquadFilterNode;
	private readonly music: GainNode;
	private readonly ambience: GainNode;
	private readonly effects: GainNode;
	private readonly details: GainNode;
	private readonly reverb: ConvolverNode;
	private readonly tail: AudioBuffer;
	private readonly scoreWet: GainNode;
	private readonly noiseBuffer: AudioBuffer;
	private readonly white: Float32Array;
	private readonly running: AudioScheduledSourceNode[];
	private readonly disposable: DisposableManager;
	private readonly rain: GainNode;
	private readonly windLevel: GainNode;
	private readonly windBand: BiquadFilterNode;
	private readonly hum: GainNode;
	private readonly padTone: BiquadFilterNode;
	private readonly voices: OscillatorNode[][];
	private readonly sub: OscillatorNode;
	private readonly strings: GainNode;
	private readonly stringTone: BiquadFilterNode;
	private readonly motors: GainNode;
	/** A drone's whisper at close range: breathy noise, loud only when one is right beside you. */
	private readonly whisper: GainNode;
	private readonly motorTone: BiquadFilterNode;
	private readonly rotors: OscillatorNode[];
	private readonly mixer: Mixer;
	private readonly band: Band;
	private readonly roomBus: GainNode;
	private readonly rainPan: StereoPannerNode;
	private readonly roomRain: GainNode;
	private readonly patter: GainNode;
	private readonly roomVoices: Map<string, { level: GainNode; pan: StereoPannerNode }>;
	/** The room sources whose bed is already built and running. */
	private readonly bedsBuilt: Set<string>;

	private readonly context: BaseAudioContext;
	private readonly random: () => number;

	constructor(props: SynthProps) {
		const { context, destination, random = Math.random } = props;
		this.context = context;
		this.random = random;
		this.sampleRate = this.context.sampleRate;

		// everything passes through a limiter, so stacked sounds never clip
		this.limiter = this.context.createDynamicsCompressor();
		this.limiter.threshold.value = -6;
		this.limiter.knee.value = 8;
		this.limiter.ratio.value = 12;
		this.limiter.attack.value = 0.004;
		this.limiter.release.value = 0.25;
		this.limiter.connect(destination);
		// all of it goes through here, to be muffled while the world is slowed
		this.muffle = this.filter('lowpass', OPEN, 0.7, this.limiter);
		this.master = this.gain(0.9, this.muffle);
		this.music = this.gain(0.2, this.master);
		this.ambience = this.gain(0.24, this.master);
		this.effects = this.gain(0.85, this.master);

		// the sounds that should be picked out against the bed
		this.details = this.gain(0.75, this.master);

		/** A huge hall's worth of echo: decaying noise as an impulse response. */
		this.reverb = this.context.createConvolver();
		this.tail = this.context.createBuffer(
			2,
			Math.floor(this.sampleRate * 4.5),
			this.sampleRate
		);
		for (let channel = 0; channel < 2; channel++) {
			const data = this.tail.getChannelData(channel);
			for (let i = 0; i < data.length; i++)
				data[i] = (this.random() * 2 - 1) * (1 - i / data.length) ** 3;
		}
		this.reverb.buffer = this.tail;
		this.reverb.connect(this.gain(0.32, this.master));
		/** The score's own way into the echo, so that silencing the score silences its echo too. */
		this.scoreWet = this.gain(1, this.reverb);

		this.noiseBuffer = this.context.createBuffer(1, this.sampleRate * 3, this.sampleRate);
		this.white = this.noiseBuffer.getChannelData(0);
		for (let i = 0; i < this.white.length; i++) this.white[i] = this.random() * 2 - 1;

		this.running = [];
		/** What is let go when the synth is: whatever is still sounding, and the way out. */
		this.disposable = new DisposableManager();
		this.disposable.addSubscriber(() => this.running.forEach((source) => source.stop()));
		this.disposable.addSubscriber(() => this.limiter.disconnect());

		// ── the bed: rain, wind, mains hum ──
		this.rain = this.gain(0.16, this.ambience);
		this.loopNoise(
			this.filter('highpass', 1400, 0.4, this.filter('lowpass', 6500, 0.3, this.rain))
		);
		this.windLevel = this.gain(0.1, this.ambience);
		this.windBand = this.filter('bandpass', 320, 2.5, this.windLevel);
		this.loopNoise(this.windBand);
		this.wobble(0.063, 190, this.windBand.frequency);
		this.wobble(0.11, 0.05, this.windLevel.gain);
		this.hum = this.gain(0.05, this.ambience);
		this.oscillator('sine', 55, this.hum);
		this.oscillator('triangle', 110.4, this.gain(0.25, this.hum));

		// ── the drone under the score: four detuned voices that glide between chords ──
		this.padTone = this.filter('lowpass', 420, 3, this.gain(0.2, this.music));
		this.padTone.connect(this.scoreWet);
		this.wobble(0.047, 180, this.padTone.frequency);
		this.voices = CHORDS[0].map((note) => {
			const level = this.gain(0.22, this.padTone);
			return [-7, 6].map((cents) => this.oscillator('sawtooth', pitch(note), level, cents));
		});
		this.sub = this.oscillator('sine', pitch(33), this.gain(0.22, this.music));
		this.wobble(0.09, 0.7, this.sub.frequency);

		// ── tension: a thin high cluster, and motors ──
		this.strings = this.gain(0, this.music);
		this.strings.connect(this.scoreWet);
		this.stringTone = this.filter('bandpass', 1900, 1.4, this.strings);
		[86, 87, 92].forEach((note, i) => {
			const voice = this.oscillator(
				'sawtooth',
				pitch(note),
				this.gain(0.05, this.stringTone),
				i * 5
			);
			this.wobble(5.1 + i * 0.7, 9, voice.detune);
		});
		this.motors = this.gain(0, this.ambience);
		this.motorTone = this.filter('lowpass', 700, 6, this.motors);
		this.rotors = [93, 94.7].map((hz) =>
			this.oscillator('sawtooth', hz, this.gain(0.18, this.motorTone))
		);
		this.wobble(23, 0.07, this.motors.gain);
		this.wobble(0.31, 240, this.motorTone.frequency);
		this.whisper = this.gain(0, this.ambience);
		const breath = this.gain(0.5, this.whisper);
		this.loopNoise(
			this.filter('bandpass', 3100, 5, this.filter('highpass', 1800, 0.7, breath))
		);
		this.wobble(0.45, 0.35, breath.gain);
		this.wobble(3.7, 380, this.filter('peaking', 2400, 2, breath).frequency);

		// ── the band: the song's instruments, at their own desk ──
		this.mixer = new Mixer({
			context: this.context,
			out: this.master,
			hall: this.reverb,
			random: this.random
		});
		this.band = new Band({
			context: this.context,
			mixer: this.mixer,
			noise: this.noiseBuffer,
			random: this.random
		});
		this.disposable.add(this.mixer);

		// ── a room's own sounds around you: cabinets and rain on the glass (`room.ts`) ──
		this.roomBus = this.gain(1, this.master);
		this.rainPan = this.panner(0, this.roomBus);
		this.roomRain = this.gain(0, this.rainPan);
		// rain on glass: a band of noise with a patter that wanders
		this.patter = this.gain(0.12, this.roomRain);
		this.loopNoise(this.filter('bandpass', 2600, 0.8, this.patter));
		this.wobble(7.3, 0.04, this.patter.gain);
		this.roomVoices = new Map<string, { level: GainNode; pan: StereoPannerNode }>();
		this.bedsBuilt = new Set<string>();
	}

	ride = (moments: RideMoments) => this.cued(rideCues(moments), 0.9);

	depart = () => this.cued(departCues(), 0.9);

	passing = (from: number) => this.cued(passCues(from), 0.7);

	/** Ground coming up out of the water, `distance` units off, panned `pan`. */
	rose = (distance: number, rise: number, pan: number) =>
		this.cued(riseCues(distance, rise, pan), 0.8);

	/** A note of a room source's tune: a thin chiptune blip from where it stands. */
	roomNote = (id: string, note: number, at: number) =>
		this.tone({
			at,
			type: 'square',
			from: pitch(note),
			length: 0.09,
			level: 0.08,
			into: this.roomVoice(id).level
		});

	/** 0 silences everything. */
	setVolume = (volume: number) =>
		this.master.gain.setTargetAtTime(volume * 0.9, this.context.currentTime, 0.08);

	dispose = () => this.disposable.dispose();

	private gain = (value: number, to: AudioNode) => {
		const node = this.context.createGain();
		node.gain.value = value;
		node.connect(to);
		return node;
	};

	private filter = (type: BiquadFilterType, frequency: number, q: number, to: AudioNode) => {
		const node = this.context.createBiquadFilter();
		node.type = type;
		node.frequency.value = frequency;
		node.Q.value = q;
		node.connect(to);
		return node;
	};

	private panner = (pan: number, to: AudioNode) => {
		const node = this.context.createStereoPanner();
		node.pan.value = pan;
		node.connect(to);
		return node;
	};

	private loopNoise = (to: AudioNode) => {
		const source = this.context.createBufferSource();
		source.buffer = this.noiseBuffer;
		source.loop = true;
		source.connect(to);
		source.start(0, this.random() * 2);
		this.running.push(source);
	};

	private oscillator = (type: OscillatorType, frequency: number, to: AudioNode, detune = 0) => {
		const node = this.context.createOscillator();
		node.type = type;
		node.frequency.value = frequency;
		node.detune.value = detune;
		node.connect(to);
		node.start();
		this.running.push(node);
		return node;
	};

	/** A slow wobble added onto a parameter. */
	private wobble = (rate: number, depth: number, onto: AudioParam) => {
		const amount = this.context.createGain();
		amount.gain.value = depth;
		amount.connect(onto);
		this.oscillator('sine', rate, amount);
	};

	private roomVoice = (id: string) => {
		let voice = this.roomVoices.get(id);
		if (!voice) {
			const pan = this.panner(0, this.filter('lowpass', 3200, 0.7, this.roomBus));
			const level = this.gain(0, pan);
			voice = { level, pan };
			this.roomVoices.set(id, voice);
		}
		return voice;
	};

	/** A bed's layers, running for good into a source's own level (built once, the first time it is heard). */
	private buildBed = (id: string, bed: BedId, into: AudioNode) => {
		if (this.bedsBuilt.has(id)) return;
		this.bedsBuilt.add(id);
		const spec = BEDS[bed];
		const gate = this.gain(1, into);
		if (spec.pulse) {
			gate.gain.value = 1 - spec.pulse.depth / 2;
			this.wobble(spec.pulse.rate, spec.pulse.depth / 2, gate.gain);
		}
		if (spec.noise) {
			const { band, hz, q, level } = spec.noise;
			this.loopNoise(this.filter(band, hz, q, this.gain(level, gate)));
		}
		for (const { type, hz, level, detune } of spec.tones ?? [])
			this.oscillator(type, hz, this.gain(level, gate), detune);
	};

	/** One use of a family of big sounds (`family.ts`). */
	private family = (family: Family, size: number, at: number) => {
		for (const part of familyParts(family, size, this.random())) {
			if (part.kind === 'tone')
				this.tone({ ...part, at: at + part.after, into: this.effects });
			else this.burst({ ...part, band: part.band, at: at + part.after });
		}
	};

	/** Everything muffled, as if under water, while the world is slowed. */
	setSlowed = (slowed: boolean, at = this.context.currentTime) =>
		this.muffle.frequency.setTargetAtTime(slowed ? MUFFLED : OPEN, at, slowed ? 0.12 : 0.05);

	/** Where the room's sources are now (none: out of the room, all of it quiet). */
	setRoom = (room: Room | undefined, at = this.context.currentTime) => {
		const heard = new Set<string>();
		for (const source of room ?? []) {
			if (source.sound === 'rain') {
				this.roomRain.gain.setTargetAtTime(source.gain, at, GLIDE);
				this.rainPan.pan.setTargetAtTime(source.pan, at, GLIDE);
				heard.add('rain');
				continue;
			}
			const voice = this.roomVoice(source.id);
			if (typeof source.sound === 'object' && 'bed' in source.sound)
				this.buildBed(source.id, source.sound.bed, voice.level);
			voice.level.gain.setTargetAtTime(source.gain, at, GLIDE);
			voice.pan.pan.setTargetAtTime(source.pan, at, GLIDE);
			heard.add(source.id);
		}
		if (!heard.has('rain')) this.roomRain.gain.setTargetAtTime(0, at, GLIDE);
		for (const [id, voice] of this.roomVoices)
			if (!heard.has(id)) voice.level.gain.setTargetAtTime(0, at, GLIDE);
	};

	// ── one-off sounds ──
	/** A tone with a quick rise and an exponential fall, optionally sliding in pitch. */
	private tone = (o: {
		at: number;
		type?: OscillatorType;
		from: number;
		to?: number;
		length: number;
		level: number;
		attack?: number;
		release?: number;
		into?: AudioNode;
		wet?: number;
	}) => {
		const {
			at,
			type = 'sine',
			from,
			to,
			length,
			level,
			attack = 0.005,
			into = this.effects
		} = o;
		const envelope = this.context.createGain();
		envelope.gain.setValueAtTime(0.0001, at);
		envelope.gain.exponentialRampToValueAtTime(level, at + attack);
		if (o.release) envelope.gain.setValueAtTime(level, at + length - o.release);
		envelope.gain.exponentialRampToValueAtTime(0.0001, at + length);
		envelope.connect(into);
		if (o.wet) envelope.connect(this.gain(o.wet, this.reverb));
		const source = this.context.createOscillator();
		source.type = type;
		source.frequency.setValueAtTime(from, at);
		if (to) source.frequency.exponentialRampToValueAtTime(to, at + length);
		source.connect(envelope);
		source.start(at);
		source.stop(at + length + 0.05);
	};

	/** A shaped burst of noise through a filter that may sweep. */
	private burst = (o: {
		at: number;
		band: BiquadFilterType;
		from: number;
		to?: number;
		q?: number;
		length: number;
		level: number;
		attack?: number;
		release?: number;
		into?: AudioNode;
		wet?: number;
	}) => {
		const { at, band, from, to, q = 1, length, level, attack = 0.005, into = this.effects } = o;
		const envelope = this.context.createGain();
		envelope.gain.setValueAtTime(0.0001, at);
		envelope.gain.exponentialRampToValueAtTime(level, at + attack);
		if (o.release) envelope.gain.setValueAtTime(level, at + length - o.release);
		envelope.gain.exponentialRampToValueAtTime(0.0001, at + length);
		envelope.connect(into);
		if (o.wet) envelope.connect(this.gain(o.wet, this.reverb));
		const shape = this.filter(band, from, q, envelope);
		shape.frequency.setValueAtTime(from, at);
		if (to) shape.frequency.exponentialRampToValueAtTime(to, at + length);
		const source = this.context.createBufferSource();
		source.buffer = this.noiseBuffer;
		source.loop = true;
		source.connect(shape);
		source.start(at, this.random() * 2);
		source.stop(at + length + 0.05);
	};

	/**
	 * One trip of the identity scanner's line across the glass, the same on every trip: a low zap
	 * as the beam fires, then a buzzing, chorused hum that glides up as the line eases across,
	 * through a resonant filter that opens with it, flickering like a hologram.
	 */
	private laser = (at: number) => {
		const length = SCAN_PASS;
		// the line eases in and out, so the glide follows the same curve
		const points = 48;
		const path = (low: number, high: number) => {
			const curve = new Float32Array(points);
			for (let i = 0; i < points; i++) {
				const eased = (1 - Math.cos((Math.PI * i) / (points - 1))) / 2;
				curve[i] = low * Math.pow(high / low, eased);
			}
			return curve;
		};

		const envelope = this.context.createGain();
		envelope.gain.setValueAtTime(0.0001, at);
		envelope.gain.exponentialRampToValueAtTime(1, at + 0.03);
		envelope.gain.exponentialRampToValueAtTime(0.6, at + 0.25);
		envelope.gain.setValueAtTime(0.6, at + length - 0.2);
		envelope.gain.exponentialRampToValueAtTime(0.0001, at + length);
		envelope.connect(this.effects);
		envelope.connect(this.gain(0.5, this.reverb));

		// the hologram's flicker: a fast tremolo on everything
		const flicker = this.context.createGain();
		flicker.gain.value = 0.8;
		flicker.connect(envelope);
		const tremolo = this.context.createOscillator();
		tremolo.frequency.value = 17;
		const sway = this.context.createGain();
		sway.gain.value = 0.2;
		tremolo.connect(sway);
		sway.connect(flicker.gain);

		// the buzz of the beam through a resonant filter that opens as it crosses
		const tone = this.filter('lowpass', 600, 9, flicker);
		tone.frequency.setValueCurveAtTime(path(380, 1400), at, length);

		const sources: AudioScheduledSourceNode[] = [tremolo];
		// a detuned pair of saws beating against each other, and a sine under them
		const voices: [OscillatorType, number, number][] = [
			['sawtooth', 1, 0.06],
			['sawtooth', 1.012, 0.06],
			['sine', 0.5, 0.16]
		];
		for (const [type, ratio, level] of voices) {
			const voice = this.context.createOscillator();
			voice.type = type;
			voice.frequency.setValueCurveAtTime(path(110 * ratio, 165 * ratio), at, length);
			voice.connect(this.gain(level, tone));
			sources.push(voice);
		}

		for (const source of sources) {
			source.start(at);
			source.stop(at + length + 0.05);
		}

		// the beam firing: a quick low zap dropping into the hum
		this.tone({
			at,
			type: 'square',
			from: 720,
			to: 110,
			length: 0.14,
			attack: 0.002,
			level: 0.07
		});
		this.burst({ at, band: 'bandpass', from: 2400, to: 300, q: 4, length: 0.12, level: 0.12 });
	};

	stray = (event: ScoreEvent, at: number) => {
		if (event.kind === 'bell') {
			const side = this.panner(event.pan, this.details);
			const f = pitch(event.note);
			// inharmonic partials make it metal rather than music box
			[1, 2.76, 5.4].forEach((ratio, i) =>
				this.tone({
					at,
					from: f * ratio,
					length: 3.2 - i,
					level: 0.17 / (i * 2 + 1),
					into: side,
					wet: 0.9
				})
			);
		} else if (event.kind === 'swell') {
			for (const cents of [1, 1.012]) {
				this.tone({
					at,
					type: 'sawtooth',
					from: pitch(event.note) * cents,
					to: pitch(event.note) * cents * 0.97,
					length: 5.5,
					attack: 3.4,
					level: 0.08,
					into: this.details,
					wet: 0.8
				});
			}
		} else if (event.kind === 'clank') {
			const side = this.panner(event.pan, this.details);
			const f = 140 + this.random() * 260;
			[1, 1.47, 2.09, 2.91].forEach((ratio) =>
				this.tone({
					at,
					type: 'square',
					from: f * ratio,
					length: 0.35,
					level: 0.05,
					into: side,
					wet: 1.4
				})
			);
		} else if (event.kind === 'whisper') {
			// breath through two moving vowel bands: almost words
			const side = this.panner(event.pan, this.details);
			for (let i = 0; i < 5; i++) {
				const start = at + i * (0.13 + this.random() * 0.09);
				for (const centre of [700 + this.random() * 500, 2100 + this.random() * 900]) {
					this.burst({
						at: start,
						band: 'bandpass',
						from: centre,
						to: centre * (0.8 + this.random() * 0.4),
						q: 14,
						length: 0.22,
						attack: 0.07,
						level: 0.85,
						into: side,
						wet: 0.9
					});
				}
			}
		} else {
			this.burst({
				at,
				band: 'lowpass',
				from: 320,
				to: 50,
				length: 3.8,
				attack: 0.25,
				level: 0.5,
				into: this.details,
				wet: 0.6
			});
		}
	};

	/**
	 * A list of cues (`warp.ts`, `train.ts`) played into a bus of its own, so that cutting what
	 * they are the sound of short can fade all of it at once.
	 */
	private cued = (cues: readonly Cue[], level: number, at = this.context.currentTime) => {
		const bus = this.gain(level, this.effects);
		for (const cue of cues) {
			const into = cue.pan === undefined ? bus : this.panner(cue.pan, bus);
			const { what, at: after, ...rest } = cue;
			if (what === 'tone')
				this.tone({ ...(rest as Parameters<typeof this.tone>[0]), at: at + after, into });
			else
				this.burst({ ...(rest as Parameters<typeof this.burst>[0]), at: at + after, into });
		}
		return {
			/** Fade what is left of it, quickly, because the trip was cut short. */
			stop: (seconds = 0.25) => {
				bus.gain.cancelScheduledValues(this.context.currentTime);
				bus.gain.setValueAtTime(bus.gain.value, this.context.currentTime);
				bus.gain.linearRampToValueAtTime(0, this.context.currentTime + seconds);
			}
		};
	};

	/** A trip through a door. */
	warp = (direction: Direction, moments: Moments, at = this.context.currentTime) =>
		this.cued(warpCues(direction, moments, this.random), 0.72, at);

	/** `voice` scales the pitch of `blip`; other effects ignore it. */
	play = (effect: Effect, at = this.context.currentTime, voice = 1) => {
		// a big sound is its family's signature, with whatever is its own over it
		const kin = EFFECT_FAMILY[effect];
		if (kin) this.family(kin.family, kin.size, at);
		switch (effect) {
			case 'blast':
			case 'glitch':
				break;
			case 'zap':
				// the bolt: a bright falling whine and a dry crackle
				this.tone({ at, type: 'square', from: 2400, to: 320, length: 0.2, level: 0.12 });
				this.burst({ at, band: 'highpass', from: 5000, length: 0.12, level: 0.22 });
				break;
			case 'husk':
				// something hollow breaking: crackling, then shards
				this.burst({
					at,
					band: 'bandpass',
					from: 1100,
					to: 220,
					q: 1.4,
					length: 0.45,
					level: 0.3,
					wet: 0.4
				});
				for (const after of [0.08, 0.14, 0.23])
					this.burst({
						at: at + after,
						band: 'highpass',
						from: 3500,
						length: 0.03,
						level: 0.16
					});
				break;
			case 'punch':
				this.tone({ at, type: 'sine', from: 150, to: 48, length: 0.25, level: 0.45 });
				this.burst({ at, band: 'lowpass', from: 1800, length: 0.08, level: 0.4 });
				break;
			case 'hit':
				this.tone({ at, type: 'sine', from: 95, to: 32, length: 0.6, level: 0.5 });
				this.burst({
					at,
					band: 'lowpass',
					from: 900,
					to: 120,
					length: 0.5,
					level: 0.35,
					wet: 0.4
				});
				break;
			case 'msgIn':
				// a call buzzing in: two rings of a harsh double tone over a burst of static, then it connects
				[0, 0.13].forEach((t) => {
					this.tone({
						at: at + t,
						type: 'square',
						from: 1480,
						length: 0.09,
						level: 0.05
					});
					this.tone({
						at: at + t,
						type: 'square',
						from: 1318,
						length: 0.09,
						level: 0.05
					});
				});
				this.burst({ at, band: 'bandpass', from: 3000, q: 0.8, length: 0.3, level: 0.12 });
				this.tone({
					at: at + 0.32,
					type: 'square',
					from: 660,
					to: 1320,
					length: 0.08,
					level: 0.05
				});
				break;
			case 'msgOut':
				// hung up: a quick falling click and a swipe of noise
				this.tone({ at, type: 'square', from: 1100, to: 330, length: 0.08, level: 0.05 });
				this.burst({
					at,
					band: 'bandpass',
					from: 5000,
					to: 400,
					q: 1,
					length: 0.3,
					level: 0.14
				});
				break;
			case 'blip': {
				const f = 220 * voice * (1 + Math.floor(this.random() * 4) * 0.06);
				this.tone({
					at,
					type: 'square',
					from: f,
					to: f * 0.95,
					length: 0.045,
					level: 0.04
				});
				this.burst({ at, band: 'bandpass', from: f * 6, q: 6, length: 0.035, level: 0.12 });
				break;
			}
			case 'key':
				this.burst({
					at,
					band: 'bandpass',
					from: 2600 + this.random() * 1800,
					q: 6,
					length: 0.035,
					level: 0.5
				});
				break;
			case 'print':
				// a thin chirp at a random pitch over a dry tick: an old terminal pouring out text
				this.tone({
					at,
					type: 'square',
					from: 1400 + this.random() * 1600,
					length: 0.018,
					level: 0.022
				});
				this.burst({
					at,
					band: 'bandpass',
					from: 5200 + this.random() * 1500,
					q: 3,
					length: 0.012,
					level: 0.16
				});
				break;
			case 'enter':
				this.tone({ at, type: 'square', from: 320, to: 180, length: 0.09, level: 0.18 });
				this.burst({ at, band: 'highpass', from: 3000, length: 0.05, level: 0.09 });
				break;
			case 'error':
				this.tone({ at, type: 'sawtooth', from: 130, to: 92, length: 0.28, level: 0.14 });
				this.tone({ at, type: 'sawtooth', from: 138, to: 97, length: 0.28, level: 0.14 });
				break;
			case 'travel':
				this.burst({
					at,
					band: 'bandpass',
					from: 180,
					to: 4200,
					q: 3,
					length: 1.1,
					attack: 0.6,
					level: 0.45,
					wet: 0.5
				});
				this.tone({ at, from: 70, to: 36, length: 1.2, level: 0.4, attack: 0.3 });
				break;
			case 'arrive':
				this.tone({ at, from: 110, to: 34, length: 1.4, level: 0.5, wet: 0.5 });
				this.burst({
					at,
					band: 'lowpass',
					from: 900,
					to: 80,
					length: 0.9,
					level: 0.25,
					wet: 0.7
				});
				break;
			case 'step':
				// a foot on a deck: a dull tick and a little weight
				this.burst({
					at,
					band: 'bandpass',
					from: 650 + this.random() * 350,
					q: 4,
					length: 0.05,
					level: 0.11
				});
				this.tone({ at, from: 100, to: 58, length: 0.07, level: 0.07 });
				break;
			case 'reach':
				this.tone({
					at,
					from: 220,
					to: 440,
					length: 0.45,
					level: 0.18,
					attack: 0.18,
					wet: 0.8
				});
				break;
			case 'stirring':
				this.tone({
					at,
					type: 'sawtooth',
					from: 52,
					to: 49,
					length: 2.8,
					attack: 1.4,
					level: 0.55,
					wet: 0.9
				});
				this.stray({ kind: 'whisper', pan: this.random() * 1.2 - 0.6 }, at + 0.4);
				break;
			case 'intercept':
				for (const detune of [1, 1.059]) {
					this.tone({
						at,
						type: 'sawtooth',
						from: 240 * detune,
						to: 940 * detune,
						length: 1.1,
						attack: 0.5,
						level: 0.12,
						wet: 0.6
					});
				}
				this.tone({ at, from: 90, to: 30, length: 0.9, level: 0.6 });
				break;
			case 'swoop':
				// something small and fast coming down on you
				this.tone({
					at,
					type: 'sawtooth',
					from: 760,
					to: 150,
					length: 1.1,
					attack: 0.7,
					level: 0.16
				});
				this.burst({
					at,
					band: 'bandpass',
					from: 2600,
					to: 500,
					q: 3,
					length: 1.2,
					level: 0.25
				});
				break;
			case 'evaded':
				[69, 76, 81].forEach((n, i) =>
					this.tone({
						at: at + i * 0.09,
						from: pitch(n),
						length: 0.6,
						level: 0.12,
						wet: 0.8
					})
				);
				break;
			case 'seen':
				this.tone({
					at,
					type: 'square',
					from: 180,
					to: 40,
					length: 0.8,
					level: 0.35,
					wet: 0.5
				});
				this.burst({
					at,
					band: 'bandpass',
					from: 3200,
					to: 400,
					q: 2,
					length: 0.55,
					level: 0.5
				});
				break;
			case 'traced':
				// the flat line, over something enormous
				this.tone({ at, from: 988, length: 3.2, attack: 0.02, level: 0.11 });
				this.tone({
					at,
					type: 'sawtooth',
					from: 46,
					to: 28,
					length: 3.4,
					level: 0.6,
					wet: 0.8
				});
				this.burst({
					at,
					band: 'lowpass',
					from: 2000,
					to: 60,
					length: 2.2,
					level: 0.4,
					wet: 0.8
				});
				break;
			case 'boot':
				this.burst({ at, band: 'bandpass', from: 700, q: 3, length: 0.05, level: 0.35 });
				this.tone({ at, from: 120, to: 55, length: 0.1, level: 0.3 });
				// the supply hum swelling, and the fan spinning up behind it
				this.tone({
					at: at + 0.08,
					type: 'sawtooth',
					from: 50,
					to: 60,
					length: 1.4,
					attack: 0.9,
					level: 0.06
				});
				this.burst({
					at: at + 0.1,
					band: 'bandpass',
					from: 300,
					to: 1400,
					q: 0.8,
					length: 1.2,
					attack: 0.8,
					level: 0.08
				});
				// the drive seeking: a few quick chirps
				[0.6, 0.72, 0.8, 0.98].forEach((after, i) =>
					this.tone({
						at: at + after,
						type: 'square',
						from: 900 + i * 260,
						length: 0.03,
						level: 0.03
					})
				);
				// ready
				this.tone({ at: at + 1.25, from: 880, length: 0.09, level: 0.1 });
				this.tone({ at: at + 1.36, from: 1320, length: 0.14, level: 0.1 });
				break;
			case 'scan':
				this.laser(at);
				// and the zap of it: quick falling electric chirps with a crackle, all along the pass
				for (let t = 0.04; t < SCAN_PASS - 0.1; t += 0.09 + this.random() * 0.13) {
					const hz = 1800 + this.random() * 2600;
					this.tone({
						at: at + t,
						type: 'sawtooth',
						from: hz,
						to: hz * 0.3,
						length: 0.06,
						attack: 0.002,
						level: 0.045
					});
					this.burst({
						at: at + t,
						band: 'highpass',
						from: 5000,
						length: 0.03,
						level: 0.05
					});
				}
				break;
			case 'comm':
				// a radio keying up
				this.burst({ at, band: 'bandpass', from: 1800, q: 1.5, length: 0.12, level: 0.2 });
				[880, 1320].forEach((hz, i) =>
					this.tone({
						at: at + 0.1 + i * 0.07,
						type: 'square',
						from: hz,
						length: 0.07,
						level: 0.07
					})
				);
				break;
			case 'dive': {
				// the rush: noise sweeping up through a narrowing band, and a tone climbing under it
				this.burst({
					at,
					band: 'bandpass',
					from: 220,
					to: 6500,
					q: 2.5,
					length: DIVE_RUSH,
					attack: 0.6,
					level: 0.5
				});
				this.tone({
					at,
					type: 'sawtooth',
					from: 55,
					to: 880,
					length: DIVE_RUSH,
					attack: 0.8,
					level: 0.09,
					wet: 0.4
				});
				this.tone({
					at: at + 0.4,
					type: 'sine',
					from: 110,
					to: 1760,
					length: DIVE_RUSH - 0.4,
					attack: 0.6,
					level: 0.07,
					wet: 0.5
				});
				// the light: a soft, wide bloom
				for (const hz of [440, 659, 880, 1319])
					this.tone({
						at: at + DIVE_RUSH,
						type: 'triangle',
						from: hz,
						length: 2.2,
						attack: 0.08,
						level: 0.06,
						wet: 0.7
					});
				this.burst({
					at: at + DIVE_RUSH,
					band: 'highpass',
					from: 3000,
					to: 9000,
					length: 1.4,
					attack: 0.02,
					level: 0.2,
					wet: 0.6
				});
				break;
			}
			case 'beep':
				this.tone({ at, type: 'sine', from: 1320, length: 0.11, level: 0.12 });
				break;
			case 'granted':
				// the success chime: a bright rising major arpeggio, as the scan turns green
				[523.25, 659.25, 783.99, 1046.5].forEach((hz, i) => {
					this.tone({
						at: at + i * 0.09,
						type: 'triangle',
						from: hz,
						length: i === 3 ? 0.7 : 0.25,
						attack: 0.005,
						level: 0.16
					});
					this.tone({
						at: at + i * 0.09,
						type: 'sine',
						from: hz * 2,
						length: 0.4,
						attack: 0.005,
						level: 0.05
					});
				});
				// a door reader letting you in: two hard high beeps from its little speaker,
				for (const after of [0, 0.13]) {
					this.tone({
						at: at + after,
						type: 'square',
						from: 2350,
						length: 0.09,
						attack: 0.002,
						level: 0.07
					});
					this.tone({
						at: at + after,
						from: 2350,
						length: 0.09,
						attack: 0.002,
						level: 0.1
					});
				}
				// then the lock: its bolt thrown back, the buzz of the solenoid holding, and the catch
				this.burst({
					at: at + 0.34,
					band: 'bandpass',
					from: 1500,
					q: 2,
					length: 0.05,
					level: 0.5
				});
				this.tone({ at: at + 0.34, from: 160, to: 60, length: 0.12, level: 0.4 });
				this.tone({
					at: at + 0.38,
					type: 'sawtooth',
					from: 100,
					length: 0.55,
					level: 0.09
				});
				this.burst({
					at: at + 0.95,
					band: 'bandpass',
					from: 900,
					q: 2,
					length: 0.07,
					level: 0.3
				});
				break;
			case 'coin':
				// three or four tokens, each a bright clink and a ring, tumbling into the tray
				for (let i = 0; i < 4; i++) {
					const t = at + 0.05 + i * (0.07 + this.random() * 0.05);
					const hz = 2900 + this.random() * 900;
					this.tone({ at: t, type: 'triangle', from: hz, length: 0.18, level: 0.09 });
					this.tone({ at: t, type: 'sine', from: hz * 1.51, length: 0.12, level: 0.05 });
				}
				this.burst({ at, band: 'bandpass', from: 900, q: 2, length: 0.12, level: 0.12 });
				break;
			case 'claw':
				// a motor whining across, then the cable letting out
				this.tone({
					at,
					type: 'sawtooth',
					from: 140,
					to: 175,
					length: 1.1,
					level: 0.08,
					attack: 0.1
				});
				this.burst({
					at,
					band: 'bandpass',
					from: 1300,
					q: 8,
					length: 1.1,
					attack: 0.1,
					level: 0.09
				});
				this.tone({
					at: at + 1.15,
					type: 'square',
					from: 420,
					to: 180,
					length: 0.5,
					level: 0.04
				});
				break;
			case 'grab':
				// the jaws shut, and up it comes
				this.burst({ at, band: 'bandpass', from: 2200, q: 3, length: 0.06, level: 0.25 });
				this.tone({
					at: at + 0.1,
					type: 'square',
					from: 180,
					to: 460,
					length: 0.6,
					level: 0.04
				});
				break;
			case 'bell':
				// a counter bell: two inharmonic partials ringing on
				for (const [hz, level] of [
					[2093, 0.14],
					[5230, 0.05],
					[3140, 0.04]
				])
					this.tone({ at, type: 'sine', from: hz, length: 1.6, level, wet: 0.3 });
				break;
			case 'ticket':
				// a dot-matrix chatter, then the tear
				for (let i = 0; i < 9; i++)
					this.burst({
						at: at + i * 0.045,
						band: 'bandpass',
						from: 3200 + this.random() * 800,
						q: 5,
						length: 0.03,
						level: 0.12
					});
				this.burst({
					at: at + 0.45,
					band: 'highpass',
					from: 2500,
					length: 0.12,
					level: 0.14
				});
				break;
			case 'cleared':
				// up a bright major arpeggio, as a cabinet does for a new high score
				[72, 76, 79, 84].forEach((note, i) =>
					this.tone({
						at: at + i * 0.075,
						type: 'square',
						from: pitch(note),
						length: 0.16,
						level: 0.09,
						wet: 0.2
					})
				);
				break;
			case 'confetti':
				// two cannons popping, a rising brass fanfare, and paper falling as a hiss
				for (const side of [0, 0.035])
					this.burst({
						at: at + side,
						band: 'lowpass',
						from: 900,
						length: 0.09,
						level: 0.3
					});
				[67, 72, 76, 79, 84].forEach((note, i) =>
					this.tone({
						at: at + 0.08 + i * 0.06,
						type: 'sawtooth',
						from: pitch(note),
						length: i === 4 ? 0.5 : 0.12,
						level: 0.07,
						wet: 0.3
					})
				);
				for (let i = 0; i < 14; i++)
					this.burst({
						at: at + 0.15 + this.random() * 1.2,
						band: 'highpass',
						from: 5200,
						length: 0.04,
						level: 0.05
					});
				break;
			case 'needle':
				// the arm comes down: a thump, and the crackle of the groove
				this.tone({ at, from: 90, to: 50, length: 0.12, level: 0.18 });
				for (let i = 0; i < 6; i++)
					this.burst({
						at: at + 0.05 + this.random() * 0.6,
						band: 'highpass',
						from: 3000,
						length: 0.01,
						level: 0.07
					});
				break;
			case 'cabinet':
				// a coin-up run, as the cabinet starts a game
				[60, 67, 72, 76, 79, 84, 88].forEach((note, i) =>
					this.tone({
						at: at + i * 0.045,
						type: 'square',
						from: pitch(note),
						length: 0.06,
						level: 0.07
					})
				);
				break;
			case 'tick':
				this.tone({ at, type: 'sine', from: 70, to: 52, length: 0.09, level: 0.22 });
				this.burst({ at, band: 'lowpass', from: 400, length: 0.03, level: 0.08 });
				break;
			case 'hum':
				this.tone({
					at,
					type: 'sawtooth',
					from: 98,
					length: 1.6,
					attack: 0.4,
					level: 0.035
				});
				this.tone({ at, type: 'sine', from: 196, length: 1.6, attack: 0.4, level: 0.03 });
				break;
			case 'noticed':
				[2637, 3136, 3951].forEach((hz, i) =>
					this.tone({
						at: at + i * 0.04,
						type: 'sine',
						from: hz,
						length: 0.9,
						level: 0.025,
						wet: 0.6
					})
				);
				break;
			case 'drag':
				this.tone({
					at,
					type: 'sine',
					from: 330,
					to: 55,
					length: 1.3,
					level: 0.3,
					wet: 0.7
				});
				this.burst({
					at,
					band: 'lowpass',
					from: 2600,
					to: 180,
					q: 1.2,
					length: 1.1,
					level: 0.22,
					wet: 0.6
				});
				break;
			case 'flood':
				this.burst({
					at,
					band: 'lowpass',
					from: 180,
					to: 900,
					q: 0.7,
					length: 4.2,
					attack: 2.2,
					level: 0.5,
					wet: 0.7
				});
				this.tone({
					at,
					type: 'sawtooth',
					from: 41,
					to: 36,
					length: 4.4,
					attack: 2,
					level: 0.22,
					wet: 0.6
				});
				break;
			case 'knit':
				for (let i = 0; i < 12; i++)
					this.tone({
						at: at + i * 0.06,
						type: 'triangle',
						from: 660 * 2 ** (i / 12),
						length: 0.12,
						level: 0.05,
						wet: 0.5
					});
				break;
			case 'portal':
				for (const hz of [110, 165, 220.6])
					this.tone({
						at,
						type: 'sine',
						from: hz * 0.9,
						to: hz,
						length: 3.4,
						attack: 1.4,
						level: 0.07,
						wet: 0.8
					});
				break;
			case 'heart':
				// lub, then a softer dub a beat behind it
				this.tone({ at, type: 'sine', from: 62, to: 44, length: 0.16, level: 0.32 });
				this.burst({ at, band: 'lowpass', from: 160, length: 0.06, level: 0.12 });
				this.tone({
					at: at + 0.2,
					type: 'sine',
					from: 56,
					to: 40,
					length: 0.14,
					level: 0.22
				});
				break;
			case 'thunder':
				this.burst({
					at,
					band: 'bandpass',
					from: 700,
					to: 150,
					q: 0.7,
					length: 0.5,
					level: 0.3
				});
				// the roll: swells that come and go, each lower and weaker
				[
					[0.1, 190, 0.55],
					[0.8, 130, 0.4],
					[1.7, 95, 0.25]
				].forEach(([after, from, level]) =>
					this.burst({
						at: at + after,
						band: 'lowpass',
						from,
						to: 45,
						length: 2,
						attack: 0.25,
						level,
						wet: 0.7
					})
				);
				this.tone({
					at: at + 0.15,
					type: 'sine',
					from: 48,
					to: 30,
					length: 2.4,
					level: 0.2
				});
				break;
			case 'lurk':
				this.burst({
					at,
					band: 'bandpass',
					from: 220,
					to: 520,
					q: 3,
					length: 1.5,
					attack: 0.9,
					level: 0.22,
					wet: 0.8
				});
				this.tone({
					at,
					type: 'sine',
					from: 54,
					to: 38,
					length: 2.2,
					attack: 0.7,
					level: 0.2
				});
				// the clicks, slowing as they go
				for (const after of [1.45, 1.53, 1.62, 1.74, 1.9, 2.12])
					this.burst({
						at: at + after,
						band: 'bandpass',
						from: 1500 - after * 400,
						q: 6,
						length: 0.035,
						level: 0.3,
						wet: 0.7
					});
				break;
			case 'crack':
				this.burst({ at, band: 'highpass', from: 3000, length: 0.07, level: 0.9 });
				this.tone({
					at: at + 0.02,
					type: 'square',
					from: 140,
					to: 50,
					length: 0.35,
					level: 0.25
				});
				this.burst({
					at: at + 0.12,
					band: 'bandpass',
					from: 900,
					to: 250,
					q: 1.2,
					length: 0.9,
					level: 0.35,
					wet: 0.6
				});
				break;
			case 'chime':
				// an original two-note chime, then the doors' hiss
				this.tone({ at, type: 'sine', from: 1046.5, length: 0.9, level: 0.09, wet: 0.6 });
				this.tone({
					at: at + 0.45,
					type: 'sine',
					from: 784,
					length: 1.3,
					level: 0.09,
					wet: 0.6
				});
				this.burst({
					at: at + 0.3,
					band: 'highpass',
					from: 3500,
					length: 0.7,
					attack: 0.05,
					level: 0.12
				});
				break;
			case 'pickup':
				this.tone({ at, type: 'triangle', from: 880, to: 1320, length: 0.1, level: 0.1 });
				break;
			case 'shutter':
				this.burst({ at, band: 'highpass', from: 2400, length: 0.09, level: 0.6 });
				this.burst({
					at: at + 0.11,
					band: 'highpass',
					from: 1800,
					length: 0.07,
					level: 0.4,
					wet: 0.4
				});
				break;
		}
	};

	/** One sixteenth of the groove's worth of sound, at `at`. */
	grooveStep = (event: GrooveEvent, at: number, step?: number) => this.band.play(event, at, step);

	/** Bring in, thin out or end the groove, and give the eerie score its room. */
	setArrangement = (
		arrangement: Arrangement,
		at = this.context.currentTime,
		instantly = false
	) => {
		const levels = ARRANGEMENT_LEVELS[arrangement];
		const open = 600 + 15400 * levels.brightness ** 2;
		this.mixer.setTempo(stepSeconds(arrangement), at);
		// starting up: begin where the arrangement is, with nothing faded in or out
		if (instantly) {
			this.mixer.setLevel(levels.groove * BAND, at, 0);
			this.mixer.setTone(open, at, 0);
			this.music.gain.value = levels.score * 0.2;
			this.scoreWet.gain.value = levels.score;
			this.ambience.gain.value = levels.ambience * 0.24;
			return;
		}
		// in quickly, out slowly
		this.mixer.setLevel(levels.groove * BAND, at, levels.groove ? 0.05 : 1.2);
		// the score gets out of the groove's way at once, and comes back slowly
		const back = arrangement === 'groove' ? 0.08 : 1.5;
		this.music.gain.setTargetAtTime(levels.score * 0.2, at, back);
		this.scoreWet.gain.setTargetAtTime(levels.score, at, back);
		this.ambience.gain.setTargetAtTime(levels.ambience * 0.24, at, back);
		this.mixer.setTone(open, at, levels.groove ? 0.05 : 1);
	};

	/** One beat: a heavy thud and its echo. */
	heartbeat = (at: number, level: number) => {
		this.tone({ at, from: 68, to: 38, length: 0.2, level });
		this.tone({ at: at + 0.2, from: 58, to: 34, length: 0.18, level: level * 0.7 });
	};

	/** A drone's whisper, 0 (none) .. 1 (right beside you). */
	setWhisper = (level: number, at = this.context.currentTime) =>
		this.whisper.gain.setTargetAtTime(level * level * 0.09, at, GLIDE);

	setChord = (index: number, at = this.context.currentTime) => {
		CHORDS[index].forEach((note, i) =>
			this.voices[i].forEach((voice) => voice.frequency.setTargetAtTime(pitch(note), at, 1.6))
		);
	};

	setMood = ({ tension, closeness }: SoundMood, at = this.context.currentTime) => {
		this.strings.gain.setTargetAtTime(Math.max(0, tension - 0.15) * 0.5, at, GLIDE);
		this.motors.gain.setTargetAtTime(0.05 + closeness * 0.3, at, GLIDE);
		this.padTone.frequency.setTargetAtTime(420 + tension * 900, at, GLIDE);
		this.rotors.forEach((rotor, i) =>
			rotor.frequency.setTargetAtTime(93 + i * 1.7 + closeness * 55, at, GLIDE)
		);
	};
}
