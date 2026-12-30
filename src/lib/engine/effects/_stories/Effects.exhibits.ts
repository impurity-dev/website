/**
 * Each effect alone on a plinth: the owning class, used as the game uses it. Every control says
 * whose it is: a variable of the class on show (named for where it lives on it), or something only
 * this story does to show it (the loop, the layout of the panes): see `stage/controls.ts`.
 */
import { controlsFor, hexOf, rgbOf, type Control, type Values } from '#lib/_storybook/stage/controls';
import { onPlinth, type Exhibit } from '#lib/_storybook/stage/plinth';
import { Beam } from '#lib/engine/effects/light/beam';
import { DebrisEmitter, type ChunkSpec } from '#lib/engine/effects/particles/debris';
import { Dissolve } from '#lib/engine/effects/particles/shot-dissolve';
import { TargetField } from '#lib/engine/effects/surface/target-field';
import { Pane } from '#lib/engine/effects/surface/pane';
import { PaneBatch } from '#lib/engine/effects/surface/pane-batch';
import { Hologram } from '#lib/engine/effects/surface/hologram';
import { HologramBatch } from '#lib/engine/effects/surface/hologram-batch';
import { NeonBatch, NeonSign, type NeonState } from '#lib/engine/effects/light/neon';
import { Screen } from '#lib/engine/effects/surface/screen';
import { ScreenBatch } from '#lib/engine/effects/surface/screen-batch';
import { SteamEmitter } from '#lib/engine/effects/particles/steam';

/** Seconds a looping demonstration runs before it starts again. */
const LOOP = 6;

const num = (values: Values, name: string) => Number(values[name]);
const flag = (values: Values, name: string) => Boolean(values[name]);

const classOf = controlsFor('class');
const showcase = controlsFor('showcase');

// --- Beam -------------------------------------------------------------------------------------

const beamControls: readonly Control[] = [
    classOf.color('tint', hexOf([0.55, 0.72, 1]), 'The light’s colour.', {
        on: 'BeamShape.tint, or the constructor’s tint',
        live: true
    }),
    classOf.number('apexX', 0, [-15, 15], 'Where the light comes from: across.', {
        on: 'BeamShape.apex[0]',
        live: true
    }),
    classOf.number('apexY', 14, [0, 30], 'Where the light comes from: height.', {
        on: 'BeamShape.apex[1]',
        live: true
    }),
    classOf.number('apexZ', 0, [-15, 15], 'Where the light comes from: depth.', {
        on: 'BeamShape.apex[2]',
        live: true
    }),
    classOf.number('tipX', 0, [-15, 15], 'The middle of where it lands: across (before the sway).', {
        on: 'BeamShape.tip[0]',
        live: true
    }),
    classOf.number('tipY', 0, [0, 30], 'The middle of where it lands: height.', {
        on: 'BeamShape.tip[1]',
        live: true
    }),
    classOf.number('tipZ', 0, [-15, 15], 'The middle of where it lands: depth.', {
        on: 'BeamShape.tip[2]',
        live: true
    }),
    classOf.number('radius', 3.5, [0.2, 10], 'Radius where it lands.', {
        on: 'BeamShape.radius',
        live: true
    }),
    classOf.number('power', 1, [0, 1], 'Brightness; nothing is drawn at 0.', {
        on: 'BeamShape.power',
        live: true
    }),
    showcase.number('sway', 3, [0, 10], 'How far the landing swings side to side, as the game’s lights do.', {
        live: true
    }),
    showcase.number('swaySpeed', 0.8, [0, 4], 'How fast it swings.', { live: true })
];

const beam = onPlinth(
    'beam',
    'Beam',
    ({ scene, shaders }, v) => {
        const light = new Beam({ scene, shaders, name: 'exhibit-beam', tint: rgbOf(v.tint) });
        let time = 0;
        return {
            update: (dt) => {
                time += dt;
                const swing = Math.sin(time * num(v, 'swaySpeed')) * num(v, 'sway');
                light.set(
                    {
                        apex: [num(v, 'apexX'), num(v, 'apexY'), num(v, 'apexZ')],
                        tip: [num(v, 'tipX') + swing, num(v, 'tipY'), num(v, 'tipZ')],
                        radius: num(v, 'radius'),
                        power: num(v, 'power'),
                        tint: rgbOf(v.tint)
                    },
                    dt
                );
            },
            dispose: light.dispose
        };
    },
    undefined,
    { thing: 'Beam', controls: beamControls }
);

// --- Steam ------------------------------------------------------------------------------------

const steamControls: readonly Control[] = [
    classOf.number('atX', 0, [-10, 10], 'Where it rises from: across.', {
        on: 'SteamOptions.at[0] (SteamEmitter.place)',
        live: true
    }),
    classOf.number('atY', 0, [0, 10], 'Where it rises from: height.', {
        on: 'SteamOptions.at[1] (SteamEmitter.place)',
        live: true
    }),
    classOf.number('atZ', 0, [-10, 10], 'Where it rises from: depth.', {
        on: 'SteamOptions.at[2] (SteamEmitter.place)',
        live: true
    }),
    classOf.number('driftX', 0.6, [-3, 3], 'Which way it drifts: across, units a second.', {
        on: 'SteamOptions.drift[0]'
    }),
    classOf.number('driftZ', 0, [-3, 3], 'Which way it drifts: depth, units a second.', {
        on: 'SteamOptions.drift[1]'
    }),
    classOf.number('puffs', 40, [1, 120, 1], 'How many puffs.', { on: 'SteamOptions.puffs' }),
    classOf.number('life', 4, [0.5, 10], 'How long each puff lives, in seconds.', {
        on: 'SteamOptions.life'
    }),
    classOf.number('rise', 7, [0.5, 20], 'How high it rises.', { on: 'SteamOptions.rise' }),
    classOf.number('size', 2.5, [0.2, 6], 'How big a puff grows.', { on: 'SteamOptions.size' }),
    classOf.number('strength', 0.8, [0, 1], 'How much of what is behind each puff it hides.', {
        on: 'SteamOptions.strength (SteamEmitter.place)',
        live: true
    }),
    classOf.boolean('active', true, 'Whether the plume is drawn.', {
        on: 'SteamPlume.setActive',
        live: true
    })
];

const steam = onPlinth(
    'steam',
    'Steam',
    ({ scene, shaders }, v) => {
        const plume = new SteamEmitter({
            scene,
            shaders,
            name: 'exhibit-steam',
            options: {
                at: [num(v, 'atX'), num(v, 'atY'), num(v, 'atZ')],
                drift: [num(v, 'driftX'), num(v, 'driftZ')],
                puffs: num(v, 'puffs'),
                life: num(v, 'life'),
                rise: num(v, 'rise'),
                size: num(v, 'size'),
                strength: num(v, 'strength')
            }
        });
        return {
            update: (dt) => {
                plume.setActive(flag(v, 'active'));
                plume.place([num(v, 'atX'), num(v, 'atY'), num(v, 'atZ')], num(v, 'strength'));
                plume.update(dt);
            },
            dispose: plume.dispose
        };
    },
    undefined,
    { thing: 'SteamPlume', controls: steamControls }
);

// --- Window glass -----------------------------------------------------------------------------

const glassControls: readonly Control[] = [
    classOf.number('count', 1, [1, 8, 1], 'How many panes there is room for.', {
        on: 'PaneBatch constructor { panes }'
    }),
    classOf.number('lit', 1, [0, 1.5], 'How brightly lit, as what is round them.', {
        on: 'PaneBatch.place(lit)',
        live: true
    }),
    classOf.number('width', 5, [0.5, 10], 'A pane’s width.', { on: 'Pane.place(transform).scale[0]', live: true }),
    classOf.number('height', 3.5, [0.5, 8], 'A pane’s height.', { on: 'Pane.place(transform).scale[1]', live: true }),
    classOf.number('thickness', 0.05, [0.01, 1], 'A pane’s depth.', { on: 'Pane.place(transform).scale[2]', live: true }),
    classOf.number('raise', 3, [0, 8], 'How high the panes’ middle is.', { on: 'Pane.place(transform).position[1]', live: true }),
    classOf.number('turn', 0, [-180, 180, 5], 'Which way each faces, a turn about the vertical in degrees.', { on: 'Pane.place(transform).rotation[1]', live: true }),
    showcase.number('gap', 1, [0, 4], 'Space between panes, when there are several.', { live: true })
];

const glass = onPlinth(
    'glass',
    'Window glass',
    ({ scene, shaders }, v) => {
        const count = num(v, 'count');
        const items = Array.from({ length: count }, () => new Pane());
        const panes = new PaneBatch({ scene, shaders, name: 'exhibit-glass', panes: items });
        panes.setActive(true);
        return {
            update: (dt) => {
                const w = num(v, 'width');
                items.forEach((pane, i) => {
                    const x = (i - (count - 1) / 2) * (w + num(v, 'gap'));
                    pane.place({ position: [x, num(v, 'raise'), 0], rotation: [0, (num(v, 'turn') * Math.PI) / 180, 0], scale: [w, num(v, 'height'), num(v, 'thickness')] });
                });
                panes.place(num(v, 'lit'));
                panes.update(dt);
            },
            dispose: panes.dispose
        };
    },
    undefined,
    { thing: 'PaneBatch', controls: glassControls }
);

// --- Holograms --------------------------------------------------------------------------------

const hologramControls: readonly Control[] = [
    classOf.number('wide', 3, [0.5, 8], 'How wide each is.', { on: 'Hologram.wide' }),
    classOf.number('high', 4, [0.5, 8], 'How high each is.', { on: 'Hologram.high' }),
    classOf.color('tintA', hexOf([0.3, 0.8, 1]), 'The left one’s colour.', { on: 'Hologram.tint' }),
    classOf.color('tintB', hexOf([1, 0.3, 0.4]), 'The right one’s colour.', {
        on: 'Hologram.tint'
    }),
    classOf.number('atY', 3, [0, 8], 'Where each is placed: height.', { on: 'Hologram.place(transform).position[1]' }),
    classOf.number('turn', 0, [-180, 180, 5], 'Which way each looks, a turn about the vertical in degrees: 0 looks back at the viewer.', {
        on: 'Hologram.place(transform).rotation[1]'
    }),
    classOf.boolean('still', false, 'No ignition, for less motion.', {
        on: 'Holograms.power(since, still)',
        live: true
    }),
    showcase.number('apart', 4, [0, 10], 'How far each stands from the middle.', {}),
    showcase.boolean('replay', true, 'Switch them on again every few seconds, so the ignition is seen.', {
        live: true
    }),
    showcase.number('since', 3, [-1, 6], 'With replay off: how long ago they were switched on.', {
        live: true
    }),
    showcase.number('stagger', 0.6, [0, 3], 'Seconds between one switching on and the next.', {
        live: true
    })
];

const holograms = onPlinth(
    'holograms',
    'Holograms',
    ({ scene, shaders }, v) => {
        const [wide, high, atY, apart] = ['wide', 'high', 'atY', 'apart'].map((n) => num(v, n));
        const turn = (num(v, 'turn') * Math.PI) / 180;
        const hung = (x: number, tint: [number, number, number]) =>
            new Hologram({ transform: { position: [x, atY, 0], rotation: [0, Math.PI + turn, 0], scale: [wide, high, 1] }, tint });
        const field = new HologramBatch({
            scene,
            shaders,
            name: 'exhibit-holograms',
            holograms: [hung(-apart, rgbOf(v.tintA)), hung(apart, rgbOf(v.tintB))]
        });
        let time = 0;
        return {
            update: (dt) => {
                time += dt;
                const base = flag(v, 'replay') ? (time % LOOP) - 0.5 : num(v, 'since');
                field.power((i) => base - i * num(v, 'stagger'), flag(v, 'still'));
                field.update(dt);
            },
            setActive: field.setActive,
            dispose: field.dispose
        };
    },
    undefined,
    { thing: 'HologramBatch', controls: hologramControls }
);

// --- Screens ----------------------------------------------------------------------------------

const screenControls: readonly Control[] = [
    classOf.number('wide', 4, [1, 8], 'How wide each is.', { on: 'Screen.wide' }),
    classOf.number('high', 3, [1, 8], 'How high each is.', { on: 'Screen.high' }),
    classOf.number('height', 3, [0, 8], 'How high their middles are.', { on: 'Screen.at[1]' }),
    classOf.select('showsLeft', 'talker', ['talker', 'eye'], 'Who is on the left one.', {
        on: 'Screen.shows'
    }),
    classOf.select('showsRight', 'eye', ['talker', 'eye'], 'Who is on the right one.', {
        on: 'Screen.shows'
    }),
    classOf.number('seedLeft', 0.2, [0, 1], 'The left one’s own: who is on it, when they speak.', {
        on: 'Screen.seed'
    }),
    classOf.number('seedRight', 0.7, [0, 1], 'The right one’s own: who is on it, when they speak.', {
        on: 'Screen.seed'
    }),
    classOf.number('on', 1, [0, 1], 'How far it has come on (dark to whole).', {
        on: 'ScreenState.on',
        live: true
    }),
    classOf.number('look', 0, [0, 1], 'How far it has turned to look at you.', {
        on: 'ScreenState.look',
        live: true
    }),
    classOf.number('anger', 0, [0, 1], 'How far it has gone red.', {
        on: 'ScreenState.anger',
        live: true
    }),
    showcase.number('apart', 4, [1, 10], 'How far each stands from the middle.', {}),
    showcase.boolean('autoplay', true, 'Come on, look and go angry on a loop; off, the three above are yours.', {
        live: true
    })
];

const screens = onPlinth(
    'screens',
    'Screens',
    ({ scene, shaders }, v) => {
        const [wide, high, height, apart] = ['wide', 'high', 'height', 'apart'].map((n) => num(v, n));
        const shows = (name: string) => String(v[name]) as 'talker' | 'eye';
        const wall = new ScreenBatch({
            scene,
            shaders,
            name: 'exhibit-screens',
            screens: [
                new Screen({ at: [-apart, height, 0], facing: [0, -1], wide, high, shows: shows('showsLeft'), seed: num(v, 'seedLeft') }),
                new Screen({ at: [apart, height, 0], facing: [0, -1], wide, high, shows: shows('showsRight'), seed: num(v, 'seedRight') })
            ]
        });
        let time = 0;
        return {
            update: (dt) => {
                time += dt;
                // they come on, turn to look, and go angry, one after the other
                const phase = (time % LOOP) / LOOP;
                wall.set(() =>
                    flag(v, 'autoplay') ? { on: Math.min(1, phase * 4), look: phase, anger: phase * phase } : { on: num(v, 'on'), look: num(v, 'look'), anger: num(v, 'anger') }
                );
                wall.update(dt);
            },
            setActive: wall.setActive,
            dispose: wall.dispose
        };
    },
    undefined,
    { thing: 'ScreenBatch', controls: screenControls }
);

// --- Neon signs -------------------------------------------------------------------------------

const SIGNS = [
    {
        id: 'open',
        text: 'OPEN ALL NIGHT',
        vertical: false,
        size: 1.4,
        x: 0,
        colour: [1, 0.2, 0.45],
        flicker: 1
    },
    {
        id: 'noodles',
        text: 'NOODLES',
        vertical: true,
        size: 1.2,
        x: -6,
        colour: [0.2, 0.9, 1],
        flicker: 0
    },
    {
        id: 'jp',
        text: 'ラーメン',
        vertical: true,
        size: 1.2,
        x: 6,
        colour: [1, 0.6, 0.2],
        flicker: 2
    }
] as const;

const neonControls: readonly Control[] = SIGNS.flatMap((s) => [
    classOf.text(`${s.id}Text`, s.text, `The ${s.id} sign’s words.`, { on: 'NeonSign.text' }),
    classOf.boolean(`${s.id}Vertical`, s.vertical, `Read the ${s.id} sign top to bottom.`, {
        on: 'NeonSign.vertical'
    }),
    classOf.number(`${s.id}Size`, s.size, [0.4, 3], `The height of one character of the ${s.id} sign.`, {
        on: 'NeonSign.size'
    }),
    classOf.color(`${s.id}Colour`, hexOf([...s.colour]), `The ${s.id} sign’s colour.`, {
        on: 'NeonState.colour',
        live: true
    }),
    classOf.number(`${s.id}Lit`, 1, [0, 1], `How lit the ${s.id} sign is (dark to full).`, {
        on: 'NeonState.lit',
        live: true
    }),
    classOf.select(`${s.id}Flicker`, String(s.flicker), ['0', '1', '2'], `0 steady, 1 catches now and then, 2 keeps its own time (${s.id}).`, {
        on: 'NeonState.flicker',
        live: true
    }),
    showcase.number(`${s.id}X`, s.x, [-12, 12], `Where the ${s.id} sign hangs, across.`, {
        live: true
    })
]);

const neon = onPlinth(
    'neon',
    'Neon signs',
    ({ scene, shaders }, v) => {
        const signs = new NeonBatch({
            scene,
            shaders,
            name: 'exhibit-neon',
            signs: SIGNS.map(
                (s) =>
                    new NeonSign({
                        id: s.id,
                        text: String(v[`${s.id}Text`]),
                        vertical: flag(v, `${s.id}Vertical`),
                        size: num(v, `${s.id}Size`)
                    })
            ),
            font: { family: 'Noto Sans JP Signs', url: '/fonts/noto-sans-jp-subset.woff2' }
        });
        signs.setActive(true);
        return {
            update: (dt) => {
                signs.show(
                    SIGNS.map((s): NeonState => ({
                        id: s.id,
                        at: [num(v, `${s.id}X`), 4, 0],
                        across: [1, 0],
                        out: [0, 1],
                        colour: rgbOf(v[`${s.id}Colour`]),
                        lit: num(v, `${s.id}Lit`),
                        flicker: Number(v[`${s.id}Flicker`]) as 0 | 1 | 2
                    }))
                );
                signs.update(dt);
            },
            dispose: signs.dispose
        };
    },
    undefined,
    { thing: 'NeonBatch', controls: neonControls }
);

// --- Falling debris ---------------------------------------------------------------------------

const debrisControls: readonly Control[] = [
    classOf.number('capacity', 24, [1, 200, 1], 'The most chunks it can draw.', {
        on: 'FallDebris constructor (capacity)'
    }),
    classOf.number('size', 0.5, [0.1, 2], 'A chunk’s size (the base; they vary around it).', {
        on: 'Chunk.size',
        live: true
    }),
    classOf.number('spin', 1, [0, 8], 'How fast chunks turn (the base).', {
        on: 'Chunk.spin',
        live: true
    }),
    showcase.number('count', 24, [0, 200, 1], 'How many chunks it is asked to draw (past capacity, none more).', {
        live: true
    }),
    showcase.number('spread', 4, [0.5, 12], 'How wide the chunks start out.', { live: true }),
    showcase.number('height', 12, [2, 30], 'How high they fall from.', { live: true }),
    showcase.number('fall', 3, [0.5, 10], 'Seconds a fall takes before it starts again.', {
        live: true
    })
];

const debris = onPlinth(
    'debris',
    'Falling debris',
    ({ scene, shaders }, v) => {
        const rubble = new DebrisEmitter({ scene, shaders, capacity: num(v, 'capacity') });
        let time = 0;
        return {
            update: (dt) => {
                time += dt;
                const fall = (time % num(v, 'fall')) / num(v, 'fall');
                const [spread, height] = [num(v, 'spread'), num(v, 'height')];
                const chunks: ChunkSpec[] = Array.from({ length: num(v, 'count') }, (_, i) => ({
                    at: [Math.sin(i * 2.4) * spread, height - fall * height * (0.6 + (i % 5) * 0.1), Math.cos(i * 1.7) * spread],
                    spin: time * (num(v, 'spin') + (i % 4)),
                    size: num(v, 'size') + (i % 3) * 0.25
                }));
                rubble.place(chunks);
            },
            dispose: rubble.dispose
        };
    },
    undefined,
    { thing: 'FallDebris', controls: debrisControls }
);

// --- What the shot takes -----------------------------------------------------------------------

const dissolveControls: readonly Control[] = [
    classOf.number('capacity', 256, [32, 1024, 1], 'How many cubes it can draw at once.', {
        on: 'Dissolve constructor (capacity)'
    }),
    classOf.boolean('reduced', false, 'Reduced motion: the body fades to the beam’s colour; nothing shrinks or flies.', {
        on: 'Dissolve constructor (reduced)'
    }),
    showcase.number('bodies', 3, [1, 8, 1], 'How many bodies are taken at once.', { live: true }),
    showcase.number('gap', 1.2, [0.2, 4], 'Seconds between one being taken and the next.', { live: true })
];

const dissolve = onPlinth(
    'dissolve',
    'What the shot takes',
    ({ scene, shaders }, v) => {
        const taken = new Dissolve({ scene, shaders, capacity: num(v, 'capacity'), reduced: flag(v, 'reduced') });
        let time = 0;
        let begun = 0;
        return {
            update: (dt) => {
                time += dt;
                // one after another, in a row, each begun in its turn
                while (begun < num(v, 'bodies') && time >= begun * num(v, 'gap')) {
                    taken.begin(400 + begun, [(begun - (num(v, 'bodies') - 1) / 2) * 1.2, 0, 0]);
                    begun++;
                }
                if (time > num(v, 'bodies') * num(v, 'gap') + 1.5) [time, begun] = [0, 0];
                taken.step(dt);
            },
            dispose: taken.dispose
        };
    },
    undefined,
    { thing: 'Dissolve', controls: dissolveControls }
);

// --- What the visor has hold of ------------------------------------------------------------------

const targetControls: readonly Control[] = [
    classOf.number('capacity', 8, [1, 16, 1], 'How many it can outline at once.', { on: 'TargetField constructor (capacity)' }),
    showcase.number('height', 4, [0, 8], 'How high the middle of what is outlined is above the floor.', { live: true }),
    showcase.boolean('attack', false, 'Outlined as an attack’s: hard red, pulsing. Off: scanned, cyan, bands of light running up and down it.', { live: true })
];

const target = onPlinth(
    'target',
    'What the visor has hold of',
    ({ scene, shaders }, v) => {
        const field = new TargetField({ scene, shaders, capacity: num(v, 'capacity') });
        return {
            update: (dt) => field.show([{ at: [0, num(v, 'height'), 0], mode: flag(v, 'attack') ? 'attack' : 'scan' }], dt),
            dispose: field.dispose
        };
    },
    undefined,
    { thing: 'TargetField', controls: targetControls }
);

export const effectExhibits: readonly Exhibit[] = [beam, steam, glass, holograms, screens, neon, debris, dissolve, target];
