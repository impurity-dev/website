import { Registry } from '#lib/core/lifecycle/registry';
import { UNSEEDED, type Draws } from '#lib/core/data/rng';
import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
/**
 * Every sound on the site, made from oscillators and noise at run time. No recordings or
 * samples are used, so there is nothing to license or download.
 */
import { CHORDS, pitch, type ScoreEvent } from '#lib/kit/audio/beds/score';
import type { SoundMood } from '#lib/kit/audio/mixer/mood';
import { warpCues, type Cue, type Direction, type Moments } from './warp';
import { riseCues } from './rise';
import { departCues, passCues, rideCues, type RideMoments } from './train-sound';
import type { Room } from '#lib/kit/audio/mixer/audio-room';
import { BEDS, type BedId } from '#lib/kit/audio/beds/beds';
import { EFFECT_FAMILY, familyParts, type Family } from '#lib/kit/audio/mixer/family';
import { ARRANGEMENT_LEVELS, stepSeconds, type GrooveEvent, type Arrangement } from './groove';
import { Band } from './band';
import { Mixer } from '#lib/kit/audio/mixer/mixer';
import { filterNode, gainNode, pannerNode, Primitives } from './primitives';
import { EFFECTS } from '#lib/kit/audio/effects/effects';

export { DIVE_RUSH, SCAN_PASS } from './primitives';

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
    /** The visor's warning: two rising pings, urgent. */
    | 'warn'
    /** The visor's danger: a hard two-tone siren, down and up. */
    | 'alarm'
    /** Thunder: a crack far off, then a long roll dying away. */
    | 'thunder'
    /** Something in the dark: a long wet breath in, and a run of clicks from its throat. */
    | 'lurk'
    /** The mouth that follows you: a deep wet growl swelling, then its teeth shutting ring by ring. */
    | 'roar'
    /** Something looks round at you: a low drone grinding on a half-step, a shriek of high notes over it, a wash of noise. */
    | 'dread'
    /** One beat of something coming nearer: a deep, dull thump. */
    | 'thump'
    /** Metal knocked over somewhere off: a short scatter of rings. */
    | 'clatter'
    /** Something big going off: the explosion family at its largest. */
    | 'blast'
    /** A signal breaking up: the glitch family. */
    | 'glitch'
    /** `sudo kill`: the glove fires, a bright bolt that cracks. */
    | 'zap'
    /** The glove gathering a shot: a whine climbing as the charge fills. */
    | 'charge'
    /** The charge is full: a bright double chime, and then it fires. */
    | 'charged'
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
    dice?: Draws;
};

/** What a `Voice` fades: the bus its cues play into. */
type VoiceProps = { context: BaseAudioContext; bus: GainNode };

/** A list of cues that has been started: `stop` fades what is left of it. */
class Voice {
    constructor(private readonly props: VoiceProps) {}

    /** Fade what is left of it, quickly, because the trip was cut short. */
    stop = (seconds = 0.25) => {
        const { context, bus } = this.props;
        bus.gain.cancelScheduledValues(context.currentTime);
        bus.gain.setValueAtTime(bus.gain.value, context.currentTime);
        bus.gain.linearRampToValueAtTime(0, context.currentTime + seconds);
    };
}

/** The game's whole sound, synthesised: the bed, the score, the groove and every effect, as one Web Audio graph. */
export class Synth extends Lifecycle {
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
    private readonly prims: Primitives;
    private readonly white: Float32Array;
    private readonly running: AudioScheduledSourceNode[];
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
    private readonly roomVoices: Registry<{ level: GainNode; pan: StereoPannerNode }>;
    /** The room sources whose bed is already built and running. */
    private readonly bedsBuilt: Set<string>;

    private readonly context: BaseAudioContext;
    private readonly dice: Draws;
    private readonly random: () => number;

    constructor(props: SynthProps) {
        super();
        const { context, destination, dice = UNSEEDED } = props;
        this.context = context;
        this.dice = dice;
        this.random = dice.next;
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
        this.tail = this.context.createBuffer(2, Math.floor(this.sampleRate * 4.5), this.sampleRate);
        for (let channel = 0; channel < 2; channel++) {
            const data = this.tail.getChannelData(channel);
            for (let i = 0; i < data.length; i++) data[i] = (this.random() * 2 - 1) * (1 - i / data.length) ** 3;
        }
        this.reverb.buffer = this.tail;
        this.reverb.connect(this.gain(0.32, this.master));
        /** The score's own way into the echo, so that silencing the score silences its echo too. */
        this.scoreWet = this.gain(1, this.reverb);

        this.noiseBuffer = this.context.createBuffer(1, this.sampleRate * 3, this.sampleRate);
        this.white = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < this.white.length; i++) this.white[i] = this.random() * 2 - 1;

        this.prims = new Primitives({
            context: this.context,
            effects: this.effects,
            details: this.details,
            reverb: this.reverb,
            noise: this.noiseBuffer,
            dice: this.dice
        });

        this.running = [];
        /** What is let go when the synth is: whatever is still sounding, and the way out. */
        this.ownSubscriber(() => this.running.forEach((source) => source.stop()));
        this.ownSubscriber(() => this.limiter.disconnect());

        // ── the bed: rain, wind, mains hum ──
        this.rain = this.gain(0.16, this.ambience);
        this.loopNoise(this.filter('highpass', 1400, 0.4, this.filter('lowpass', 6500, 0.3, this.rain)));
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
            const voice = this.oscillator('sawtooth', pitch(note), this.gain(0.05, this.stringTone), i * 5);
            this.wobble(5.1 + i * 0.7, 9, voice.detune);
        });
        this.motors = this.gain(0, this.ambience);
        this.motorTone = this.filter('lowpass', 700, 6, this.motors);
        this.rotors = [93, 94.7].map((hz) => this.oscillator('sawtooth', hz, this.gain(0.18, this.motorTone)));
        this.wobble(23, 0.07, this.motors.gain);
        this.wobble(0.31, 240, this.motorTone.frequency);
        this.whisper = this.gain(0, this.ambience);
        const breath = this.gain(0.5, this.whisper);
        this.loopNoise(this.filter('bandpass', 3100, 5, this.filter('highpass', 1800, 0.7, breath)));
        this.wobble(0.45, 0.35, breath.gain);
        this.wobble(3.7, 380, this.filter('peaking', 2400, 2, breath).frequency);

        // ── the band: the song's instruments, at their own desk ──
        this.mixer = new Mixer({
            context: this.context,
            out: this.master,
            hall: this.reverb,
            dice: this.dice
        });
        this.band = new Band({
            context: this.context,
            mixer: this.mixer,
            noise: this.noiseBuffer,
            dice: this.dice
        });
        this.own(this.mixer);

        // ── a room's own sounds around you: cabinets and rain on the glass (`room.ts`) ──
        this.roomBus = this.gain(1, this.master);
        this.rainPan = this.panner(0, this.roomBus);
        this.roomRain = this.gain(0, this.rainPan);
        // rain on glass: a band of noise with a patter that wanders
        this.patter = this.gain(0.12, this.roomRain);
        this.loopNoise(this.filter('bandpass', 2600, 0.8, this.patter));
        this.wobble(7.3, 0.04, this.patter.gain);
        this.roomVoices = new Registry({ what: 'room voice' });
        this.bedsBuilt = new Set<string>();
    }

    ride = (moments: RideMoments) => this.cued(rideCues(moments), 0.9);

    depart = () => this.cued(departCues(), 0.9);

    passing = (from: number) => this.cued(passCues(from), 0.7);

    /** Ground coming up out of the water, `distance` units off, panned `pan`. */
    rose = (distance: number, rise: number, pan: number) => this.cued(riseCues(distance, rise, pan), 0.8);

    /** A note of a room source's tune: a thin chiptune blip from where it stands. */
    roomNote = (id: string, note: number, at: number) =>
        this.prims.tone({
            at,
            type: 'square',
            from: pitch(note),
            length: 0.09,
            level: 0.08,
            into: this.roomVoice(id).level
        });

    /** 0 silences everything. */
    setVolume = (volume: number) => this.master.gain.setTargetAtTime(volume * 0.9, this.context.currentTime, 0.08);

    private gain = (value: number, to: AudioNode) => gainNode(this.context, value, to);

    private filter = (type: BiquadFilterType, frequency: number, q: number, to: AudioNode) => filterNode(this.context, type, frequency, q, to);

    private panner = (pan: number, to: AudioNode) => pannerNode(this.context, pan, to);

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
        return this.roomVoices.ensure(id, () => {
            const pan = this.panner(0, this.filter('lowpass', 3200, 0.7, this.roomBus));
            return { level: this.gain(0, pan), pan };
        });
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
        for (const { type, hz, level, detune } of spec.tones ?? []) this.oscillator(type, hz, this.gain(level, gate), detune);
    };

    /** One use of a family of big sounds (`family.ts`). */
    private family = (family: Family, size: number, at: number) => {
        for (const part of familyParts(family, size, this.random())) {
            if (part.kind === 'tone') this.prims.tone({ ...part, at: at + part.after, into: this.effects });
            else this.prims.burst({ ...part, band: part.band, at: at + part.after });
        }
    };

    /** Everything muffled, as if under water, while the world is slowed. */
    setSlowed = (slowed: boolean, at = this.context.currentTime) => this.muffle.frequency.setTargetAtTime(slowed ? MUFFLED : OPEN, at, slowed ? 0.12 : 0.05);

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
            if (typeof source.sound === 'object' && 'bed' in source.sound) this.buildBed(source.id, source.sound.bed, voice.level);
            voice.level.gain.setTargetAtTime(source.gain, at, GLIDE);
            voice.pan.pan.setTargetAtTime(source.pan, at, GLIDE);
            heard.add(source.id);
        }
        if (!heard.has('rain')) this.roomRain.gain.setTargetAtTime(0, at, GLIDE);
        for (const [id, voice] of this.roomVoices) if (!heard.has(id)) voice.level.gain.setTargetAtTime(0, at, GLIDE);
    };

    /** A stray sound of the score: a bell, a swell, a clank, a whisper or a low rumble. */
    stray = (event: ScoreEvent, at: number) => this.prims.stray(event, at);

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
                this.prims.tone({
                    ...(rest as Parameters<Primitives['tone']>[0]),
                    at: at + after,
                    into
                });
            else
                this.prims.burst({
                    ...(rest as Parameters<Primitives['burst']>[0]),
                    at: at + after,
                    into
                });
        }
        return new Voice({ context: this.context, bus });
    };

    /** A trip through a door. */
    warp = (direction: Direction, moments: Moments, at = this.context.currentTime) => this.cued(warpCues(direction, moments, this.random), 0.72, at);

    /** `voice` scales the pitch of `blip`; other effects ignore it. */
    play = (effect: Effect, at = this.context.currentTime, voice = 1) => {
        // a big sound is its family's signature, with whatever is its own over it
        const kin = EFFECT_FAMILY[effect];
        if (kin) this.family(kin.family, kin.size, at);
        EFFECTS[effect](this.prims, at, voice);
    };

    /** One sixteenth of the groove's worth of sound, at `at`. */
    grooveStep = (event: GrooveEvent, at: number, step?: number) => this.band.play(event, at, step);

    /** Bring in, thin out or end the groove, and give the eerie score its room. */
    setArrangement = (arrangement: Arrangement, at = this.context.currentTime, instantly = false) => {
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
        this.prims.tone({ at, from: 68, to: 38, length: 0.2, level });
        this.prims.tone({ at: at + 0.2, from: 58, to: 34, length: 0.18, level: level * 0.7 });
    };

    /** A drone's whisper, 0 (none) .. 1 (right beside you). */
    setWhisper = (level: number, at = this.context.currentTime) => this.whisper.gain.setTargetAtTime(level * level * 0.09, at, GLIDE);

    setChord = (index: number, at = this.context.currentTime) => {
        CHORDS[index].forEach((note, i) => this.voices[i].forEach((voice) => voice.frequency.setTargetAtTime(pitch(note), at, 1.6)));
    };

    setMood = ({ tension, closeness }: SoundMood, at = this.context.currentTime) => {
        this.strings.gain.setTargetAtTime(Math.max(0, tension - 0.15) * 0.5, at, GLIDE);
        this.motors.gain.setTargetAtTime(0.05 + closeness * 0.3, at, GLIDE);
        this.padTone.frequency.setTargetAtTime(420 + tension * 900, at, GLIDE);
        this.rotors.forEach((rotor, i) => rotor.frequency.setTargetAtTime(93 + i * 1.7 + closeness * 55, at, GLIDE));
    };
}
