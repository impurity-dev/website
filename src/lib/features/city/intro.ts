import type { WatcherSnapshot } from '$lib/features/watcher';
import { clamp01, type Pose } from '$lib/engine/cameras/director';
import { EYE_HEIGHT, landmark } from './nav';
import { lerp3 } from '$lib/engine/voxels/shapes';

/**
 * The arrival: four shots that bring you into the hub.
 *   dark   — rain; lightning picks out a silhouette
 *   skim   — low over the sea, past the city building and unbuilding itself
 *   loom   — the tower, eye shut; it opens, searches and turns on you
 *   settle — you duck behind a wave, it loses you, and the portals light one by one
 */
export const INTRO = {
	duration: 13,
	/** Reduced motion: just a short fade into the hub. */
	reducedDuration: 1.6,
	cuts: [2.8, 5.6],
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

export type IntroStage = {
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
	return { position: [at[0], at[1] + EYE_HEIGHT, at[2]], target: look };
};

const smooth = (a: number, b: number, x: number) => {
	const t = clamp01((x - a) / (b - a));
	return t * t * (3 - 2 * t);
};

const move = (from: Pose, to: Pose, t: number): Pose => ({
	position: lerp3(from.position, to.position, t),
	target: lerp3(from.target, to.target, t)
});

type Shot = { from: number; to: number; start: Pose; end: Pose };

const SHOTS: readonly Shot[] = [
	{
		from: 0,
		to: INTRO.cuts[0],
		start: { position: [-1040, 40, 430], target: [-200, 210, 176] },
		end: { position: [-900, 34, 380], target: [-200, 190, 176] }
	},
	{
		from: INTRO.cuts[0],
		to: INTRO.cuts[1],
		start: { position: [-700, 20, 440], target: [-520, 40, 200] },
		end: { position: [-780, 14, 160], target: [-560, 50, 60] }
	},
	{
		from: INTRO.cuts[1],
		to: INTRO.duck,
		start: { position: [-720, 14, -70], target: [-200, 250, 176] },
		end: { position: [-690, 16, -90], target: [-200, 280, 176] }
	}
];

/** Down among the waves, where it cannot see you. */
const HIDING: Pose = { position: [-684, 10, -88], target: [-200, 160, 176] };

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
	const shot = SHOTS.find((s) => t < s.to);
	if (shot)
		return move(
			shot.start,
			shot.end,
			smooth(shot.from, shot.to, t) * 0.5 + clamp01((t - shot.from) / (shot.to - shot.from)) * 0.5
		);
	const dropped = move(SHOTS[2].end, HIDING, smooth(INTRO.duck, INTRO.duck + 0.45, t));
	return move(dropped, home(), smooth(INTRO.duck + 0.6, INTRO.duration - 0.3, t));
};

const veilAt = (t: number) => {
	// out of the dark
	const dawn = 0.86 * (1 - smooth(1.2, 2.5, t)) + 0.14 * (1 - smooth(0, 0.6, t));
	// each cut dips through black
	const cuts = Math.max(...INTRO.cuts.map((cut) => 1 - smooth(0, 0.28, Math.abs(t - cut))));
	// the wave closes over you
	const wave =
		0.93 *
		smooth(INTRO.duck - 0.1, INTRO.duck + 0.3, t) *
		(1 - smooth(INTRO.duck + 0.7, INTRO.duck + 1.4, t));
	return clamp01(Math.max(dawn, cuts, wave));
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
