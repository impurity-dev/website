/**
 * The instruments: each `GrooveEvent` of the song (`groove.ts`) made from oscillators and noise
 * and played into the desk (`mixer.ts`).
 */
import type { Draws } from '#lib/core/data/rng';
import { STEP, STEPS_PER_BAR, type GrooveEvent } from './groove';
import type { Mixer } from '#lib/kit/audio/mixer/mixer';
import { pitch } from '#lib/kit/audio/beds/score';

/** A note's shape: up in `attack`, down towards `sustain`, away in `release` after `length`. */
type Shape = {
    at: number;
    length: number;
    level: number;
    attack?: number;
    decay?: number;
    sustain?: number;
    release?: number;
};

type Kind<K extends GrooveEvent['kind']> = Extract<GrooveEvent, { kind: K }>;

const detuned = (hz: number, cents: number) => hz * 2 ** (cents / 1200);

export type BandProps = {
    context: BaseAudioContext;
    mixer: Mixer;
    noise: AudioBuffer;
    dice: Draws;
};

export class Band {
    /** Seconds a sixteenth lasts, at the pace of what is playing. */
    private step = STEP;

    private readonly context: BaseAudioContext;
    private readonly mixer: Mixer;
    private readonly noise: AudioBuffer;
    private readonly random: () => number;

    constructor(props: BandProps) {
        const { context, mixer, noise, dice } = props;
        this.context = context;
        this.mixer = mixer;
        this.noise = noise;
        this.random = dice.next;
    }

    play = (event: GrooveEvent, at: number, step = STEP) => {
        this.step = step;
        switch (event.kind) {
            case 'kick':
                return this.kick(at, event.level ?? 1);
            case 'choir':
                return this.choir(at, event);
            case 'drone':
                return this.drone(at, event);
            case 'swell':
                return this.swell(at, event);
            case 'shriek':
                return this.shriek(at, event);
            case 'scrape':
                return this.scrape(at, event.note);
            case 'snare':
                return this.snare(at, event.level ?? 1);
            case 'clap':
                return this.clap(at);
            case 'hat':
                return this.hat(at, event);
            case 'tom':
                return this.tom(at, event.note);
            case 'crash':
                return this.crash(at);
            case 'impact':
                return this.impact(at);
            case 'riser':
                return this.riser(at, event.steps * step);
            case 'bass':
                return this.bass(at, event);
            case 'lead':
                return this.lead(at, event);
            case 'arp':
                return this.arp(at, event);
            case 'pluck':
                return this.pluck(at, event.note);
            case 'ghost':
                return this.ghost(at, event.note);
            case 'pad':
                return this.pad(at, event);
        }
    };

    // ── the parts every instrument is made of ──
    private envelope = ({ at, length, level, attack = 0.005, decay = 0.1, sustain = 1, release = 0.05 }: Shape, into: AudioNode) => {
        const node = this.context.createGain();
        node.gain.setValueAtTime(0, at);
        node.gain.linearRampToValueAtTime(level, at + attack);
        node.gain.setTargetAtTime(level * sustain, at + attack, decay);
        node.gain.setTargetAtTime(0, at + Math.max(length, attack), release / 3);
        node.connect(into);
        return node;
    };

    /** An oscillator sounding for one note, optionally sliding from `from` to `to`. */
    private voice = (type: OscillatorType, from: number, into: AudioNode, at: number, stop: number, to?: number, slide = stop - at) => {
        const node = this.context.createOscillator();
        node.type = type;
        node.frequency.setValueAtTime(from, at);
        if (to) node.frequency.exponentialRampToValueAtTime(to, at + slide);
        node.connect(into);
        node.start(at);
        node.stop(stop);
        return node;
    };

    /** A lowpass that opens to `peak` as the note starts and closes towards `floor`. */
    private sweep = (at: number, peak: number, floor: number, seconds: number, q: number, into: AudioNode) => {
        const node = this.context.createBiquadFilter();
        node.type = 'lowpass';
        node.Q.value = q;
        node.frequency.setValueAtTime(peak, at);
        node.frequency.setTargetAtTime(floor, at, seconds / 3);
        node.connect(into);
        return node;
    };

    private hiss = (at: number, stop: number, type: BiquadFilterType, from: number, into: AudioNode, to?: number, q = 0.8) => {
        const shape = this.context.createBiquadFilter();
        shape.type = type;
        shape.Q.value = q;
        shape.frequency.setValueAtTime(from, at);
        if (to) shape.frequency.exponentialRampToValueAtTime(to, stop);
        shape.connect(into);
        const source = this.context.createBufferSource();
        source.buffer = this.noise;
        source.loop = true;
        source.connect(shape);
        source.start(at, this.random() * 2);
        source.stop(stop);
    };

    private panned = (pan: number, into: AudioNode) => {
        const node = this.context.createStereoPanner();
        node.pan.value = pan;
        node.connect(into);
        return node;
    };

    private also = (node: AudioNode, bus: AudioNode, amount: number) => {
        const send = this.context.createGain();
        send.gain.value = amount;
        send.connect(bus);
        node.connect(send);
    };

    // ── drums ──
    private kick = (at: number, level: number) => {
        const body = this.envelope({ at, length: 0.2, level, attack: 0.002, decay: 0.12, sustain: 0.25, release: 0.09 }, this.mixer.drums);
        this.voice('sine', 175, body, at, at + 0.4, 46, 0.085);
        // the beater, so that it is heard on small speakers too
        const click = this.envelope({ at, length: 0.012, level: 0.4 * level }, this.mixer.drums);
        this.hiss(at, at + 0.05, 'highpass', 2500, click);
        this.mixer.pump(at, 0.75 * level);
    };

    private snare = (at: number, level: number) => {
        const rattle = this.envelope({ at, length: 0.13, level: 0.42 * level, decay: 0.06, sustain: 0.3, release: 0.08 }, this.mixer.drums);
        this.also(rattle, this.mixer.gate, 1.1);
        this.hiss(at, at + 0.3, 'bandpass', 1900, rattle, undefined, 0.6);
        const skin = this.envelope({ at, length: 0.08, level: 0.4 * level, release: 0.08 }, this.mixer.drums);
        this.also(skin, this.mixer.gate, 0.5);
        this.voice('triangle', 220, skin, at, at + 0.2, 150, 0.09);
    };

    /** Three hands not quite together. */
    private clap = (at: number) => {
        for (const [i, after] of [0, 0.012, 0.026].entries()) {
            const hand = this.envelope({ at: at + after, length: i === 2 ? 0.07 : 0.008, level: 0.22, release: 0.04 }, this.mixer.drums);
            this.also(hand, this.mixer.gate, 0.9);
            this.hiss(at + after, at + after + 0.15, 'bandpass', 1250, hand, undefined, 1.4);
        }
    };

    private hat = (at: number, { open, level }: Kind<'hat'>) => {
        const length = open ? 0.17 : 0.025;
        const ring = this.envelope({ at, length, level: 0.17 * level, attack: 0.001, release: open ? 0.08 : 0.03 }, this.panned(open ? -0.2 : 0.25, this.mixer.drums));
        this.hiss(at, at + length + 0.15, 'highpass', 8200, ring);
    };

    private tom = (at: number, note: number) => {
        const skin = this.envelope({ at, length: 0.16, level: 0.5, decay: 0.1, sustain: 0.3, release: 0.12 }, this.panned((note - 48) / 12, this.mixer.drums));
        this.also(skin, this.mixer.gate, 0.7);
        this.voice('sine', pitch(note) * 1.6, skin, at, at + 0.35, pitch(note), 0.08);
    };

    private crash = (at: number) => {
        const wash = this.envelope({ at, length: 0.1, level: 0.22, decay: 0.05, sustain: 0.7, release: 1.8 }, this.mixer.drums);
        this.also(wash, this.mixer.hall, 0.6);
        this.hiss(at, at + 2.6, 'highpass', 4200, wash);
    };

    /** Something very large landing: a falling sub under a crash. */
    private impact = (at: number) => {
        const boom = this.envelope({ at, length: 0.3, level: 0.9, decay: 0.2, sustain: 0.5, release: 1.4 }, this.mixer.drums);
        this.also(boom, this.mixer.hall, 0.5);
        this.voice('sine', 90, boom, at, at + 2.2, 28, 1.2);
        this.crash(at);
    };

    /** Noise and a tone climbing for `seconds`, into whatever comes next. */
    private riser = (at: number, seconds: number) => {
        const air = this.envelope({ at, length: seconds, level: 0.16, attack: seconds, release: 0.05 }, this.mixer.lead);
        this.hiss(at, at + seconds + 0.1, 'bandpass', 400, air, 7000, 2);
        const climb = this.envelope({ at, length: seconds, level: 0.07, attack: seconds, release: 0.05 }, this.mixer.lead);
        this.voice('sawtooth', 110, climb, at, at + seconds + 0.1, 880, seconds);
    };

    // ── the tuned ──
    private bass = (at: number, { note, accent, steps, chip, reese }: Kind<'bass'>) => {
        const length = this.step * (steps ?? 0.8);
        const hz = pitch(note);
        const level = (accent ? 0.8 : 0.55) * (chip ? 0.55 : 1);
        const stop = at + length + 0.2;
        const body = this.envelope({ at, length, level, release: 0.06 }, this.mixer.bass);
        if (reese !== undefined) {
            // two saws far apart beat against each other, the filter closing on every note
            const cut = this.sweep(at, 900 + reese * 900, 160, 0.3, 4 + reese * 4, body);
            this.voice('sawtooth', detuned(hz, -14), cut, at, stop);
            this.voice('sawtooth', detuned(hz, 14), cut, at, stop);
        } else {
            const cut = this.sweep(at, accent ? 1900 : 1100, 220, 0.2, 7, body);
            this.voice(chip ? 'square' : 'sawtooth', detuned(hz, -6), cut, at, stop);
            this.voice('square', detuned(hz, 7), cut, at, stop);
        }
        const low = this.envelope({ at, length, level: level * 0.7, release: 0.06 }, this.mixer.sub);
        this.voice('sine', hz, low, at, stop);
    };

    private arp = (at: number, { note, level = 1, bright = 1 }: Kind<'arp'>) => {
        const hz = pitch(note);
        const body = this.envelope(
            {
                at,
                length: this.step * 1.4,
                level: 0.55 * level,
                decay: 0.09,
                sustain: 0.25,
                release: 0.12
            },
            this.panned(note % 2 ? 0.35 : -0.35, this.mixer.arp)
        );
        const cut = this.sweep(at, 5200 * bright, 600 * bright, 0.18, 5, body);
        this.voice('sawtooth', detuned(hz, -8), cut, at, at + 0.5);
        this.voice('square', detuned(hz, 8), cut, at, at + 0.5);
    };

    private pluck = (at: number, note: number) => {
        const hz = pitch(note);
        const body = this.envelope({ at, length: 0.1, level: 0.38, decay: 0.05, sustain: 0.3, release: 0.1 }, this.panned(note % 2 ? 0.3 : -0.3, this.mixer.arp));
        const cut = this.sweep(at, 6000, 1600, 0.12, 1, body);
        this.voice('square', hz, cut, at, at + 0.3);
        this.voice('sine', hz * 2, cut, at, at + 0.3);
    };

    private ghost = (at: number, note: number) => {
        const body = this.envelope({ at, length: this.step * 3, level: 0.16, attack: 0.08, release: 0.2 }, this.mixer.air);
        this.voice('sine', pitch(note), body, at, at + this.step * 3 + 0.4);
    };

    /** Long and wide: three saws a note, swelling in and dying away across its bars. */
    private pad = (at: number, { notes, bars = 1, bright = 1 }: Kind<'pad'>) => {
        const length = this.step * STEPS_PER_BAR * bars;
        const release = 0.18 * bars;
        const stop = at + length + release * 2;
        const body = this.envelope({ at, length, level: 0.2, attack: 0.08 * bars, release }, this.mixer.pad);
        // the filter breathes open over the chord
        const cut = this.context.createBiquadFilter();
        cut.type = 'lowpass';
        cut.Q.value = 1.5;
        cut.frequency.setValueAtTime(500 * bright, at);
        cut.frequency.linearRampToValueAtTime(2400 * bright, at + length * 0.7);
        cut.frequency.linearRampToValueAtTime(900 * bright, at + length);
        cut.connect(body);
        for (const note of notes) for (const cents of [-9, 0, 8]) this.voice('sawtooth', detuned(pitch(note), cents), cut, at, stop);
    };

    private lead = (at: number, { voice, note, steps, octave }: Kind<'lead'>) => {
        const hz = pitch(note);
        const held = this.step * steps;
        if (voice === 'saw') this.sawLead(at, hz, held, octave);
        else if (voice === 'chip') {
            const body = this.envelope({ at, length: held * 0.85, level: 0.42, decay: 0.12, sustain: 0.6 }, this.mixer.lead);
            this.voice('square', hz, body, at, at + held + 0.2);
        } else if (voice === 'bell') this.bell(at, hz, held);
        else if (voice === 'glass')
            // two sines a hair apart, beating against each other
            for (const cents of [-9, 9]) {
                const body = this.envelope({ at, length: held, level: 0.42, attack: 0.2, release: held * 0.4 }, this.panned(cents / 15, this.mixer.air));
                this.voice('sine', detuned(hz, cents), body, at, at + held * 1.8);
                this.voice('sine', detuned(hz * 3, cents), this.quiet(0.08, body), at, at + held * 1.8);
            }
        else this.box(at, hz);
    };

    /** A music box that has been left out: each tooth a little off, ringing long. */
    private box = (at: number, hz: number) => {
        const off = detuned(hz, (this.random() - 0.5) * 45);
        const body = this.envelope(
            {
                at,
                length: 0.02,
                level: 0.5,
                attack: 0.002,
                decay: 0.02,
                sustain: 0.8,
                release: 2.4
            },
            this.panned((this.random() - 0.5) * 0.8, this.mixer.air)
        );
        this.voice('sine', off, body, at, at + 3, detuned(off, -30));
        this.voice('sine', off * 4.07, this.quiet(0.12, body), at, at + 3);
    };

    // ── the horror ──
    /** Saws through the two bands of an open vowel, one voice at each note. */
    private choir = (at: number, { notes, steps }: Kind<'choir'>) => {
        const length = this.step * steps;
        const stop = at + length + 1.5;
        for (const [i, note] of notes.entries()) {
            const body = this.envelope({ at, length, level: 0.5, attack: length * 0.4, release: 1.2 }, this.panned(i - 1, this.mixer.air));
            const mouth = [
                [650, 9],
                [1080, 11]
            ].map(([hz, q]) => {
                const band = this.context.createBiquadFilter();
                band.type = 'bandpass';
                band.frequency.value = hz;
                band.Q.value = q;
                band.connect(body);
                return band;
            });
            const waver = this.context.createGain();
            waver.gain.value = 14;
            this.voice('sine', 4.2 + i * 0.6, waver, at, stop);
            for (const cents of [-8, 8]) {
                const throat = this.voice('sawtooth', detuned(pitch(note), cents), mouth[0], at, stop);
                throat.connect(mouth[1]);
                waver.connect(throat.detune);
            }
        }
    };

    private drone = (at: number, { note, steps }: Kind<'drone'>) => {
        const length = this.step * steps;
        const stop = at + length + 1;
        const body = this.envelope({ at, length, level: 0.5, attack: 1, release: 0.8 }, this.mixer.sub);
        const hz = pitch(note);
        for (const from of [hz, hz + 0.6]) this.voice('sine', from, body, at, stop);
        // an octave and a tritone up, barely there
        this.voice('triangle', detuned(hz * 2, 600), this.quiet(0.12, body), at, stop);
    };

    private swell = (at: number, { note, steps }: Kind<'swell'>) => {
        const length = this.step * steps;
        const body = this.envelope({ at, length, level: 0.3, attack: length, release: 0.02 }, this.mixer.air);
        const cut = this.context.createBiquadFilter();
        cut.type = 'lowpass';
        cut.frequency.setValueAtTime(200, at);
        cut.frequency.exponentialRampToValueAtTime(5000, at + length);
        cut.connect(body);
        for (const over of [0, 1, 6]) this.voice('sawtooth', pitch(note + over), cut, at, at + length + 0.1);
        this.hiss(at, at + length + 0.1, 'bandpass', 300, body, 4000, 3);
    };

    private shriek = (at: number, { note, steps }: Kind<'shriek'>) => {
        const length = this.step * steps;
        const stop = at + length + 0.8;
        const body = this.envelope({ at, length, level: 0.09, attack: length * 0.7, release: 0.6 }, this.mixer.air);
        const tremble = this.context.createGain();
        tremble.gain.value = 0.6;
        tremble.connect(body);
        const bow = this.context.createGain();
        bow.gain.value = 0.4;
        bow.connect(tremble.gain);
        this.voice('sine', 11, bow, at, stop);
        for (const over of [0, 1]) this.voice('sawtooth', pitch(note + over), this.panned(over ? 0.6 : -0.6, tremble), at, stop, pitch(note + over + (over ? -1 : 2)));
    };

    private scrape = (at: number, note: number) => {
        const hz = pitch(note);
        const body = this.envelope({ at, length: 1.2, level: 0.18, attack: 0.5, release: 1.5 }, this.panned(this.random() < 0.5 ? -0.8 : 0.8, this.mixer.air));
        const carrier = this.voice('sine', hz, body, at, at + 3.5, hz * 0.7);
        const index = this.context.createGain();
        index.gain.setValueAtTime(hz * 4, at);
        index.gain.linearRampToValueAtTime(hz, at + 2.5);
        index.connect(carrier.frequency);
        this.voice('sine', hz * 1.414, index, at, at + 3.5, hz);
    };

    private quiet = (amount: number, into: AudioNode) => {
        const node = this.context.createGain();
        node.gain.value = amount;
        node.connect(into);
        return node;
    };

    /** The soaring lead: detuned saws and a square an octave down, with a vibrato that blooms. */
    private sawLead = (at: number, hz: number, held: number, octave = false) => {
        const stop = at + held + 0.5;
        const body = this.envelope(
            {
                at,
                length: held * 0.95,
                level: 0.34,
                attack: 0.025,
                decay: 0.2,
                sustain: 0.75,
                release: 0.2
            },
            this.mixer.lead
        );
        const cut = this.sweep(at, 6200, 2200, 0.5, 3, body);
        const vibrato = this.context.createGain();
        vibrato.gain.setValueAtTime(0, at);
        vibrato.gain.setValueAtTime(0, at + 0.18);
        vibrato.gain.linearRampToValueAtTime(10, at + 0.5);
        this.voice('sine', 5.4, vibrato, at, stop);
        const voices: [OscillatorType, number, AudioNode][] = [
            ['sawtooth', detuned(hz, -11), cut],
            ['sawtooth', detuned(hz, 11), cut],
            ['square', hz / 2, this.quiet(0.4, cut)]
        ];
        if (octave) voices.push(['sawtooth', hz * 2, this.quiet(0.3, cut)]);
        for (const [type, from, into] of voices) {
            const node = this.voice(type, from, into, at, stop);
            vibrato.connect(node.detune);
        }
    };

    /** Struck metal by frequency modulation: bright at the strike, pure as it rings. */
    private bell = (at: number, hz: number, held: number) => {
        const ring = held * 1.5;
        const body = this.envelope({ at, length: 0.05, level: 0.7, decay: 0.05, sustain: 0.8, release: ring }, this.mixer.air);
        const carrier = this.voice('sine', hz, body, at, at + ring + 0.6);
        const index = this.context.createGain();
        index.gain.setValueAtTime(hz * 1.6, at);
        index.gain.setTargetAtTime(hz * 0.1, at, 0.18);
        index.connect(carrier.frequency);
        this.voice('sine', hz * 3.5, index, at, at + ring + 0.6);
        const under = this.envelope({ at, length: held, level: 0.3, release: 0.3 }, this.mixer.air);
        this.voice('triangle', hz / 2, under, at, at + held + 0.6);
    };
}
