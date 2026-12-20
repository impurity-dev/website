/** The arcade's cabinet screens alone, each playing its demo, and its kart loop. */
import { controlsFor, type Control } from '#lib/_storybook/stage/controls';
import type { Exhibit } from '#lib/_storybook/stage/plinth';
import { onPlinth } from '#lib/_storybook/stage/plinth';
import { WORLD_FRAME } from '#lib/engine/voxels/town';
import { ConfettiEmitter } from '#lib/visit/arcade/look/confetti';
import { Karts } from '#lib/visit/arcade/cabinets/karts';
import { Scoreboard } from '#lib/visit/arcade/cabinets/scoreboard';
import { CabinetScreens, DEMO_SECONDS, SCREENS } from '#lib/visit/arcade/look/arcade-screens';
import { Track } from '#lib/visit/arcade/cabinets/track';

const classOf = controlsFor('class');
const showcase = controlsFor('showcase');

const controls: readonly Control[] = [
    classOf.select('play', 'all', ['all', ...SCREENS.map((s) => s.id)], 'Which cabinet’s demo is played (each runs its length, DEMO_SECONDS).', {
        on: 'CabinetScreens.play(id)',
        live: true
    }),
    classOf.boolean('glimpse', true, 'Show the eye for a frame, a moment into PACKET RUN’s demo (the tell).', {
        on: 'CabinetScreens.glimpse()',
        live: true
    }),
    showcase.number('every', DEMO_SECONDS * 2, [DEMO_SECONDS, 60], 'Seconds before the demo is played again.', {
        live: true
    })
];

const cabinets = onPlinth(
    'cabinets',
    'Cabinet screens',
    ({ scene, shaders }, v) => {
        const row = new CabinetScreens({ scene, shaders });
        let time = Infinity;
        return {
            update: (dt) => {
                time += dt;
                // each demo is played, runs its length, and is played again
                if (time >= Number(v.every)) {
                    time = 0;
                    SCREENS.forEach(({ id }) => {
                        if (v.play === 'all' || v.play === id) row.play(id);
                    });
                    if (v.glimpse) row.glimpse();
                }
                row.update(dt);
            },
            dispose: row.dispose
        };
    },
    { position: [0, 5, -16], target: [0, 5, 0] },
    { thing: 'CabinetScreens', controls }
);

const kartControls: readonly Control[] = [
    classOf.select('cluster', 'steady', ['steady', 'leader down', 'partitioned'], 'What the cluster is doing: racing, without its leader, or cut in two.', { on: 'Track' })
];

const karts = onPlinth(
    'karts',
    'The kart loop',
    ({ scene, shaders }, v) => {
        const track = new Track();
        const row = new Karts({ scene, shaders, frame: WORLD_FRAME });
        if (v.cluster === 'leader down') track.kill();
        if (v.cluster === 'partitioned') track.partition();
        row.setActive(true);
        return {
            update: (dt) => {
                track.tick(dt);
                row.show(track.snapshot());
                row.update(dt);
            },
            dispose: row.dispose
        };
    },
    { position: [0, 40, 50], target: [0, 0, 108] },
    { thing: 'Karts', controls: kartControls }
);

const confettiControls: readonly Control[] = [
    showcase.number('every', 2, [0.5, 10], 'Seconds between volleys, one cannon each side.', {
        live: true
    })
];

const scoreboardControls: readonly Control[] = [
    classOf.select('cluster', 'partitioned', ['steady', 'leader down', 'partitioned'], 'What the cluster is doing, as the board says it.', { on: 'Track' })
];

const confetti = onPlinth(
    'confetti',
    'Confetti',
    ({ scene, shaders }, v) => {
        const shower = new ConfettiEmitter({ scene, shaders, floor: -20 });
        shower.setActive(true);
        let time = Infinity;
        return {
            update: (dt) => {
                time += dt;
                // a cannon each side of the line, every two seconds
                if (time >= Number(v.every)) {
                    time = 0;
                    shower.fire([-4, 0, 0], [1, 0]);
                    shower.fire([4, 0, 0], [-1, 0]);
                }
                shower.update(dt);
            },
            dispose: shower.dispose
        };
    },
    { position: [0, 6, -22], target: [0, 8, 0] },
    { thing: 'Confetti', controls: confettiControls }
);

const scoreboard = onPlinth(
    'scoreboard',
    'The kart scoreboard',
    ({ scene, shaders }, v) => {
        const track = new Track();
        if (v.cluster === 'leader down') track.kill();
        if (v.cluster === 'partitioned') track.partition();
        const board = new Scoreboard({ scene, shaders, frame: WORLD_FRAME });
        board.setActive(true);
        return {
            update: (dt) => {
                track.tick(dt);
                board.show(track.snapshot());
                board.update(dt);
            },
            dispose: board.dispose
        };
    },
    { position: [0, 8.6, 70], target: [0, 8.6, 116] },
    { thing: 'Scoreboard', controls: scoreboardControls }
);

export const arcadeExhibits: readonly Exhibit[] = [cabinets, karts, confetti, scoreboard];
