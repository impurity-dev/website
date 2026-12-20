/**
 * Scene pieces alone: the doorway sheet and the wormhole tunnel. Controls: the class's own
 * variables (named for where they live on it) and, apart, what only the story does to show it.
 */
import type { Pose } from '#lib/engine/cameras/director';
import { controlsFor, hexOf, rgbOf, type Control } from '#lib/_storybook/stage/controls';
import { onPlinth, type Exhibit } from '#lib/_storybook/stage/plinth';
import { Portal } from '#lib/engine/scene/portal';
import { NO_WORMHOLE, Wormhole } from '#lib/engine/scene/wormhole';

const LOOP = 8;
const classOf = controlsFor('class');
const showcase = controlsFor('showcase');

const doorwayControls: readonly Control[] = [
    classOf.number('atX', 0, [-10, 10], 'Where its middle is: across.', {
        on: 'PortalSpec.at[0]'
    }),
    classOf.number('atY', 3.5, [0, 10], 'Where its middle is: height.', {
        on: 'PortalSpec.at[1]'
    }),
    classOf.number('atZ', 0, [-10, 10], 'Where its middle is: depth.', { on: 'PortalSpec.at[2]' }),
    classOf.number('facing', 180, [0, 360, 1], 'The way it faces, in degrees round the ground (a level vector of length one).', {
        on: 'PortalSpec.facing'
    }),
    classOf.number('halfWide', 2.2, [0.5, 6], 'Half its width.', { on: 'PortalSpec.half[0]' }),
    classOf.number('halfHigh', 3.5, [0.5, 8], 'Half its height.', { on: 'PortalSpec.half[1]' }),
    classOf.boolean('round', false, 'A round door, not a square one.', { on: 'PortalSpec.round' }),
    classOf.color('tint', hexOf([0.4, 0.8, 1]), 'The light’s colour.', { on: 'PortalSpec.tint' }),
    classOf.number('power', 0.5, [0, 1], 'How strongly it burns (0 to 1).', {
        on: 'Portal.update(dt, power)',
        live: true
    }),
    showcase.boolean('breathe', true, 'Let the power rise and fall on a loop; off, the power above is yours.', {
        live: true
    })
];

const doorway = onPlinth(
    'doorway',
    'Portal',
    ({ scene, shaders }, v) => {
        const turn = (Number(v.facing) * Math.PI) / 180;
        const sheet = new Portal({
            scene,
            shaders,
            spec: {
                at: [Number(v.atX), Number(v.atY), Number(v.atZ)],
                facing: [Math.sin(turn), 0, Math.cos(turn)],
                half: [Number(v.halfWide), Number(v.halfHigh)],
                round: Boolean(v.round),
                tint: rgbOf(v.tint)
            }
        });
        let time = 0;
        return {
            update: (dt) => {
                time += dt;
                // it burns up and dies down, so the power can be seen at every level
                sheet.update(dt, v.breathe ? 0.5 + 0.5 * Math.sin((time / LOOP) * Math.PI * 2) : Number(v.power));
            },
            dispose: sheet.dispose
        };
    },
    undefined,
    { thing: 'Portal', controls: doorwayControls }
);

/** The tunnel forms round the camera, so the camera stays where it is made. */
const INSIDE: Pose = { position: [0, 3, 0], target: [0, 3, 10] };

const wormholeControls: readonly Control[] = [
    classOf.number('amount', 1, [0, 1], '0 none, 1 whole: the tunnel forms round the camera.', {
        on: 'WormholeState.amount',
        live: true
    }),
    classOf.number('speed', 18, [0, 60], 'How fast the wall streams past, units a second.', {
        on: 'WormholeState.speed',
        live: true
    }),
    classOf.number('approach', 0, [0, 1], 'The light at the far end coming near, until it is all there is.', {
        on: 'WormholeState.approach',
        live: true
    }),
    classOf.number('flare', 0, [0, 1], 'A flash of the whole tunnel.', {
        on: 'WormholeState.flare',
        live: true
    }),
    classOf.color('tint', hexOf([0.3, 0.8, 1]), 'The colour of the place at the end.', {
        on: 'WormholeState.tint',
        live: true
    }),
    classOf.number('roll', 0, [0, 6.3], 'The tunnel turned about its axis, in radians.', {
        on: 'WormholeState.roll',
        live: true
    }),
    classOf.number('twist', 0.3, [-2, 2], 'How tightly it twists along its length.', {
        on: 'WormholeState.twist',
        live: true
    }),
    showcase.boolean('autoplay', true, 'Form, rush, and open onto the far light on a loop; off, the values above are yours.', {
        live: true
    }),
    showcase.number('spin', 0.4, [0, 3], 'With autoplay: how fast the roll turns.', { live: true })
];

const wormhole: Exhibit = {
    ...onPlinth(
        'wormhole',
        'Wormhole',
        ({ scene, shaders }, v) => {
            const tunnel = new Wormhole({ scene, shaders });
            let time = 0;
            return {
                update: (dt) => {
                    time += dt;
                    const phase = (time % LOOP) / LOOP;
                    tunnel.update(
                        dt,
                        v.autoplay
                            ? {
                                  ...NO_WORMHOLE,
                                  amount: Math.min(1, phase * 3),
                                  speed: Number(v.speed),
                                  approach: Math.max(0, (phase - 0.6) / 0.4),
                                  flare: phase > 0.55 && phase < 0.65 ? 1 : 0,
                                  tint: rgbOf(v.tint),
                                  roll: time * Number(v.spin),
                                  twist: Number(v.twist)
                              }
                            : {
                                  ...NO_WORMHOLE,
                                  amount: Number(v.amount),
                                  speed: Number(v.speed),
                                  approach: Number(v.approach),
                                  flare: Number(v.flare),
                                  tint: rgbOf(v.tint),
                                  roll: Number(v.roll),
                                  twist: Number(v.twist)
                              },
                        INSIDE
                    );
                },
                dispose: tunnel.dispose
            };
        },
        undefined,
        { thing: 'Wormhole', controls: wormholeControls }
    ),
    pose: INSIDE
};

export const sceneExhibits: readonly Exhibit[] = [doorway, wormhole];
