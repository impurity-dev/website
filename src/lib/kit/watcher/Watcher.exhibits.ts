/** The Watcher alone: its eye in each mood, and its drones on patrol, hunting and diving. */
import { Beam } from '$lib/engine/effects/beam';
import type { Pose } from '$lib/engine/cameras/director';
import type { View } from '$lib/engine/scene/framing';
import { onPlinth, type Exhibit } from '$lib/engine/stage/plinth';
import { Fleet } from './fleet';
import { WatcherEye } from './eye';
import { DroneFlock } from './flock';
import type { Encounter, WatcherPhase, WatcherSnapshot } from './watcher';

const POSE: Pose = { position: [0, 8, -26], target: [0, 8, 0] };
const VIEW: View = { pose: POSE, fov: 0.9, aspect: 16 / 9 };
const LOOP = 8;

const snapshot = (phase: WatcherPhase, more: Partial<WatcherSnapshot> = {}): WatcherSnapshot => ({
	phase,
	kind: undefined,
	appearance: 1,
	integrity: 100,
	encounter: undefined,
	traced: false,
	ghost: false,
	...more
});

const encounter = (remaining: number): Encounter => ({
	source: 'eye',
	also: [],
	phrase: 'exhibit',
	limit: LOOP,
	remaining,
	lead: 0
});

/** The eye hangs in the world, as a drawn host eye does, facing the camera's rest. */
const HOST = {
	placement: {
		centre: [0, 8, 0] as [number, number, number],
		size: 6,
		right: [1, 0, 0] as [number, number, number],
		up: [0, 1, 0] as [number, number, number],
		normal: [0, 0, -1] as [number, number, number]
	},
	screen: [0, 0] as [number, number],
	drawn: true
};

/** One mood of the eye; `of(time)` gives the snapshot at a moment, so a mood can move. */
const eye = (id: string, title: string, of: (time: number) => WatcherSnapshot): Exhibit =>
	onPlinth(
		id,
		title,
		({ scene, shaders }) => {
			const watcher = new WatcherEye({ scene, shaders });
			const beam = new Beam({ scene, shaders, name: 'exhibit-eye-beam', tint: [1, 0.12, 0.1] });
			let time = 0;
			return {
				update: (dt) => {
					time += dt;
					const cast = watcher.update(dt, { snapshot: of(time), view: VIEW, host: HOST });
					beam.set(cast, dt);
				},
				dispose: () => {
					watcher.dispose();
					beam.dispose();
				}
			};
		},
		POSE
	);

const drones = (
	id: string,
	title: string,
	of: (time: number) => { snapshot: WatcherSnapshot; dive?: number },
	downed = false
): Exhibit =>
	onPlinth(
		id,
		title,
		({ scene, shaders }) => {
			// its own fleet: the shared one belongs to the game's prompt
			const fleet = new Fleet();
			const flock = new DroneFlock({ scene, shaders, fleet });
			let time = 0;
			return {
				update: (dt) => {
					time += dt;
					if (downed && time % 12 < dt) fleet.kill(0);
					flock.update(dt, {
						patrol: { centre: [0, 0, 20], radius: 22, height: 18, floor: 0 },
						view: VIEW,
						...of(time)
					});
				},
				dispose: flock.dispose
			};
		},
		{ position: [0, 14, -30], target: [0, 10, 20] }
	);

export const watcherExhibits: readonly Exhibit[] = [
	eye('eye-resting', 'Eye: resting', () => snapshot('dormant')),
	eye('eye-stirring', 'Eye: stirring', () => snapshot('stirring', { kind: 'idle' })),
	eye('eye-searching', 'Eye: searching', () => snapshot('searching', { kind: 'idle' })),
	eye('eye-locked', 'Eye: locked on', () => snapshot('locked')),
	eye('eye-intercept', 'Eye: intercept (time running out)', (t) =>
		snapshot('locked', { kind: 'intercept', encounter: encounter(LOOP - (t % LOOP)) })
	),
	eye('eye-traced', 'Eye: traced', () => snapshot('locked', { traced: true, integrity: 0 })),
	drones('drones-patrol', 'Drones: patrol', () => ({ snapshot: snapshot('dormant') })),
	drones('drones-hunt', 'Drones: hunt', () => ({ snapshot: snapshot('locked') })),
	drones('drones-dive', 'Drones: dive', (t) => ({
		snapshot: snapshot('locked'),
		dive: Math.min(1, (t % LOOP) / (LOOP * 0.7))
	})),
	drones('drones-downed', 'Drones: one killed', () => ({ snapshot: snapshot('searching') }), true)
];
