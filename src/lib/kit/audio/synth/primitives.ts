/**
 * The sound a `Synth` is made of: tones, bursts of noise, the scanner's beam and the odd stray
 * sound of the score, each a few Web Audio nodes that play once and are let go. Effects
 * (`effects.ts`) are written in these.
 */
import { pitch, type ScoreEvent } from '#lib/kit/audio/beds/score';

/** Seconds of the dive's rush before its light (`FLASH` in `visit/breakin/dive.ts`). */
export const DIVE_RUSH = 5.5;
/** Seconds of one pass of the identity scanner (`SWEEP_SECONDS` in `kit/identity`). */
export const SCAN_PASS = 1.6;

export const gainNode = (context: BaseAudioContext, value: number, to: AudioNode) => {
    const node = context.createGain();
    node.gain.value = value;
    node.connect(to);
    return node;
};

export const filterNode = (context: BaseAudioContext, type: BiquadFilterType, frequency: number, q: number, to: AudioNode) => {
    const node = context.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = q;
    node.connect(to);
    return node;
};

export const pannerNode = (context: BaseAudioContext, pan: number, to: AudioNode) => {
    const node = context.createStereoPanner();
    node.pan.value = pan;
    node.connect(to);
    return node;
};

export type PrimitivesProps = {
    context: BaseAudioContext;
    /** Where one-off sounds go unless they say otherwise. */
    effects: AudioNode;
    /** Where the score's strays go: picked out against the bed. */
    details: AudioNode;
    /** The great hall: what `wet` sends into. */
    reverb: AudioNode;
    /** Looping white noise. */
    noise: AudioBuffer;
    random: () => number;
};

export class Primitives {
    constructor(private readonly props: PrimitivesProps) {}

    /** A number from the seeded random: effects draw on it so a test hears the same thing twice. */
    readonly random = () => this.props.random();

    /** A tone with a quick rise and an exponential fall, optionally sliding in pitch. */
    readonly tone = (o: {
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
        const { at, type = 'sine', from, to, length, level, attack = 0.005, into = this.props.effects } = o;
        const envelope = this.props.context.createGain();
        envelope.gain.setValueAtTime(0.0001, at);
        envelope.gain.exponentialRampToValueAtTime(level, at + attack);
        if (o.release) envelope.gain.setValueAtTime(level, at + length - o.release);
        envelope.gain.exponentialRampToValueAtTime(0.0001, at + length);
        envelope.connect(into);
        if (o.wet) envelope.connect(gainNode(this.props.context, o.wet, this.props.reverb));
        const source = this.props.context.createOscillator();
        source.type = type;
        source.frequency.setValueAtTime(from, at);
        if (to) source.frequency.exponentialRampToValueAtTime(to, at + length);
        source.connect(envelope);
        source.start(at);
        source.stop(at + length + 0.05);
    };

    /** A shaped burst of noise through a filter that may sweep. */
    readonly burst = (o: {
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
        const { at, band, from, to, q = 1, length, level, attack = 0.005, into = this.props.effects } = o;
        const envelope = this.props.context.createGain();
        envelope.gain.setValueAtTime(0.0001, at);
        envelope.gain.exponentialRampToValueAtTime(level, at + attack);
        if (o.release) envelope.gain.setValueAtTime(level, at + length - o.release);
        envelope.gain.exponentialRampToValueAtTime(0.0001, at + length);
        envelope.connect(into);
        if (o.wet) envelope.connect(gainNode(this.props.context, o.wet, this.props.reverb));
        const shape = filterNode(this.props.context, band, from, q, envelope);
        shape.frequency.setValueAtTime(from, at);
        if (to) shape.frequency.exponentialRampToValueAtTime(to, at + length);
        const source = this.props.context.createBufferSource();
        source.buffer = this.props.noise;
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
    readonly laser = (at: number) => {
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

        const envelope = this.props.context.createGain();
        envelope.gain.setValueAtTime(0.0001, at);
        envelope.gain.exponentialRampToValueAtTime(1, at + 0.03);
        envelope.gain.exponentialRampToValueAtTime(0.6, at + 0.25);
        envelope.gain.setValueAtTime(0.6, at + length - 0.2);
        envelope.gain.exponentialRampToValueAtTime(0.0001, at + length);
        envelope.connect(this.props.effects);
        envelope.connect(gainNode(this.props.context, 0.5, this.props.reverb));

        // the hologram's flicker: a fast tremolo on everything
        const flicker = this.props.context.createGain();
        flicker.gain.value = 0.8;
        flicker.connect(envelope);
        const tremolo = this.props.context.createOscillator();
        tremolo.frequency.value = 17;
        const sway = this.props.context.createGain();
        sway.gain.value = 0.2;
        tremolo.connect(sway);
        sway.connect(flicker.gain);

        // the buzz of the beam through a resonant filter that opens as it crosses
        const tone = filterNode(this.props.context, 'lowpass', 600, 9, flicker);
        tone.frequency.setValueCurveAtTime(path(380, 1400), at, length);

        const sources: AudioScheduledSourceNode[] = [tremolo];
        // a detuned pair of saws beating against each other, and a sine under them
        const voices: [OscillatorType, number, number][] = [
            ['sawtooth', 1, 0.06],
            ['sawtooth', 1.012, 0.06],
            ['sine', 0.5, 0.16]
        ];
        for (const [type, ratio, level] of voices) {
            const voice = this.props.context.createOscillator();
            voice.type = type;
            voice.frequency.setValueCurveAtTime(path(110 * ratio, 165 * ratio), at, length);
            voice.connect(gainNode(this.props.context, level, tone));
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
            const side = pannerNode(this.props.context, event.pan, this.props.details);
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
                    into: this.props.details,
                    wet: 0.8
                });
            }
        } else if (event.kind === 'clank') {
            const side = pannerNode(this.props.context, event.pan, this.props.details);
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
            const side = pannerNode(this.props.context, event.pan, this.props.details);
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
                into: this.props.details,
                wet: 0.6
            });
        }
    };
}
