/** Street pieces alone: the portal's rift, the great mouth's throat, the mouth that gnashes after you, the tentacle people and the critters. */
import type { Pose } from '#lib/engine/cameras/director';
import { controlsFor, hexOf, rgbOf, type Control } from '#lib/_storybook/stage/controls';
import { onPlinth, type Exhibit } from '#lib/_storybook/stage/plinth';
import { MoverSwarm } from '#lib/engine/voxels/figures/movers';
import { critters } from '#lib/visit/street/folk/critters';
import { RIFT } from '#lib/visit/street/fx/fall';
import { RiftDisc } from '#lib/visit/street/fx/rift';
import { Throat, throatMatrix } from '#lib/visit/street/plunge/throat';
import { FigureSwarm, type Stance } from '#lib/engine/voxels/figures/jointed-figures';
import { personFigure } from '#lib/engine/voxels/figures/person';
import { LatticeSkin } from '#lib/engine/voxels/lattice/lattice-skin';
import { Blocks, packBlocks } from '#lib/engine/voxels/town';
import { personStance } from '#lib/visit/street/folk/folk';
import { turnedFigure, writhe } from '#lib/visit/street/folk/turned';
import { FLOOR, STREET_FRAME } from '#lib/visit/street/layout';
import { mouthBlocks, MOUTHS } from '#lib/visit/street/plunge/mouth';
import { chaserLook } from '#lib/visit/street/ways/chasers';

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

/** The four forms of the tentacle people (a halo, a maw, arms, a hump): the first four of the pack, side by side, as they run and whip. */
const PEOPLE_LOOKS = [0, 1, 2, 3].map(chaserLook);
const peopleControls: readonly Control[] = [
    classOf.number('whip', 0.6, [0, 1], 'How hard their tentacles whip at you, 0 (as they run) to 1 (a fight coming for you): `Chaser.whip`.', {
        on: 'writhe(figure, angles, time, seed, reach)',
        live: true
    }),
    classOf.number('speed', 26, [0, 34], 'How fast they run, in units a second: `PACK.speed` to `PACK.fastest`.', { on: 'personStance(look, { speed })', live: true }),
    showcase.number('spacing', 7, [3, 14], 'How far apart the four stand (not on the class).', {})
];

const tentaclePeople = onPlinth(
    'tentacle-people',
    'Tentacle people',
    ({ scene, shaders, voxels }, v) => {
        const figures = PEOPLE_LOOKS.map((look) => turnedFigure(personFigure(look), look));
        const spacing = Number(v.spacing);
        const at = (i: number): [number, number, number] => [(i - (PEOPLE_LOOKS.length - 1) / 2) * spacing, 0, 0];
        let time = 0;
        let walked = 0;
        const stances = (): Stance[] =>
            PEOPLE_LOOKS.map((look, i) => {
                const { angles, lift } = personStance(look, { walked, speed: Number(v.speed), time, glance: 0 });
                const whip = Number(v.whip);
                return {
                    at: at(i),
                    facing: [0, -1],
                    lift,
                    angles: writhe(figures[i], angles, time, look.seed, 1 + whip * 1.4 * (0.5 + 0.5 * Math.sin(time * 11 + look.seed * 9))),
                    turn: 1,
                    glitch: 0
                };
            });
        const swarm = new FigureSwarm({ scene, shaders, voxels, name: 'exhibit-tentacle-people', figures, stances: stances() });
        return {
            update: (dt) => {
                time += dt;
                walked += dt * Number(v.speed);
                swarm.update(dt, stances());
            },
            dispose: swarm.dispose
        };
    },
    { position: [0, 7, -26], target: [0, 4, 0] },
    { thing: 'writhe', controls: peopleControls }
);

/** The mouth that gnashes after you, over the arcade's doors, out and gnashing, tentacles and all, close. */
const maw = MOUTHS[1];
const mawControls: readonly Control[] = [
    classOf.boolean('gnash', true, 'Whether the jaws work: off, `LatticeSkin.holdStill()` (less motion), the teeth stay as they stand.', { on: 'LatticeSkin.holdStill()' })
];
const mawEye = STREET_FRAME.at(maw.at);
const mawOut = STREET_FRAME.at(maw.at.map((v, i) => v + maw.facing[i] * maw.radius * 3.4) as [number, number, number]);

const gnashing = onPlinth(
    'mouth-gnash',
    'Mouth, gnashing',
    ({ scene, shaders, voxels }, v) => {
        const blocks = new Blocks({ origin: [0, FLOOR, 0] });
        mouthBlocks(blocks, 1);
        const skin = new LatticeSkin({
            scene,
            shaders,
            voxelManager: voxels,
            cells: packBlocks(blocks.out, STREET_FRAME),
            accent: [1, 0.04, 0.07],
            name: 'exhibit-mouth-gnash',
            shader: 'town'
        });
        // burst out already, and held where it hangs over the arcade
        skin.setBurst(1, 1000);
        if (!v.gnash) skin.holdStill();
        return skin;
    },
    { position: mawOut, target: mawEye },
    { thing: 'LatticeSkin', controls: mawControls }
);

export const streetExhibits: readonly Exhibit[] = [rift, throat, critter, tentaclePeople, gnashing];
