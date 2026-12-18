/**
 * The train you arrive on, as cues (like `warp.ts`): the roll of it, its motors, the wheels over
 * the rail joints, the brakes screeching as it stops, and the hiss once it stands; and its
 * pulling out. Pure: the synth plays them, so they can be checked without ears.
 */
import type { Cue } from './warp';

/** The ride's moments, seconds from its start: when the brakes go on, and when it stands. */
export type RideMoments = { brake: number; stop: number };

/** Seconds from one pair of wheels over a joint to the next, at speed. */
const JOINTS = 1.15;

/** One bogie over a joint: two knocks, each a click on a thud. */
const clack = (cues: Cue[], at: number, level: number, apart: number) => {
    for (const t of [at, at + apart]) {
        cues.push({
            what: 'burst',
            at: t,
            band: 'bandpass',
            from: 1100,
            q: 2.5,
            length: 0.07,
            level
        });
        cues.push({ what: 'tone', at: t, from: 130, to: 55, length: 0.16, level: level * 0.8 });
    }
};

export const rideCues = ({ brake, stop }: RideMoments): Cue[] => {
    const cues: Cue[] = [];
    const braking = stop - brake;
    // the roll: wheels on rail, and the air past the car, held the whole way and dying as it stops
    for (const [band, from, to, level] of [
        ['lowpass', 520, 190, 0.3],
        ['bandpass', 1500, 600, 0.05]
    ] as const) {
        cues.push({
            what: 'burst',
            at: 0,
            band,
            from,
            length: brake,
            attack: 1.2,
            release: 0.3,
            level
        });
        cues.push({ what: 'burst', at: brake - 0.3, band, from, to, length: braking + 0.3, level });
    }
    // the motors: a steady whine at speed, stepping down as it brakes
    for (const [f, level] of [
        [220, 0.035],
        [331, 0.022]
    ]) {
        cues.push({
            what: 'tone',
            type: 'sawtooth',
            at: 0.4,
            from: f,
            length: brake - 0.4,
            attack: 1.5,
            release: 0.2,
            level
        });
        cues.push({
            what: 'tone',
            type: 'sawtooth',
            at: brake - 0.2,
            from: f,
            to: f * 0.25,
            length: braking,
            level
        });
    }
    // the joints, further apart as it slows
    for (let t = 0.6, gap = JOINTS; t < stop - 0.5; t += gap) {
        clack(cues, t, 0.2, gap * 0.14);
        if (t > brake) gap *= 1.3;
    }
    // the screech: the flanges singing, three tones that will not agree, and the grit under them
    const screech = braking - 0.15;
    for (const [from, to, level, pan] of [
        [2850, 2500, 0.07, -0.4],
        [3170, 2870, 0.05, 0.4],
        [4300, 3900, 0.025, 0]
    ]) {
        cues.push({
            what: 'tone',
            type: 'triangle',
            at: brake,
            from,
            to,
            length: screech,
            attack: 0.5,
            release: 0.18,
            level,
            pan,
            wet: 0.35
        });
    }
    cues.push({
        what: 'burst',
        at: brake,
        band: 'bandpass',
        from: 3300,
        to: 2600,
        q: 18,
        length: screech,
        attack: 0.4,
        release: 0.15,
        level: 0.5,
        wet: 0.3
    });
    // a second, lower voice of the brakes coming in late and held, and sparks of grit as the shoes bite
    cues.push({
        what: 'tone',
        type: 'sawtooth',
        at: brake + braking * 0.25,
        from: 1320,
        to: 880,
        length: braking * 0.7,
        attack: 0.6,
        release: 0.3,
        level: 0.03,
        pan: 0.2,
        wet: 0.4
    });
    for (let t = brake + 0.3; t < stop - 0.3; t += 0.45)
        cues.push({
            what: 'burst',
            at: t,
            band: 'highpass',
            from: 4200,
            length: 0.09,
            level: 0.12
        });
    // it catches and lets go as it grinds down
    for (let t = brake + 0.4; t < stop - 0.4; t += 0.17)
        cues.push({
            what: 'tone',
            at: t,
            type: 'square',
            from: 2650,
            to: 2300,
            length: 0.1,
            level: 0.02
        });
    // standing: the clunk of it settling, and the air let out of the brakes
    cues.push({ what: 'tone', at: stop, from: 90, to: 40, length: 0.35, level: 0.35 });
    cues.push({
        what: 'burst',
        at: stop + 0.12,
        band: 'highpass',
        from: 3000,
        length: 1.4,
        attack: 0.04,
        level: 0.2,
        wet: 0.3
    });
    return cues;
};

/** How long it is heard pulling out. */
export const DEPART_SECONDS = 8;

export const departCues = (): Cue[] => {
    const cues: Cue[] = [];
    // the inverter's climb, a step at a time
    [185, 247, 330, 440].forEach((f, i) =>
        cues.push({
            what: 'tone',
            type: 'sawtooth',
            at: 1.2 + i * 1.1,
            from: f,
            to: f * 1.4,
            length: 1.25,
            attack: 0.1,
            release: 0.15,
            level: 0.035 * (1 - i * 0.15)
        })
    );
    cues.push({
        what: 'burst',
        at: 1.2,
        band: 'lowpass',
        from: 180,
        to: 700,
        length: DEPART_SECONDS - 1.2,
        attack: 2.5,
        level: 0.28
    });
    for (let t = 2.2, gap = 1.5; t < DEPART_SECONDS - 1; t += gap, gap *= 0.75) clack(cues, t, 0.2 * (1 - t / DEPART_SECONDS), gap * 0.14);
    return cues;
};

/** How long a train going by the street is heard. */
export const PASS_SECONDS = 6;

/**
 * A train going by on the line over the street, from the left (-1) or the right (1): its roar
 * swelling and falling away, its wheels over the joints crossing from one side to the other.
 */
export const passCues = (from: number): Cue[] => {
    const cues: Cue[] = [];
    const nearest = PASS_SECONDS * 0.45;
    for (const [band, low, high, level] of [
        ['lowpass', 160, 640, 0.34],
        ['bandpass', 700, 1700, 0.07]
    ] as const) {
        cues.push({
            what: 'burst',
            at: 0,
            band,
            from: low,
            to: high,
            length: nearest,
            attack: nearest * 0.8,
            level
        });
        cues.push({
            what: 'burst',
            at: nearest - 0.2,
            band,
            from: high,
            to: low,
            length: PASS_SECONDS - nearest,
            attack: 0.2,
            release: PASS_SECONDS - nearest - 0.4,
            level
        });
    }
    for (let t = 1.1; t < PASS_SECONDS - 1; t += 0.42) {
        const near = Math.max(0, 1 - Math.abs(t - nearest) / nearest);
        const before = cues.length;
        clack(cues, t, 0.22 * near, 0.11);
        const pan = from * (1 - (2 * t) / PASS_SECONDS) * 0.8;
        for (const cue of cues.slice(before)) cue.pan = pan;
    }
    return cues;
};
