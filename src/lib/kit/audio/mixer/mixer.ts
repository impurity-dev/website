import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
import type { Draws } from '#lib/core/data/rng';
import { STEP } from '#lib/kit/audio/synth/groove';

/** How long the bass, pads and arpeggios take to swell back after a kick. */
const SWELL = 0.22;

export type MixerProps = {
    context: BaseAudioContext;
    out: AudioNode;
    hall: AudioNode;
    dice: Draws;
};

/**
 * The band's desk. Everything the soundtrack plays goes through here, on its way to `out`:
 *
 *   drums ───────────────────────────┐
 *   bass → overdrive ─┐              │
 *   sub ──────────────┤              ├→ tone (brightness) → level → out
 *   pad → chorus ─────┼→ duck (pump) │
 *   arp ──────────────┘              │
 *   lead, air ───────────────────────┤
 *   sends: echo (ping-pong), gate (snare), hall
 *
 * A compressor holds the whole band together on its way out.
 */
export class Mixer extends Lifecycle {
    readonly drums: GainNode;
    /** Overdriven. */
    readonly bass: GainNode;
    /** Clean low end, under the bass. */
    readonly sub: GainNode;
    readonly pad: GainNode;
    readonly arp: GainNode;
    readonly lead: GainNode;
    /** The slow voices: bells, glass, broken. */
    readonly air: GainNode;
    /** Repeats on the dotted eighth, left then right. */
    readonly echo: GainNode;
    /** A short room cut off dead: the snare's. */
    readonly gate: AudioNode;
    /** The way into the synth's great hall. */
    readonly hall: GainNode;
    private readonly out: GainNode;
    private readonly tone: BiquadFilterNode;
    private readonly duck: GainNode;
    private readonly delays: DelayNode[] = [];

    private readonly context: BaseAudioContext;

    constructor(props: MixerProps) {
        super();
        const { context, out, hall, dice } = props;
        this.context = context;
        this.out = this.gain(0, out);
        this.tone = this.filter('lowpass', 16000, 0.7, this.glue(this.out));
        this.hall = this.gain(0, hall);
        this.duck = this.gain(1, this.tone);

        this.drums = this.gain(1.15, this.tone);
        this.sub = this.gain(0.55, this.duck);
        this.bass = this.gain(1.6, this.overdrive(this.gain(0.34, this.duck)));
        this.arp = this.gain(0.26, this.duck);
        this.pad = this.gain(0.15, this.duck);
        this.chorus(this.pad, this.duck);
        this.lead = this.gain(0.24, this.tone);
        this.air = this.gain(0.2, this.tone);

        this.echo = this.pingPong(this.tone);
        this.gate = this.gatedRoom(this.tone, dice.next);
        this.send(this.arp, this.echo, 0.22);
        this.send(this.arp, this.hall, 0.08);
        this.send(this.pad, this.hall, 0.25);
        this.send(this.lead, this.echo, 0.22);
        this.send(this.lead, this.hall, 0.18);
        this.send(this.air, this.echo, 0.35);
        this.send(this.air, this.hall, 0.7);
    }

    /** A kick at `at`: duck everything under it by `depth` (0 to 1), and let it swell back. */
    pump = (at: number, depth: number) => {
        this.duck.gain.setValueAtTime(1 - depth, at);
        this.duck.gain.linearRampToValueAtTime(1, at + SWELL);
    };

    /** How loud the whole band is, echoes and all; and how soon. */
    setLevel = (level: number, at: number, glide: number) => {
        for (const [node, value] of [
            [this.out, level],
            [this.hall, level * 2]
        ] as const)
            if (glide) node.gain.setTargetAtTime(value, at, glide);
            else node.gain.value = value;
    };

    /** How open the sound is: the cut of the filter the whole band goes through. */
    setTone = (hz: number, at: number, glide: number) => {
        if (glide) this.tone.frequency.setTargetAtTime(hz, at, glide);
        else this.tone.frequency.value = hz;
    };

    /** The echoes keep time with a sixteenth lasting `step` seconds. */
    setTempo = (step: number, at: number) => {
        for (const delay of this.delays) delay.delayTime.setValueAtTime(step * 3, at);
    };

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

    private send = (from: AudioNode, to: AudioNode, amount: number) => from.connect(this.gain(amount, to));

    private glue = (to: AudioNode) => {
        const node = this.context.createDynamicsCompressor();
        node.threshold.value = -16;
        node.knee.value = 6;
        node.ratio.value = 4;
        node.attack.value = 0.012;
        node.release.value = 0.12;
        node.connect(to);
        return node;
    };

    /** Soft clipping: warmth at low levels, grit when driven. Returns its input. */
    private overdrive = (to: AudioNode) => {
        const shaper = this.context.createWaveShaper();
        const curve = new Float32Array(1024);
        for (let i = 0; i < curve.length; i++) {
            const x = (i / (curve.length - 1)) * 2 - 1;
            curve[i] = Math.tanh(2 * x) / Math.tanh(2);
        }
        shaper.curve = curve;
        shaper.oversample = '2x';
        shaper.connect(to);
        return shaper;
    };

    /** Two slowly wandering copies of `from`, one to each side, to make it wide. */
    private chorus = (from: AudioNode, to: AudioNode) => {
        for (const [seconds, rate, side] of [
            [0.013, 0.31, -0.8],
            [0.019, 0.23, 0.8]
        ]) {
            const delay = this.context.createDelay(0.05);
            delay.delayTime.value = seconds;
            const lfo = this.context.createOscillator();
            lfo.frequency.value = rate;
            const depth = this.context.createGain();
            depth.gain.value = 0.003;
            depth.connect(delay.delayTime);
            lfo.connect(depth);
            lfo.start();
            this.ownSubscriber(() => lfo.stop());
            from.connect(delay);
            delay.connect(this.panner(side, to));
        }
    };

    private pingPong = (to: AudioNode) => {
        const input = this.context.createGain();
        const left = this.context.createDelay(1);
        const right = this.context.createDelay(1);
        left.delayTime.value = right.delayTime.value = STEP * 3;
        this.delays.push(left, right);
        input.connect(left);
        left.connect(this.panner(-0.7, to));
        left.connect(this.filter('lowpass', 2800, 0.5, right));
        right.connect(this.panner(0.7, to));
        right.connect(this.gain(0.38, left));
        return input;
    };

    private gatedRoom = (to: AudioNode, random: () => number) => {
        const rate = this.context.sampleRate;
        const tail = this.context.createBuffer(2, Math.floor(rate * 0.28), rate);
        for (let channel = 0; channel < 2; channel++) {
            const data = tail.getChannelData(channel);
            const cut = Math.floor(data.length * 0.8);
            for (let i = 0; i < data.length; i++) {
                const shape = i < cut ? 1 - (0.5 * i) / cut : 0.5 * (1 - (i - cut) / (data.length - cut));
                data[i] = (random() * 2 - 1) * shape;
            }
        }
        const room = this.context.createConvolver();
        room.buffer = tail;
        room.connect(this.gain(0.5, to));
        return room;
    };
}
