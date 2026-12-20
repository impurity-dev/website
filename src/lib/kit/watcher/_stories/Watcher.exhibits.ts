/** The Watcher alone: its eye in each mood, and its drones on patrol, hunting and diving. */
import { Beam } from '#lib/engine/effects/light/beam';
import type { Pose } from '#lib/engine/cameras/director';
import type { View } from '#lib/engine/scene/framing';
import { controlsFor, type Control, type Values } from '#lib/_storybook/stage/controls';
import { onPlinth, type Exhibit } from '#lib/_storybook/stage/plinth';
import { DroneFleet } from '#lib/kit/watcher/body/drone-fleet';
import { WatcherEye } from '#lib/kit/watcher/body/eye';
import { DroneFlock } from '#lib/kit/watcher/body/flock';
import type { Encounter, WatcherPhase, WatcherSnapshot } from '#lib/kit/watcher/watcher';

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

const classOf = controlsFor('class');
const showcase = controlsFor('showcase');

const PHASES = ['dormant', 'stirring', 'searching', 'locked', 'withdrawing'] as const;

/** The snapshot the controls describe (`WatcherSnapshot`), as it is now. */
const snapshotOf = (v: Values, t: number): WatcherSnapshot =>
    snapshot(v.phase as WatcherPhase, {
        kind: v.kind === 'none' ? undefined : (v.kind as 'idle' | 'intercept'),
        appearance: Number(v.appearance),
        integrity: Number(v.integrity),
        traced: Boolean(v.traced),
        ghost: Boolean(v.ghost),
        encounter: v.kind === 'intercept' ? encounter(v.countdown ? LOOP - (t % LOOP) : Number(v.remaining)) : undefined
    });

/** The watcher's own state, started at the mood the story shows. */
const snapshotControls = (mood: WatcherSnapshot): Control[] => [
    classOf.select('phase', mood.phase, PHASES, 'What the Watcher is doing.', {
        on: 'WatcherSnapshot.phase',
        live: true
    }),
    classOf.select('kind', mood.kind ?? 'none', ['none', 'idle', 'intercept'], 'What brought it out: an idle sighting is harmless; an intercept is not.', {
        on: 'WatcherSnapshot.kind',
        live: true
    }),
    classOf.number('appearance', mood.appearance, [0, 20, 1], 'Increments with every appearance.', {
        on: 'WatcherSnapshot.appearance',
        live: true
    }),
    classOf.number('integrity', mood.integrity, [0, 100, 1], 'How much of you is left; at zero you are traced.', {
        on: 'WatcherSnapshot.integrity',
        live: true
    }),
    classOf.boolean('traced', mood.traced, 'Integrity hit zero.', {
        on: 'WatcherSnapshot.traced',
        live: true
    }),
    classOf.boolean('ghost', mood.ghost, 'Challenges and damage are switched off.', {
        on: 'WatcherSnapshot.ghost',
        live: true
    }),
    classOf.number('remaining', 4, [0, LOOP, 0.1], 'With an intercept: seconds you have left.', {
        on: 'Encounter.remaining',
        live: true
    }),
    showcase.boolean('countdown', mood.kind === 'intercept', 'Run the intercept’s clock down on a loop; off, the seconds above are yours.', {
        live: true
    })
];

/** One mood of the eye; the controls start at it and can take it anywhere. */
const eye = (id: string, title: string, mood: WatcherSnapshot): Exhibit =>
    onPlinth(
        id,
        title,
        ({ scene, shaders }, v) => {
            const watcher = new WatcherEye({ scene, shaders });
            const beam = new Beam({
                scene,
                shaders,
                name: 'exhibit-eye-beam',
                tint: [1, 0.12, 0.1]
            });
            let time = 0;
            return {
                update: (dt) => {
                    time += dt;
                    const cast = watcher.update(dt, {
                        snapshot: snapshotOf(v, time),
                        view: VIEW,
                        host: {
                            ...HOST,
                            placement: { ...HOST.placement, size: Number(v.size) },
                            drawn: Boolean(v.drawn)
                        }
                    });
                    beam.set(cast, dt);
                },
                dispose: () => {
                    watcher.dispose();
                    beam.dispose();
                }
            };
        },
        POSE,
        {
            thing: 'WatcherEye',
            controls: [
                ...snapshotControls(mood),
                classOf.number('size', 6, [1, 14], 'How big the eye is drawn.', {
                    on: 'update input host.placement.size',
                    live: true
                }),
                classOf.boolean('drawn', true, 'The eye is drawn on a host (a screen in the world).', {
                    on: 'update input host.drawn',
                    live: true
                })
            ]
        }
    );

const droneControls = (mood: WatcherSnapshot, dive: boolean): Control[] => [
    ...snapshotControls(mood).slice(0, 1),
    classOf.number('radius', 22, [4, 60], 'How wide the patrol circles.', {
        on: 'DroneFlock.update patrol.radius',
        live: true
    }),
    classOf.number('height', 18, [2, 50], 'How high the patrol flies.', {
        on: 'DroneFlock.update patrol.height',
        live: true
    }),
    classOf.number('floor', 0, [0, 20], 'The lowest it flies.', {
        on: 'DroneFlock.update patrol.floor',
        live: true
    }),
    classOf.number('centreZ', 20, [-40, 80], 'Where the patrol is centred, along the ground.', {
        on: 'DroneFlock.update patrol.centre[2]',
        live: true
    }),
    classOf.number('dive', dive ? 0.5 : 0, [0, 1], 'How far it has dived on you (0 to 1).', {
        on: 'DroneFlock.update dive',
        live: true
    }),
    showcase.boolean('autodive', dive, 'Dive on a loop; off, the dive above is yours.', {
        live: true
    })
];

const drones = (id: string, title: string, mood: WatcherSnapshot, { dive = false, downed = false } = {}): Exhibit =>
    onPlinth(
        id,
        title,
        ({ scene, shaders }, v) => {
            // its own fleet: the shared one belongs to the game's prompt
            const fleet = new DroneFleet();
            const flock = new DroneFlock({ scene, shaders, fleet });
            let time = 0;
            return {
                update: (dt) => {
                    time += dt;
                    if (downed && time % 12 < dt) fleet.kill(0);
                    flock.update(dt, {
                        patrol: {
                            centre: [0, 0, Number(v.centreZ)],
                            radius: Number(v.radius),
                            height: Number(v.height),
                            floor: Number(v.floor)
                        },
                        view: VIEW,
                        snapshot: snapshot(v.phase as WatcherPhase),
                        dive: v.autodive ? Math.min(1, (time % LOOP) / (LOOP * 0.7)) : Number(v.dive)
                    });
                },
                dispose: flock.dispose
            };
        },
        { position: [0, 14, -30], target: [0, 10, 20] },
        { thing: 'DroneFlock', controls: droneControls(mood, dive) }
    );

export const watcherExhibits: readonly Exhibit[] = [
    eye('eye-resting', 'Eye: resting', snapshot('dormant')),
    eye('eye-stirring', 'Eye: stirring', snapshot('stirring', { kind: 'idle' })),
    eye('eye-searching', 'Eye: searching', snapshot('searching', { kind: 'idle' })),
    eye('eye-locked', 'Eye: locked on', snapshot('locked')),
    eye('eye-intercept', 'Eye: intercept (time running out)', snapshot('locked', { kind: 'intercept' })),
    eye('eye-traced', 'Eye: traced', snapshot('locked', { traced: true, integrity: 0 })),
    drones('drones-patrol', 'Drones: patrol', snapshot('dormant')),
    drones('drones-hunt', 'Drones: hunt', snapshot('locked')),
    drones('drones-dive', 'Drones: dive', snapshot('locked'), { dive: true }),
    drones('drones-downed', 'Drones: one killed', snapshot('searching'), { downed: true })
];
