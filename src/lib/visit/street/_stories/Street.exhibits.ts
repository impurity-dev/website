/** Street pieces alone: the portal's rift and the great mouth's throat. */
import type { Pose } from '#lib/engine/cameras/director';
import { controlsFor, hexOf, rgbOf, type Control } from '#lib/_storybook/stage/controls';
import { onPlinth, type Exhibit } from '#lib/_storybook/stage/plinth';
import { MoverSwarm } from '#lib/engine/voxels/figures/movers';
import { critters } from '#lib/visit/street/folk/critters';
import { RIFT } from '#lib/visit/street/fx/fall';
import { RiftDisc } from '#lib/visit/street/fx/rift';
import { Throat, throatMatrix } from '#lib/visit/street/plunge/throat';

const LOOP = 10;
const classOf = controlsFor('class');
const showcase = controlsFor('showcase');

const riftControls: readonly Control[] = [
    classOf.number('atX', 0, [-20, 20], 'Where the disc lies: across.', {
        on: 'RiftDisc constructor { at }[0]'
    }),
    classOf.number('atY', 0.2, [0, 10], 'Where the disc lies: height.', {
        on: 'RiftDisc constructor { at }[1]'
    }),
    classOf.number('atZ', 0, [-20, 20], 'Where the disc lies: depth.', {
        on: 'RiftDisc constructor { at }[2]'
    }),
    classOf.number('opened', 3, [0, LOOP], 'Seconds since the portal began to open (it forms, then holds).', {
        on: 'RiftDisc.update(dt, opened)',
        live: true
    }),
    showcase.boolean('replay', true, 'Open, hold and start over on a loop; off, the seconds above are yours.', {
        live: true
    }),
    showcase.number('every', LOOP, [3, 30], 'With replay: seconds a loop lasts.', { live: true })
];

const rift = onPlinth(
    'rift',
    'Portal rift',
    ({ scene, shaders }, v) => {
        const disc = new RiftDisc({
            scene,
            shaders,
            at: [Number(v.atX), Number(v.atY), Number(v.atZ)]
        });
        let time = 0;
        return {
            update: (dt) => {
                time += dt;
                // the seconds since it began to open, so it opens, holds and starts over
                disc.update(dt, v.replay ? time % Number(v.every) : Number(v.opened));
            },
            setActive: disc.setActive,
            dispose: disc.dispose
        };
    },
    { position: [0, RIFT.radius * 1.2, -RIFT.radius * 1.6], target: [0, 0, 0] },
    { thing: 'RiftDisc', controls: riftControls }
);

/** The throat is fixed in the street, so the camera goes to it. */
const [x, y, z] = throatMatrix().slice(12, 15);
const THROAT_POSE: Pose = { position: [x, y + 14, z - 30], target: [x, y, z] };

const throatControls: readonly Control[] = [
    classOf.number('since', 3, [0, LOOP], 'Seconds since the shutter gave way (the mouth opens, then holds).', {
        on: 'Throat.update(dt, since)',
        live: true
    }),
    showcase.boolean('replay', true, 'Open and start over on a loop; off, the seconds above are yours.', {
        live: true
    }),
    showcase.number('every', LOOP, [3, 30], 'With replay: seconds a loop lasts.', { live: true })
];

const throat = onPlinth(
    'throat',
    'Great mouth throat',
    ({ scene, shaders }, v) => {
        const mouth = new Throat({ scene, shaders });
        let time = 0;
        return {
            update: (dt) => {
                time += dt;
                mouth.update(dt, v.replay ? time % Number(v.every) : Number(v.since));
            },
            setActive: mouth.setActive,
            dispose: mouth.dispose
        };
    },
    THROAT_POSE,
    { thing: 'Throat', controls: throatControls }
);

/** The cats on the vending machines and the paper on the road: the camera goes to the first cat. */
const movers = critters();
const [cx, cy, cz] = movers[0].way[0];
const critterControls: readonly Control[] = [
    classOf.color('accent', hexOf([1, 0.04, 0.07]), 'The colour of a mover that has turned.', {
        on: 'MoverSwarm constructor { accent }'
    }),
    classOf.color('calm', hexOf([0.25, 0.85, 1]), 'The colour of a mover at ease.', {
        on: 'MoverSwarm constructor { calm }'
    })
];

const critter = onPlinth(
    'critters',
    'Street critters',
    ({ scene, shaders, voxels }, v) => {
        const swarm = new MoverSwarm({
            scene,
            shaders,
            voxels,
            name: 'exhibit-critters',
            movers,
            accent: rgbOf(v.accent),
            calm: rgbOf(v.calm)
        });
        return { update: swarm.update, dispose: swarm.dispose };
    },
    { position: [cx, cy + 4, cz - 9], target: [cx, cy + 1, cz] },
    { thing: 'MoverSwarm', controls: critterControls }
);

export const streetExhibits: readonly Exhibit[] = [rift, throat, critter];
