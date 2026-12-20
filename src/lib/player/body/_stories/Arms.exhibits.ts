/** Your arms and legs alone: each act and each move, played again and again. */
import type { Pose } from '#lib/engine/cameras/director';
import type { Values } from '#lib/_storybook/stage/controls';
import { controlsFor, type Control } from '#lib/_storybook/stage/controls';
import { onPlinth, type Exhibit } from '#lib/_storybook/stage/plinth';
import { ARM_ACTS, ARM_LASTS } from '#lib/player/body/acts';
import { ViewModel } from '#lib/player/body/body';
import { LEG_LASTS, LEG_MOVES } from '#lib/player/body/legs';

/** The arms hang off the camera, so it stays where it was made. */
const POSE: Pose = { position: [0, 2, 0], target: [0, 2, 10] };
const SIZE = { width: 1600, height: 900 } as const;

const classOf = controlsFor('class');
const showcase = controlsFor('showcase');

/** The view the arms are drawn for (`ArmsFrame`), all read each frame. */
const frameControls: readonly Control[] = [
    classOf.number('walked', 0, [0, 200], 'How far the feet have walked, in all (the legs swing with it).', {
        on: 'ArmsFrame.walked',
        live: true
    }),
    classOf.number('yaw', 0, [-3.2, 3.2], 'Which way the head faces, in radians.', {
        on: 'ArmsFrame.yaw',
        live: true
    }),
    classOf.number('pitch', 0, [-1.4, 1.4], 'How far the head is tipped up or down, in radians.', {
        on: 'ArmsFrame.pitch',
        live: true
    }),
    classOf.number('eye', 2, [0.5, 4], 'How high the eyes are, in the world.', {
        on: 'ArmsFrame.eye',
        live: true
    }),
    classOf.boolean('still', false, 'Less motion: no swing, breath, trail or build; the deck is simply there.', {
        on: 'ArmsFrame.still',
        live: true
    }),
    classOf.boolean('hidden', false, 'Nothing of you is drawn (the way between places).', {
        on: 'ArmsFrame.hidden',
        live: true
    }),
    showcase.number('every', 4, [1, 12], 'Seconds before the act or move is played again.', {
        live: true
    })
];

/** Acts are aimed: where on the view the hand goes. */
const aimControls: readonly Control[] = [
    classOf.number('aimX', 0.5, [0, 1], 'Where on the view the arm acts: across.', {
        on: 'ViewBody.act(name, at)[0]',
        live: true
    }),
    classOf.number('aimY', 0.45, [0, 1], 'Where on the view the arm acts: down.', {
        on: 'ViewBody.act(name, at)[1]',
        live: true
    })
];

const body = (id: string, title: string, play: (viewModel: ViewModel, values: Values) => void, every: number, aimed = false): Exhibit => ({
    ...onPlinth(
        id,
        title,
        ({ scene, shaders }, v) => {
            const arms = new ViewModel({ scene, shaders });
            let time = Infinity;
            return {
                update: (dt) => {
                    // the act begins, runs its length, and begins again
                    time += dt;
                    if (time >= Math.max(every, Number(v.every))) {
                        time = 0;
                        play(arms, v);
                    }
                    arms.update(dt, {
                        ...SIZE,
                        walked: Number(v.walked),
                        yaw: Number(v.yaw),
                        pitch: Number(v.pitch),
                        eye: Number(v.eye),
                        still: Boolean(v.still),
                        hidden: Boolean(v.hidden)
                    });
                },
                dispose: arms.dispose
            };
        },
        undefined,
        { thing: 'ViewBody', controls: aimed ? [...aimControls, ...frameControls] : frameControls }
    ),
    pose: POSE
});

export const armExhibits: readonly Exhibit[] = [
    body('arms-rest', 'Arms: at rest', (arms) => arms.raise(false), 4),
    body('arms-deck', 'Arms: the wrist deck raised', (arms) => arms.raise(true), 4),
    ...ARM_ACTS.map((act) => body(`arm-${act}`, `Arm: ${act}`, (arms, v) => arms.act(act, [Number(v.aimX), Number(v.aimY)]), ARM_LASTS[act] + 1, true)),
    ...LEG_MOVES.map((move) => body(`leg-${move}`, `Legs: ${move}`, (arms) => arms.move(move), LEG_LASTS[move] + 1))
];
