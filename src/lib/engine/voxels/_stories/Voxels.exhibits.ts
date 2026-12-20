/** Voxel creatures alone: the lattice's spires, drifts, tendrils and eyes, and people. */
import type { Rgb } from '#lib/content/locations';
import { controlsFor, hexOf, rgbOf, type Control, type Values } from '#lib/_storybook/stage/controls';
import { onPlinth, type Exhibit } from '#lib/_storybook/stage/plinth';
import { FigureSwarm } from '#lib/engine/voxels/figures/jointed-figures';
import { eye, floating, spire, tendril, type Cell } from '#lib/engine/voxels/lattice/lattice';
import { LatticeSkin } from '#lib/engine/voxels/lattice/lattice-skin';
import { VoxelFactory } from '#lib/engine/voxels/lattice/factory';
import { dressed, posedFigure, posedStances, WEARS, wearOf, type Look, type Person, type Pose } from '#lib/engine/voxels/figures/person';
import { WORLD_FRAME } from '#lib/engine/voxels/town';

const ACCENT: Rgb = [1, 0.04, 0.07];
const classOf = controlsFor('class');
const showcase = controlsFor('showcase');

/** The lattice skin's own, shared by every creature drawn in it. */
const skinControls: readonly Control[] = [
    classOf.color('accent', hexOf(ACCENT), 'The colour the creature’s skin burns in.', {
        on: 'LatticeSkin constructor { accent }',
        of: 'LatticeSkin'
    })
];
const num = (v: Values, name: string) => Number(v[name]);

/** A creature made of lattice cells, in the lattice's own skin. */
const lattice = (id: string, title: string, make: (v: Values) => Cell[], shape: readonly Control[], height = 12, thing = 'lattice shape'): Exhibit =>
    onPlinth(
        id,
        title,
        ({ scene, shaders }, v) => {
            const skin = new LatticeSkin({
                scene,
                shaders,
                voxelManager: new VoxelFactory({ engine: scene.surface.engine }),
                cells: make(v),
                accent: rgbOf(v.accent),
                name: `exhibit-${id}`
            });
            return { update: skin.update, setActive: skin.setActive, dispose: skin.dispose };
        },
        { position: [0, height * 0.7, -height * 2.2], target: [0, height * 0.45, 0] },
        { thing, controls: [...shape, ...skinControls] }
    );

/** The first seed whose wear is `wear`, so each can be seen. */
const seedWearing = (wear: (typeof WEARS)[number]) => {
    for (let seed = 1; seed < 500; seed++) if (wearOf(seed) === wear) return seed;
    throw new Error(`no seed wears ${wear}`);
};

const AS_SHOWN = '(as shown)';
const YES_NO = [AS_SHOWN, 'yes', 'no'] as const;
const HEAD_OF = ['hair', 'long', 'hood', 'cap'] as const;
const CARRIES = [AS_SHOWN, 'nothing', 'bag', 'pack', 'box', 'phone', 'ladle'] as const;

const personControls = (pose: Pose): Control[] => [
    classOf.select('pose', pose, ['stand', 'umbrella', 'sit', 'work', 'play', 'strap', 'phone'], 'How each stands, sits or holds.', {
        on: 'Person.pose'
    }),
    classOf.number('seat', 8, [2, 14, 1], 'For sitting: how many cubes high their hips are on the seat.', {
        on: 'Person.seat'
    }),
    classOf.number('height', 1, [0.6, 1.5], 'How tall, against the shown (times Look.height).', {
        on: 'Look.height'
    }),
    classOf.select('head', AS_SHOWN, [AS_SHOWN, ...HEAD_OF], 'Hair, hood or cap.', {
        on: 'Look.head'
    }),
    classOf.select('carries', AS_SHOWN, CARRIES, 'What they carry.', { on: 'Look.carries' }),
    classOf.select('umbrella', AS_SHOWN, YES_NO, 'Under an umbrella.', { on: 'Look.umbrella' }),
    classOf.select('lit', AS_SHOWN, YES_NO, 'A strip of light down the front of the coat.', {
        on: 'Look.lit'
    }),
    showcase.number('spacing', 3, [1, 8], 'How far apart the row of people stands (not on the class).', {})
];

/** A look, with whatever the controls say over it. */
const looked = (look: Look, v: Values): Look => ({
    ...look,
    height: look.height * num(v, 'height'),
    head: v.head === AS_SHOWN ? look.head : (v.head as Look['head']),
    carries: v.carries === AS_SHOWN ? look.carries : v.carries === 'nothing' ? undefined : (v.carries as Look['carries']),
    umbrella: v.umbrella === AS_SHOWN ? look.umbrella : v.umbrella === 'yes',
    lit: v.lit === AS_SHOWN ? look.lit : v.lit === 'yes'
});

/** A row of people, each in `looks`, all in `pose`. */
const people = (id: string, title: string, pose: Pose, looks: readonly Look[]): Exhibit =>
    onPlinth(
        id,
        title,
        ({ scene, shaders, voxels }, v) => {
            const row: Person[] = looks.map((look, i) => ({
                at: [(i - (looks.length - 1) / 2) * num(v, 'spacing'), 0, 0],
                faces: [0, -1],
                pose: v.pose as Pose,
                seat: num(v, 'seat'),
                look: looked(look, v)
            }));
            const swarm = new FigureSwarm({
                scene,
                shaders,
                voxels,
                name: `exhibit-${id}`,
                figures: row.map(posedFigure),
                stances: posedStances(row, WORLD_FRAME, 0)
            });
            let time = 0;
            return {
                update: (dt) => {
                    time += dt;
                    swarm.update(dt, posedStances(row, WORLD_FRAME, time));
                },
                dispose: swarm.dispose
            };
        },
        { position: [0, 4, -14], target: [0, 3, 0] },
        { thing: 'FigureSwarm', controls: personControls(pose) }
    );

const WEARING = WEARS.map((wear) => dressed(seedWearing(wear)));
const HEADS = (['hair', 'long', 'hood', 'cap'] as const).map((head, i) => dressed(i + 1, { head }));
const CARRYING = (['bag', 'pack', 'box', 'phone', 'ladle'] as const).map((carries, i) => dressed(i + 7, { carries }));

const POSES: readonly Pose[] = ['stand', 'umbrella', 'sit', 'work', 'play', 'strap', 'phone'];

const spireControls: readonly Control[] = [
    classOf.number('height', 36, [6, 80], 'How tall.', { on: 'SpireShape.height' }),
    classOf.number('radius', 5, [1, 14], 'Radius at the root, in world units.', {
        on: 'SpireShape.radius'
    }),
    classOf.number('ribs', 5, [0, 12, 1], 'The ribs that wind up it.', { on: 'SpireShape.ribs' }),
    classOf.number('twist', 0, [-3, 3], 'How fast the ribs wind.', { on: 'SpireShape.twist' }),
    classOf.number('bend', 3, [0, 12], 'How far its line wanders in a slow S, in world units.', {
        on: 'SpireShape.bend'
    }),
    classOf.number('leanX', 0, [-20, 20], 'How far it leans over its height: across.', {
        on: 'SpireShape.lean[0]'
    }),
    classOf.number('leanZ', 0, [-20, 20], 'How far it leans over its height: along.', {
        on: 'SpireShape.lean[1]'
    }),
    classOf.number('bulges', 2, [0, 6, 1], 'Swellings up its length: how many.', {
        on: 'SpireShape.bulges.count'
    }),
    classOf.number('bulge', 0.3, [0, 1], 'Swellings: how much wider (0.3 = a third).', {
        on: 'SpireShape.bulges.amount'
    }),
    classOf.number('core', 0, [0, 4], 'The thinnest it gets, in world units (0: the default).', {
        on: 'SpireShape.core'
    }),
    classOf.number('seed', 3, [0, 99, 1], 'Its own seed.', { on: 'SpireShape.seed' })
];

const driftControls: readonly Control[] = [
    classOf.number('y', 10, [0, 30], 'How high it floats.', { on: 'FloatShape.y' }),
    classOf.number('radius', 9, [2, 20], 'Its radius.', { on: 'FloatShape.radius' }),
    classOf.number('seed', 4, [0, 99, 1], 'Its own seed.', { on: 'FloatShape.seed' })
];

const tendrilControls: readonly Control[] = [
    classOf.number('toX', 16, [-30, 30], 'Where it reaches to: across.', {
        on: 'TendrilShape.to[0]'
    }),
    classOf.number('toY', 14, [0, 40], 'Where it reaches to: height.', {
        on: 'TendrilShape.to[1]'
    }),
    classOf.number('sag', 4, [0, 14], 'How far the middle hangs below the straight line.', {
        on: 'TendrilShape.sag'
    }),
    classOf.number('thickness', 2, [0, 6, 1], 'Cells either side of the line: 0 is a single strand.', {
        on: 'TendrilShape.thickness'
    }),
    classOf.number('root', 3, [0, 8, 1], 'Extra cells at the root: a muscle that tapers.', {
        on: 'TendrilDetail.root'
    }),
    classOf.number('sinew', 2, [0, 2, 1], 'Strands that twist round the main one near the root.', {
        on: 'TendrilDetail.sinew'
    }),
    classOf.number('barbs', 12, [0, 40, 1], 'Spurs hung from the underside, in all.', {
        on: 'TendrilDetail.barbs'
    }),
    classOf.number('pits', 7, [0, 20, 1], 'A gap in the skin every this many steps (0 for none).', {
        on: 'TendrilDetail.pits'
    }),
    classOf.boolean('hook', true, 'The tip curls down and back on itself.', {
        on: 'TendrilDetail.hook'
    }),
    classOf.number('seed', 5, [0, 99, 1], 'Its own seed.', { on: 'TendrilShape.seed' })
];

const eyeControls: readonly Control[] = [
    classOf.number('y', 6, [1, 20], 'How high the eye hangs.', { on: 'EyeShape.at[1]' }),
    classOf.number('toward', 180, [0, 360, 1], 'Which way it looks along the ground, in degrees.', {
        on: 'EyeShape.toward'
    })
];

export const voxelExhibits: readonly Exhibit[] = [
    lattice(
        'spire',
        'Spire',
        (v) =>
            spire({
                x: 0,
                z: 0,
                height: num(v, 'height'),
                radius: num(v, 'radius'),
                ribs: num(v, 'ribs'),
                twist: num(v, 'twist'),
                bend: num(v, 'bend'),
                lean: [num(v, 'leanX'), num(v, 'leanZ')],
                bulges: { count: num(v, 'bulges'), amount: num(v, 'bulge') },
                core: num(v, 'core') || undefined,
                seed: num(v, 'seed')
            }),
        spireControls,
        36,
        'spire'
    ),
    lattice(
        'drift',
        'Floating mass',
        (v) =>
            floating({
                x: 0,
                y: num(v, 'y'),
                z: 0,
                radius: num(v, 'radius'),
                seed: num(v, 'seed')
            }),
        driftControls,
        18,
        'floating'
    ),
    lattice(
        'tendril',
        'Tendril',
        (v) =>
            tendril({
                from: [0, 0, 0],
                to: [num(v, 'toX'), num(v, 'toY'), 0],
                sag: num(v, 'sag'),
                thickness: num(v, 'thickness'),
                seed: num(v, 'seed'),
                detail: {
                    root: num(v, 'root'),
                    sinew: num(v, 'sinew'),
                    barbs: num(v, 'barbs'),
                    pits: num(v, 'pits'),
                    hook: Boolean(v.hook)
                }
            }),
        tendrilControls,
        12,
        'tendril'
    ),
    lattice(
        'lattice-eye',
        'Lattice eye',
        (v) => {
            const turn = (num(v, 'toward') * Math.PI) / 180;
            return eye({ at: [0, num(v, 'y'), 0], toward: [Math.sin(turn), Math.cos(turn)] });
        },
        eyeControls,
        12,
        'eye'
    ),
    people('people-wears', 'People: what they wear', 'stand', WEARING),
    people('people-heads', 'People: heads', 'stand', HEADS),
    people('people-carrying', 'People: what they carry', 'stand', CARRYING),
    ...POSES.map((pose) => people(`people-${pose}`, `People: ${pose}`, pose, [dressed(2), dressed(9, { head: 'hood' })]))
];
