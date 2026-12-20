import type { WatcherSnapshot } from '#lib/kit/watcher';
import type { Pose } from '#lib/engine/cameras/director';
import { clamp01, smoothstep as smooth } from '#lib/engine/math/ease';
import { level } from '#lib/engine/cameras/head';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { EYE_HEIGHT, GROUND, landmark } from '#lib/visit/city/metropolis/nav/nav';
import { lerp3 } from '#lib/engine/voxels/shapes';

/**
 * The arrival, seen through your own eyes: one walk in over the water, with no cut in it.
 *   dark   — rain; lightning picks out the city ahead
 *   skim   — you wade in, and look about at it building and unbuilding itself
 *   loom   — the tower, eye shut; you look up, it opens, searches and turns on you
 *   settle — you duck behind a wave, it loses you, and the portals light one by one
 */
export const INTRO = {
    duration: 13,
    /** Reduced motion: just a short fade into the hub. */
    reducedDuration: 1.6,
    beats: [2.8, 5.6],
    eyeOpens: 7,
    eyeFinds: [8.1, 8.8],
    eyeLoses: 9.4,
    /** When you drop out of its sight behind a wave. */
    duck: 9.5,
    firstPortal: 10.4,
    portalEvery: 0.36,
    strikes: [0.8, 2.1, 6.9]
} as const;

export const PORTAL_COUNT = 5;

type IntroStage = {
    /** The tower's eye. */
    lid: number;
    stare: number;
    /** How many portals have lit, in order. */
    portals: number;
    /** The portal flaring as it lights. */
    flare: number | undefined;
};

export type IntroFrame = {
    pose: Pose;
    /** Opacity of the black veil over the world, 0..1. */
    veil: number;
    caption: string;
    stage: IntroStage;
    /** What the eye is doing, for its search beam. */
    watching: 'searching' | 'locked' | undefined;
    done: boolean;
};

/** Where the arrival ends: through the visitor's own eyes, standing at the harbour. */
const home = (): Pose => {
    const { at, look } = landmark('plaza:harbour');
    return level([at[0], at[1] + EYE_HEIGHT, at[2]], look);
};

/** Where the head is at a moment: its feet over the water, and what it is turned to. */
type Mark = { at: number; position: Vec3Tuple; target: Vec3Tuple };

/** The height of the eyes over open water, and ducked down among the waves. */
const EYES = GROUND + EYE_HEIGHT;
const DUCKED = 9;
/** The tower's eye, and the length of a stride's rise and fall. */
const EYE_UP: Vec3Tuple = [-200, 270, 176];
const BOB = { rise: 0.22, every: 0.55 } as const;

const walk = (): Mark[] => {
    const end = home();
    return [
        { at: 0, position: [-860, EYES, 190], target: [-260, 120, 130] },
        { at: INTRO.beats[0], position: [-818, EYES, 118], target: [-300, 90, 40] },
        // a look to the side, at the city going up and coming down
        { at: INTRO.beats[1], position: [-770, EYES, 34], target: [-520, 60, 200] },
        { at: INTRO.eyeOpens, position: [-732, EYES, -44], target: EYE_UP },
        { at: INTRO.duck, position: [-716, EYES, -68], target: EYE_UP },
        { at: INTRO.duck + 0.45, position: [-712, DUCKED, -72], target: [-200, 150, 176] },
        { at: INTRO.duck + 1.1, position: [-708, DUCKED, -72], target: [-200, 150, 176] },
        { at: INTRO.duration - 0.2, position: end.position, target: end.target }
    ];
};

const CAPTIONS: readonly [number, string][] = [
    [0.5, 'uplink established'],
    [3.1, 'the city is never finished'],
    [5.9, 'everything routes through here'],
    [INTRO.eyeOpens, 'it is waking'],
    [8.2, 'do not let it see you'],
    [10.1, 'it lost you'],
    [12.2, '']
];

const cameraAt = (t: number): Pose => {
    const marks = walk();
    const next = marks.findIndex((m) => t < m.at);
    if (next < 0) return home();
    const [from, to] = [marks[Math.max(0, next - 1)], marks[next]];
    const k = smooth(from.at, to.at, t);
    const position = lerp3(from.position, to.position, k);
    // the rise and fall of walking, gone while still or down in the water
    const going = Math.hypot(...to.position.map((v, i) => v - from.position[i])) > 6;
    const bob = going ? Math.sin((t / BOB.every) * Math.PI * 2) * BOB.rise * Math.sin(Math.PI * k) : 0;
    return {
        position: [position[0], position[1] + bob, position[2]],
        target: lerp3(from.target, to.target, k)
    };
};

const veilAt = (t: number) => {
    // out of the dark
    const dawn = 0.86 * (1 - smooth(1.2, 2.5, t)) + 0.14 * (1 - smooth(0, 0.6, t));
    // the wave closes over you
    const wave = 0.93 * smooth(INTRO.duck - 0.1, INTRO.duck + 0.3, t) * (1 - smooth(INTRO.duck + 0.7, INTRO.duck + 1.4, t));
    return clamp01(Math.max(dawn, wave));
};

const stageAt = (t: number): IntroStage => {
    const [finds, holds] = INTRO.eyeFinds;
    const lit = Math.floor((t - INTRO.firstPortal) / INTRO.portalEvery) + 1;
    const portals = Math.max(0, Math.min(PORTAL_COUNT, lit));
    const sinceLit = t - (INTRO.firstPortal + (portals - 1) * INTRO.portalEvery);
    return {
        lid: smooth(INTRO.eyeOpens, INTRO.eyeOpens + 0.9, t),
        stare: smooth(finds, finds + 0.25, t) * (1 - smooth(holds, INTRO.eyeLoses, t)),
        portals,
        flare: portals > 0 && sinceLit < 0.3 ? portals - 1 : undefined
    };
};

const watchingAt = (t: number): IntroFrame['watching'] => {
    const [finds, holds] = INTRO.eyeFinds;
    if (t >= finds && t < holds) return 'locked';
    return t >= INTRO.eyeOpens + 0.5 && t < INTRO.duck + 0.8 ? 'searching' : undefined;
};

/** The camera, veil and world state `t` seconds into the arrival. */
export const sampleIntro = (t: number, reduced = false): IntroFrame => {
    if (reduced) {
        return {
            pose: home(),
            veil: 1 - smooth(0, INTRO.reducedDuration, t),
            caption: 'uplink established',
            stage: { lid: 1, stare: 0, portals: PORTAL_COUNT, flare: undefined },
            watching: undefined,
            done: t >= INTRO.reducedDuration
        };
    }
    return {
        pose: cameraAt(t),
        veil: veilAt(t),
        caption: CAPTIONS.findLast(([at]) => t >= at)?.[1] ?? '',
        stage: stageAt(t),
        watching: watchingAt(t),
        done: t >= INTRO.duration
    };
};

/** The Watcher as the eye renderer needs it during the arrival. */
export const introSnapshot = (watching: IntroFrame['watching']): WatcherSnapshot => ({
    phase: watching ?? 'dormant',
    kind: 'idle',
    appearance: 0,
    integrity: 100,
    encounter: undefined,
    traced: false,
    ghost: false
});
