/**
 * Every sound on the site, made from oscillators and noise at run time. No recordings or
 * samples are used, so there is nothing to license or download.
 */
import { CHORDS, pitch, type ScoreEvent } from './score';
import type { SoundMood } from './mood';
import { warpCues, type Direction, type Moments } from './warp';
import type { Room } from './room';
import { SCENE_LEVELS, STEP, STEPS_PER_BAR, type GrooveEvent, type Scene } from './groove';

/** Seconds of the dive's rush before its light (`FLASH` in `visit/breakin/dive.ts`). */
export const DIVE_RUSH = 3.6;
/** Seconds of one pass of the identity scanner (`SWEEP_SECONDS` in `kit/identity`). */
export const SCAN_PASS = 1.6;

export type Effect =
	| 'key'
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
	/** The train: the long rumble of the ride in, wheels over the joints, braking at the end. */
	| 'rumble'
	/** The train's doors: a two-note chime, and the hiss of them opening. */
	| 'chime';

/** Seconds a changed level takes to settle. */
const GLIDE = 0.6;

export const createSynth = (
	context: BaseAudioContext,
	destination: AudioNode,
	random: () => number = Math.random
) => {
	const { sampleRate } = context;
	const gain = (value: number, to: AudioNode) => {
		const node = context.createGain();
		node.gain.value = value;
		node.connect(to);
		return node;
	};
	const filter = (type: BiquadFilterType, frequency: number, q: number, to: AudioNode) => {
		const node = context.createBiquadFilter();
		node.type = type;
		node.frequency.value = frequency;
		node.Q.value = q;
		node.connect(to);
		return node;
	};
	const panner = (pan: number, to: AudioNode) => {
		const node = context.createStereoPanner();
		node.pan.value = pan;
		node.connect(to);
		return node;
	};

	// everything passes through a limiter, so stacked sounds never clip
	const limiter = context.createDynamicsCompressor();
	limiter.threshold.value = -6;
	limiter.knee.value = 8;
	limiter.ratio.value = 12;
	limiter.attack.value = 0.004;
	limiter.release.value = 0.25;
	limiter.connect(destination);
	const master = gain(0.9, limiter);
	const music = gain(0.2, master);
	const ambience = gain(0.24, master);
	const effects = gain(0.85, master);

	// the sounds that should be picked out against the bed
	const details = gain(0.75, master);

	/** A huge hall's worth of echo: decaying noise as an impulse response. */
	const reverb = context.createConvolver();
	const tail = context.createBuffer(2, Math.floor(sampleRate * 4.5), sampleRate);
	for (let channel = 0; channel < 2; channel++) {
		const data = tail.getChannelData(channel);
		for (let i = 0; i < data.length; i++) data[i] = (random() * 2 - 1) * (1 - i / data.length) ** 3;
	}
	reverb.buffer = tail;
	reverb.connect(gain(0.32, master));
	/** The score's own way into the echo, so that silencing the score silences its echo too. */
	const scoreWet = gain(1, reverb);

	const noiseBuffer = context.createBuffer(1, sampleRate * 3, sampleRate);
	const white = noiseBuffer.getChannelData(0);
	for (let i = 0; i < white.length; i++) white[i] = random() * 2 - 1;

	const running: AudioScheduledSourceNode[] = [];
	const loopNoise = (to: AudioNode) => {
		const source = context.createBufferSource();
		source.buffer = noiseBuffer;
		source.loop = true;
		source.connect(to);
		source.start(0, random() * 2);
		running.push(source);
	};
	const oscillator = (type: OscillatorType, frequency: number, to: AudioNode, detune = 0) => {
		const node = context.createOscillator();
		node.type = type;
		node.frequency.value = frequency;
		node.detune.value = detune;
		node.connect(to);
		node.start();
		running.push(node);
		return node;
	};
	/** A slow wobble added onto a parameter. */
	const wobble = (rate: number, depth: number, onto: AudioParam) => {
		const amount = context.createGain();
		amount.gain.value = depth;
		amount.connect(onto);
		oscillator('sine', rate, amount);
	};

	// ── the bed: rain, wind, mains hum ──
	const rain = gain(0.16, ambience);
	loopNoise(filter('highpass', 1400, 0.4, filter('lowpass', 6500, 0.3, rain)));
	const windLevel = gain(0.1, ambience);
	const windBand = filter('bandpass', 320, 2.5, windLevel);
	loopNoise(windBand);
	wobble(0.063, 190, windBand.frequency);
	wobble(0.11, 0.05, windLevel.gain);
	const hum = gain(0.05, ambience);
	oscillator('sine', 55, hum);
	oscillator('triangle', 110.4, gain(0.25, hum));

	// ── the drone under the score: four detuned voices that glide between chords ──
	const padTone = filter('lowpass', 420, 3, gain(0.2, music));
	padTone.connect(scoreWet);
	wobble(0.047, 180, padTone.frequency);
	const voices = CHORDS[0].map((note) => {
		const level = gain(0.22, padTone);
		return [-7, 6].map((cents) => oscillator('sawtooth', pitch(note), level, cents));
	});
	const sub = oscillator('sine', pitch(33), gain(0.22, music));
	wobble(0.09, 0.7, sub.frequency);

	// ── tension: a thin high cluster, and motors ──
	const strings = gain(0, music);
	strings.connect(scoreWet);
	const stringTone = filter('bandpass', 1900, 1.4, strings);
	[86, 87, 92].forEach((note, i) => {
		const voice = oscillator('sawtooth', pitch(note), gain(0.05, stringTone), i * 5);
		wobble(5.1 + i * 0.7, 9, voice.detune);
	});
	const motors = gain(0, ambience);
	const motorTone = filter('lowpass', 700, 6, motors);
	const rotors = [93, 94.7].map((hz) => oscillator('sawtooth', hz, gain(0.18, motorTone)));
	wobble(23, 0.07, motors.gain);
	wobble(0.31, 240, motorTone.frequency);

	// ── the groove: drums, bass, arpeggio and stabs, on a bus of its own ──
	const groove = gain(0, master);
	const grooveTone = filter('lowpass', 16000, 0.7, groove);
	const drums = gain(0.9, grooveTone);
	const bassTone = filter('lowpass', 420, 5, gain(0.5, grooveTone));
	const arpTone = filter('lowpass', 1800, 3, gain(0.18, grooveTone));
	arpTone.connect(gain(0.35, reverb));
	const grooveWash = filter('lowpass', 1100, 1, gain(0.12, grooveTone));
	grooveWash.connect(gain(0.45, reverb));
	// the calm city's arpeggio: clean and bright, with a little room
	const pluckTone = filter('lowpass', 5200, 1, gain(0.13, grooveTone));
	pluckTone.connect(gain(0.3, reverb));

	// the tune's slow voices: far off, mostly echo
	const airTone = filter('lowpass', 3600, 0.7, gain(0.2, grooveTone));
	airTone.connect(gain(0.7, reverb));

	// ── a room's own sounds around you: cabinets and rain on the glass (`room.ts`) ──
	const roomBus = gain(1, master);
	const rainPan = panner(0, roomBus);
	const roomRain = gain(0, rainPan);
	// rain on glass: a band of noise with a patter that wanders
	const patter = gain(0.12, roomRain);
	loopNoise(filter('bandpass', 2600, 0.8, patter));
	wobble(7.3, 0.04, patter.gain);
	const roomVoices = new Map<string, { level: GainNode; pan: StereoPannerNode }>();
	const roomVoice = (id: string) => {
		let voice = roomVoices.get(id);
		if (!voice) {
			const pan = panner(0, filter('lowpass', 3200, 0.7, roomBus));
			const level = gain(0, pan);
			voice = { level, pan };
			roomVoices.set(id, voice);
		}
		return voice;
	};
	/** Where the room's sources are now (none: out of the room, all of it quiet). */
	const setRoom = (room: Room | undefined, at = context.currentTime) => {
		const heard = new Set<string>();
		for (const source of room ?? []) {
			if (source.sound === 'rain') {
				roomRain.gain.setTargetAtTime(source.gain, at, GLIDE);
				rainPan.pan.setTargetAtTime(source.pan, at, GLIDE);
				heard.add('rain');
				continue;
			}
			const voice = roomVoice(source.id);
			voice.level.gain.setTargetAtTime(source.gain, at, GLIDE);
			voice.pan.pan.setTargetAtTime(source.pan, at, GLIDE);
			heard.add(source.id);
		}
		if (!heard.has('rain')) roomRain.gain.setTargetAtTime(0, at, GLIDE);
		for (const [id, voice] of roomVoices)
			if (!heard.has(id)) voice.level.gain.setTargetAtTime(0, at, GLIDE);
	};

	// ── one-off sounds ──
	/** A tone with a quick rise and an exponential fall, optionally sliding in pitch. */
	const tone = (o: {
		at: number;
		type?: OscillatorType;
		from: number;
		to?: number;
		length: number;
		level: number;
		attack?: number;
		into?: AudioNode;
		wet?: number;
	}) => {
		const { at, type = 'sine', from, to, length, level, attack = 0.005, into = effects } = o;
		const envelope = context.createGain();
		envelope.gain.setValueAtTime(0.0001, at);
		envelope.gain.exponentialRampToValueAtTime(level, at + attack);
		envelope.gain.exponentialRampToValueAtTime(0.0001, at + length);
		envelope.connect(into);
		if (o.wet) envelope.connect(gain(o.wet, reverb));
		const source = context.createOscillator();
		source.type = type;
		source.frequency.setValueAtTime(from, at);
		if (to) source.frequency.exponentialRampToValueAtTime(to, at + length);
		source.connect(envelope);
		source.start(at);
		source.stop(at + length + 0.05);
	};
	/** A shaped burst of noise through a filter that may sweep. */
	const burst = (o: {
		at: number;
		band: BiquadFilterType;
		from: number;
		to?: number;
		q?: number;
		length: number;
		level: number;
		attack?: number;
		into?: AudioNode;
		wet?: number;
	}) => {
		const { at, band, from, to, q = 1, length, level, attack = 0.005, into = effects } = o;
		const envelope = context.createGain();
		envelope.gain.setValueAtTime(0.0001, at);
		envelope.gain.exponentialRampToValueAtTime(level, at + attack);
		envelope.gain.exponentialRampToValueAtTime(0.0001, at + length);
		envelope.connect(into);
		if (o.wet) envelope.connect(gain(o.wet, reverb));
		const shape = filter(band, from, q, envelope);
		shape.frequency.setValueAtTime(from, at);
		if (to) shape.frequency.exponentialRampToValueAtTime(to, at + length);
		const source = context.createBufferSource();
		source.buffer = noiseBuffer;
		source.loop = true;
		source.connect(shape);
		source.start(at, random() * 2);
		source.stop(at + length + 0.05);
	};

	const stray = (event: ScoreEvent, at: number) => {
		if (event.kind === 'bell') {
			const side = panner(event.pan, details);
			const f = pitch(event.note);
			// inharmonic partials make it metal rather than music box
			[1, 2.76, 5.4].forEach((ratio, i) =>
				tone({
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
				tone({
					at,
					type: 'sawtooth',
					from: pitch(event.note) * cents,
					to: pitch(event.note) * cents * 0.97,
					length: 5.5,
					attack: 3.4,
					level: 0.08,
					into: details,
					wet: 0.8
				});
			}
		} else if (event.kind === 'clank') {
			const side = panner(event.pan, details);
			const f = 140 + random() * 260;
			[1, 1.47, 2.09, 2.91].forEach((ratio) =>
				tone({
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
			const side = panner(event.pan, details);
			for (let i = 0; i < 5; i++) {
				const start = at + i * (0.13 + random() * 0.09);
				for (const centre of [700 + random() * 500, 2100 + random() * 900]) {
					burst({
						at: start,
						band: 'bandpass',
						from: centre,
						to: centre * (0.8 + random() * 0.4),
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
			burst({
				at,
				band: 'lowpass',
				from: 320,
				to: 50,
				length: 3.8,
				attack: 0.25,
				level: 0.5,
				into: details,
				wet: 0.6
			});
		}
	};

	/**
	 * A trip through a door (see `warp.ts`): played into a bus of its own, so that cutting the
	 * trip short can fade all of it at once.
	 */
	const warp = (direction: Direction, moments: Moments, at = context.currentTime) => {
		const bus = gain(0.72, effects);
		for (const cue of warpCues(direction, moments, random)) {
			const into = cue.pan === undefined ? bus : panner(cue.pan, bus);
			if (cue.what === 'tone')
				tone({
					at: at + cue.at,
					type: cue.type,
					from: cue.from,
					to: cue.to,
					length: cue.length,
					level: cue.level,
					attack: cue.attack,
					wet: cue.wet,
					into
				});
			else
				burst({
					at: at + cue.at,
					band: cue.band,
					from: cue.from,
					to: cue.to,
					q: cue.q,
					length: cue.length,
					level: cue.level,
					attack: cue.attack,
					wet: cue.wet,
					into
				});
		}
		return {
			/** Fade what is left of it, quickly, because the trip was cut short. */
			stop: (seconds = 0.25) => {
				bus.gain.cancelScheduledValues(context.currentTime);
				bus.gain.setValueAtTime(bus.gain.value, context.currentTime);
				bus.gain.linearRampToValueAtTime(0, context.currentTime + seconds);
			}
		};
	};

	const play = (effect: Effect, at = context.currentTime) => {
		switch (effect) {
			case 'key':
				burst({
					at,
					band: 'bandpass',
					from: 2600 + random() * 1800,
					q: 6,
					length: 0.035,
					level: 0.5
				});
				break;
			case 'print':
				// a thin chirp at a random pitch over a dry tick: an old terminal pouring out text
				tone({ at, type: 'square', from: 1400 + random() * 1600, length: 0.018, level: 0.022 });
				burst({
					at,
					band: 'bandpass',
					from: 5200 + random() * 1500,
					q: 3,
					length: 0.012,
					level: 0.16
				});
				break;
			case 'enter':
				tone({ at, type: 'square', from: 320, to: 180, length: 0.09, level: 0.18 });
				burst({ at, band: 'highpass', from: 3000, length: 0.05, level: 0.09 });
				break;
			case 'error':
				tone({ at, type: 'sawtooth', from: 130, to: 92, length: 0.28, level: 0.14 });
				tone({ at, type: 'sawtooth', from: 138, to: 97, length: 0.28, level: 0.14 });
				break;
			case 'travel':
				burst({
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
				tone({ at, from: 70, to: 36, length: 1.2, level: 0.4, attack: 0.3 });
				break;
			case 'arrive':
				tone({ at, from: 110, to: 34, length: 1.4, level: 0.5, wet: 0.5 });
				burst({ at, band: 'lowpass', from: 900, to: 80, length: 0.9, level: 0.25, wet: 0.7 });
				break;
			case 'step':
				// a foot on a deck: a dull tick and a little weight
				burst({
					at,
					band: 'bandpass',
					from: 650 + random() * 350,
					q: 4,
					length: 0.05,
					level: 0.11
				});
				tone({ at, from: 100, to: 58, length: 0.07, level: 0.07 });
				break;
			case 'reach':
				tone({ at, from: 220, to: 440, length: 0.45, level: 0.18, attack: 0.18, wet: 0.8 });
				break;
			case 'stirring':
				tone({
					at,
					type: 'sawtooth',
					from: 52,
					to: 49,
					length: 2.8,
					attack: 1.4,
					level: 0.55,
					wet: 0.9
				});
				stray({ kind: 'whisper', pan: random() * 1.2 - 0.6 }, at + 0.4);
				break;
			case 'intercept':
				for (const detune of [1, 1.059]) {
					tone({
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
				tone({ at, from: 90, to: 30, length: 0.9, level: 0.6 });
				break;
			case 'swoop':
				// something small and fast coming down on you
				tone({ at, type: 'sawtooth', from: 760, to: 150, length: 1.1, attack: 0.7, level: 0.16 });
				burst({ at, band: 'bandpass', from: 2600, to: 500, q: 3, length: 1.2, level: 0.25 });
				break;
			case 'evaded':
				[69, 76, 81].forEach((n, i) =>
					tone({ at: at + i * 0.09, from: pitch(n), length: 0.6, level: 0.12, wet: 0.8 })
				);
				break;
			case 'seen':
				tone({ at, type: 'square', from: 180, to: 40, length: 0.8, level: 0.35, wet: 0.5 });
				burst({ at, band: 'bandpass', from: 3200, to: 400, q: 2, length: 0.55, level: 0.5 });
				break;
			case 'traced':
				// the flat line, over something enormous
				tone({ at, from: 988, length: 3.2, attack: 0.02, level: 0.11 });
				tone({ at, type: 'sawtooth', from: 46, to: 28, length: 3.4, level: 0.6, wet: 0.8 });
				burst({ at, band: 'lowpass', from: 2000, to: 60, length: 2.2, level: 0.4, wet: 0.8 });
				break;
			case 'scan': {
				// a scanner's carriage making one pass: the stepper motor ticking over in a buzz that
				// speeds up through the middle and slows at each end, as the line on the screen does
				for (let t = 0.03; t < SCAN_PASS - 0.05;) {
					const speed = Math.sin((Math.PI * t) / SCAN_PASS);
					tone({
						at: at + t,
						type: 'square',
						from: 310 + 240 * speed,
						length: 0.012,
						attack: 0.001,
						level: 0.13
					});
					burst({ at: at + t, band: 'bandpass', from: 1900, q: 5, length: 0.009, level: 0.3 });
					t += 0.03 - 0.017 * speed;
				}
				// the thin whine of its drive, and the carriage knocking round at the end
				tone({
					at,
					type: 'sawtooth',
					from: 1180,
					to: 1320,
					length: SCAN_PASS,
					attack: 0.25,
					level: 0.04
				});
				burst({ at: at + SCAN_PASS - 0.05, band: 'lowpass', from: 500, length: 0.05, level: 0.4 });
				break;
			}
			case 'comm':
				// a radio keying up
				burst({ at, band: 'bandpass', from: 1800, q: 1.5, length: 0.12, level: 0.2 });
				[880, 1320].forEach((hz, i) =>
					tone({ at: at + 0.1 + i * 0.07, type: 'square', from: hz, length: 0.07, level: 0.07 })
				);
				break;
			case 'dive': {
				// the rush: noise sweeping up through a narrowing band, and a tone climbing under it
				burst({
					at,
					band: 'bandpass',
					from: 220,
					to: 6500,
					q: 2.5,
					length: DIVE_RUSH,
					attack: 0.6,
					level: 0.5
				});
				tone({
					at,
					type: 'sawtooth',
					from: 55,
					to: 880,
					length: DIVE_RUSH,
					attack: 0.8,
					level: 0.09,
					wet: 0.4
				});
				tone({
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
					tone({
						at: at + DIVE_RUSH,
						type: 'triangle',
						from: hz,
						length: 2.2,
						attack: 0.08,
						level: 0.06,
						wet: 0.7
					});
				burst({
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
				tone({ at, type: 'sine', from: 1320, length: 0.11, level: 0.12 });
				break;
			case 'granted':
				// a door reader letting you in: two hard high beeps from its little speaker,
				for (const after of [0, 0.13]) {
					tone({
						at: at + after,
						type: 'square',
						from: 2350,
						length: 0.09,
						attack: 0.002,
						level: 0.07
					});
					tone({ at: at + after, from: 2350, length: 0.09, attack: 0.002, level: 0.1 });
				}
				// then the lock: its bolt thrown back, the buzz of the solenoid holding, and the catch
				burst({ at: at + 0.34, band: 'bandpass', from: 1500, q: 2, length: 0.05, level: 0.5 });
				tone({ at: at + 0.34, from: 160, to: 60, length: 0.12, level: 0.4 });
				tone({ at: at + 0.38, type: 'sawtooth', from: 100, length: 0.55, level: 0.09 });
				burst({ at: at + 0.95, band: 'bandpass', from: 900, q: 2, length: 0.07, level: 0.3 });
				break;
			case 'coin':
				// three or four tokens, each a bright clink and a ring, tumbling into the tray
				for (let i = 0; i < 4; i++) {
					const t = at + 0.05 + i * (0.07 + random() * 0.05);
					const hz = 2900 + random() * 900;
					tone({ at: t, type: 'triangle', from: hz, length: 0.18, level: 0.09 });
					tone({ at: t, type: 'sine', from: hz * 1.51, length: 0.12, level: 0.05 });
				}
				burst({ at, band: 'bandpass', from: 900, q: 2, length: 0.12, level: 0.12 });
				break;
			case 'claw':
				// a motor whining across, then the cable letting out
				tone({ at, type: 'sawtooth', from: 140, to: 175, length: 1.1, level: 0.08, attack: 0.1 });
				burst({ at, band: 'bandpass', from: 1300, q: 8, length: 1.1, attack: 0.1, level: 0.09 });
				tone({ at: at + 1.15, type: 'square', from: 420, to: 180, length: 0.5, level: 0.04 });
				break;
			case 'grab':
				// the jaws shut, and up it comes
				burst({ at, band: 'bandpass', from: 2200, q: 3, length: 0.06, level: 0.25 });
				tone({ at: at + 0.1, type: 'square', from: 180, to: 460, length: 0.6, level: 0.04 });
				break;
			case 'bell':
				// a counter bell: two inharmonic partials ringing on
				for (const [hz, level] of [
					[2093, 0.14],
					[5230, 0.05],
					[3140, 0.04]
				])
					tone({ at, type: 'sine', from: hz, length: 1.6, level, wet: 0.3 });
				break;
			case 'ticket':
				// a dot-matrix chatter, then the tear
				for (let i = 0; i < 9; i++)
					burst({
						at: at + i * 0.045,
						band: 'bandpass',
						from: 3200 + random() * 800,
						q: 5,
						length: 0.03,
						level: 0.12
					});
				burst({ at: at + 0.45, band: 'highpass', from: 2500, length: 0.12, level: 0.14 });
				break;
			case 'cleared':
				// up a bright major arpeggio, as a cabinet does for a new high score
				[72, 76, 79, 84].forEach((note, i) =>
					tone({
						at: at + i * 0.075,
						type: 'square',
						from: pitch(note),
						length: 0.16,
						level: 0.09,
						wet: 0.2
					})
				);
				break;
			case 'needle':
				// the arm comes down: a thump, and the crackle of the groove
				tone({ at, from: 90, to: 50, length: 0.12, level: 0.18 });
				for (let i = 0; i < 6; i++)
					burst({
						at: at + 0.05 + random() * 0.6,
						band: 'highpass',
						from: 3000,
						length: 0.01,
						level: 0.07
					});
				break;
			case 'cabinet':
				// a coin-up run, as the cabinet starts a game
				[60, 67, 72, 76, 79, 84, 88].forEach((note, i) =>
					tone({ at: at + i * 0.045, type: 'square', from: pitch(note), length: 0.06, level: 0.07 })
				);
				break;
			case 'tick':
				tone({ at, type: 'sine', from: 70, to: 52, length: 0.09, level: 0.22 });
				burst({ at, band: 'lowpass', from: 400, length: 0.03, level: 0.08 });
				break;
			case 'hum':
				tone({ at, type: 'sawtooth', from: 98, length: 1.6, attack: 0.4, level: 0.035 });
				tone({ at, type: 'sine', from: 196, length: 1.6, attack: 0.4, level: 0.03 });
				break;
			case 'noticed':
				[2637, 3136, 3951].forEach((hz, i) =>
					tone({ at: at + i * 0.04, type: 'sine', from: hz, length: 0.9, level: 0.025, wet: 0.6 })
				);
				break;
			case 'flood':
				burst({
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
				tone({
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
					tone({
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
					tone({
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
			case 'crack':
				burst({ at, band: 'highpass', from: 3000, length: 0.07, level: 0.9 });
				tone({ at: at + 0.02, type: 'square', from: 140, to: 50, length: 0.35, level: 0.25 });
				burst({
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
			case 'rumble': {
				const long = 17;
				burst({
					at,
					band: 'lowpass',
					from: 220,
					to: 120,
					q: 0.8,
					length: long,
					attack: 1.5,
					level: 0.3,
					wet: 0.3
				});
				// the joints in the rails, a pair at a time, slowing as it brakes
				for (let t = 0.8, gap = 0.62; t < long - 1; t += gap * 4, gap *= t > long - 7 ? 1.12 : 1)
					for (const d of [0, gap])
						burst({ at: at + t + d, band: 'bandpass', from: 380, q: 2, length: 0.12, level: 0.18 });
				tone({
					at: at + long - 4,
					type: 'sawtooth',
					from: 2400,
					to: 1700,
					length: 3.2,
					attack: 1.2,
					level: 0.02,
					wet: 0.4
				});
				break;
			}
			case 'chime':
				// an original two-note chime, then the doors' hiss
				tone({ at, type: 'sine', from: 1046.5, length: 0.9, level: 0.09, wet: 0.6 });
				tone({ at: at + 0.45, type: 'sine', from: 784, length: 1.3, level: 0.09, wet: 0.6 });
				burst({
					at: at + 0.3,
					band: 'highpass',
					from: 3500,
					length: 0.7,
					attack: 0.05,
					level: 0.12
				});
				break;
			case 'pickup':
				tone({ at, type: 'triangle', from: 880, to: 1320, length: 0.1, level: 0.1 });
				break;
			case 'shutter':
				burst({ at, band: 'highpass', from: 2400, length: 0.09, level: 0.6 });
				burst({ at: at + 0.11, band: 'highpass', from: 1800, length: 0.07, level: 0.4, wet: 0.4 });
				break;
		}
	};

	/** One sixteenth of the groove's worth of sound, at `at`. */
	const grooveStep = (event: GrooveEvent, at: number) => {
		switch (event.kind) {
			case 'kick':
				tone({ at, from: 120, to: 40, length: 0.38, level: 0.9, into: drums });
				break;
			case 'snare':
				// thrown into a big room, as the old drum machines did
				burst({
					at,
					band: 'bandpass',
					from: 1600,
					q: 0.7,
					length: 0.3,
					level: 0.5,
					into: drums,
					wet: 0.6
				});
				tone({ at, type: 'triangle', from: 200, to: 130, length: 0.12, level: 0.25, into: drums });
				break;
			case 'hat':
				burst({
					at,
					band: 'highpass',
					from: 7500,
					length: event.open ? 0.22 : 0.045,
					level: 0.16 * event.level,
					into: drums
				});
				break;
			case 'bass':
				tone({
					at,
					type: event.chip ? 'square' : 'sawtooth',
					from: pitch(event.note),
					length: STEP * (event.steps ?? 0.9),
					level: (event.accent ? 0.9 : 0.55) * (event.chip ? 0.6 : 1),
					into: bassTone
				});
				break;
			case 'lead': {
				const from = pitch(event.note);
				const held = STEP * event.steps;
				if (event.voice === 'saw')
					tone({
						at,
						type: 'sawtooth',
						from,
						length: held,
						attack: 0.02,
						level: 0.7,
						into: arpTone
					});
				else if (event.voice === 'chip')
					tone({ at, type: 'square', from, length: held * 0.9, level: 0.55, into: pluckTone });
				else if (event.voice === 'bell') {
					tone({ at, from, length: held * 1.6, attack: 0.02, level: 0.8, into: airTone });
					tone({ at, from: from * 2, length: held, level: 0.25, into: airTone });
					tone({ at, type: 'triangle', from, length: held, level: 0.4, into: airTone });
				} else if (event.voice === 'glass')
					// two sines a hair apart, beating against each other
					for (const cents of [-9, 9])
						tone({
							at,
							from: from * 2 ** (cents / 1200),
							length: held * 1.2,
							attack: 0.2,
							level: 0.5,
							into: airTone
						});
				else
					// two saws a quarter tone apart, sagging flat
					for (const cents of [0, 50])
						tone({
							at,
							type: 'sawtooth',
							from: from * 2 ** (cents / 1200),
							to: from * 2 ** ((cents - 70) / 1200),
							length: held * 1.1,
							attack: 0.12,
							level: 0.3,
							into: airTone
						});
				break;
			}
			case 'arp':
				tone({
					at,
					type: 'sawtooth',
					from: pitch(event.note),
					length: STEP * 2.4,
					level: 0.6,
					into: arpTone
				});
				break;
			case 'pluck':
				tone({
					at,
					type: 'square',
					from: pitch(event.note),
					length: 0.14,
					level: 0.5,
					into: pluckTone
				});
				tone({
					at,
					type: 'sine',
					from: pitch(event.note) * 2,
					length: 0.08,
					level: 0.2,
					into: pluckTone
				});
				break;
			case 'ghost':
				tone({
					at,
					type: 'sine',
					from: pitch(event.note),
					length: STEP * 3.5,
					attack: 0.08,
					level: 0.25,
					into: grooveWash
				});
				break;
			case 'pad':
				// long and wide: two detuned saws a voice, swelling in and dying across the bar
				for (const note of event.notes)
					for (const cents of [-12, 12])
						tone({
							at,
							type: 'sawtooth',
							from: pitch(note) * 2 ** (cents / 1200),
							length: STEP * STEPS_PER_BAR * (event.bars ?? 1),
							attack: 0.45 * (event.bars ?? 1),
							level: 0.3,
							into: grooveWash
						});
				break;
		}
	};

	/** Bring in, thin out or end the groove, and give the eerie score its room. */
	const setScene = (scene: Scene, at = context.currentTime, instantly = false) => {
		const levels = SCENE_LEVELS[scene];
		// starting up: begin where the scene is, with nothing faded in or out
		if (instantly) {
			groove.gain.value = levels.groove * 0.5;
			music.gain.value = levels.score * 0.2;
			scoreWet.gain.value = levels.score;
			ambience.gain.value = levels.ambience * 0.24;
			grooveTone.frequency.value = 600 + 15400 * levels.brightness ** 2;
			return;
		}
		// in quickly, out slowly
		groove.gain.setTargetAtTime(levels.groove * 0.5, at, levels.groove ? 0.4 : 1.2);
		// the score gets out of the groove's way at once, and comes back slowly
		const back = scene === 'groove' ? 0.08 : 1.5;
		music.gain.setTargetAtTime(levels.score * 0.2, at, back);
		scoreWet.gain.setTargetAtTime(levels.score, at, back);
		ambience.gain.setTargetAtTime(levels.ambience * 0.24, at, back);
		grooveTone.frequency.setTargetAtTime(600 + 15400 * levels.brightness ** 2, at, 1);
	};

	/** One beat: a heavy thud and its echo. */
	const heartbeat = (at: number, level: number) => {
		tone({ at, from: 68, to: 38, length: 0.2, level });
		tone({ at: at + 0.2, from: 58, to: 34, length: 0.18, level: level * 0.7 });
	};

	const setChord = (index: number, at = context.currentTime) => {
		CHORDS[index].forEach((note, i) =>
			voices[i].forEach((voice) => voice.frequency.setTargetAtTime(pitch(note), at, 1.6))
		);
	};

	const setMood = ({ tension, closeness }: SoundMood, at = context.currentTime) => {
		strings.gain.setTargetAtTime(Math.max(0, tension - 0.15) * 0.5, at, GLIDE);
		motors.gain.setTargetAtTime(0.05 + closeness * 0.3, at, GLIDE);
		padTone.frequency.setTargetAtTime(420 + tension * 900, at, GLIDE);
		rotors.forEach((rotor, i) =>
			rotor.frequency.setTargetAtTime(93 + i * 1.7 + closeness * 55, at, GLIDE)
		);
	};

	return {
		play,
		warp,
		stray,
		heartbeat,
		setChord,
		setMood,
		grooveStep,
		setScene,
		setRoom,
		/** A note of a room source's tune: a thin chiptune blip from where it stands. */
		roomNote: (id: string, note: number, at: number) =>
			tone({
				at,
				type: 'square',
				from: pitch(note),
				length: 0.09,
				level: 0.08,
				into: roomVoice(id).level
			}),
		/** 0 silences everything. */
		setVolume: (volume: number) =>
			master.gain.setTargetAtTime(volume * 0.9, context.currentTime, 0.08),
		dispose: () => {
			for (const source of running) source.stop();
			limiter.disconnect();
		}
	};
};

export type Synth = ReturnType<typeof createSynth>;
