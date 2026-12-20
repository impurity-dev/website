/** The city's weather alone: rain, the sea's spray and the sea. */
import { controlsFor, type Control, type Values } from '#lib/_storybook/stage/controls';
import { onPlinth, type Exhibit } from '#lib/_storybook/stage/plinth';
import { VoxelFactory } from '#lib/engine/voxels/lattice/factory';
import { Ocean } from '#lib/visit/city/metropolis/weather/ocean';
import { RAIN, RainEmitter } from '#lib/visit/city/metropolis/weather/rain';
import { SprayEmitter } from '#lib/visit/city/metropolis/weather/spray';
import { createStormState, type StormState } from '#lib/visit/city/metropolis/weather/storm';

const classOf = controlsFor('class');
const showcase = controlsFor('showcase');

/** What the storm does to each piece (`StormState`): the same for rain, spray and sea. */
const stormControls: readonly Control[] = [
    classOf.number('flash', 0, [0, 1], 'Brightness of the flash the pieces are lit by.', {
        on: 'StormState.flash',
        live: true
    }),
    classOf.number('strikeX', 0, [-60, 60], 'Where the light comes from: across.', {
        on: 'StormState.position[0]',
        live: true
    }),
    classOf.number('strikeY', 30, [0, 80], 'Where the light comes from: height.', {
        on: 'StormState.position[1]',
        live: true
    }),
    classOf.number('strikeZ', 0, [-60, 60], 'Where the light comes from: depth.', {
        on: 'StormState.position[2]',
        live: true
    }),
    showcase.boolean('strobe', true, 'Flash every few seconds, so the light the storm throws is seen; off, the flash above is yours.', {
        live: true
    }),
    showcase.number('every', 5, [1, 12], 'With strobe: seconds between flashes.', { live: true })
];

/** The storm as the controls say, each frame. */
const flashing = (v: Values) => {
    const storm = createStormState();
    let time = 0;
    return (dt: number): StormState => {
        time += dt;
        const every = Number(v.every);
        storm.flash = v.strobe ? Math.max(0, 1 - ((time % every) / every) * 6) : Number(v.flash);
        storm.position = [Number(v.strikeX), Number(v.strikeY), Number(v.strikeZ)];
        return storm;
    };
};

const rainControls: readonly Control[] = [
    classOf.number('count', RAIN.count, [100, 30000, 100], 'How many streaks.', {
        on: 'RainOptions.count'
    }),
    classOf.number('radius', RAIN.radius, [5, 100], 'Rain fills a box of this radius round the camera.', {
        on: 'RainOptions.radius'
    }),
    classOf.number('height', RAIN.height, [5, 120], 'How tall the box of rain is.', {
        on: 'RainOptions.height'
    }),
    classOf.number('below', RAIN.below, [0, 60], 'How far under the camera it starts.', {
        on: 'RainOptions.below'
    }),
    classOf.number('speed', RAIN.speed, [1, 100], 'Mean fall speed, units a second.', {
        on: 'RainOptions.speed'
    }),
    classOf.number('windX', RAIN.wind[0], [-20, 20], 'Wind across, units a second.', {
        on: 'RainOptions.wind[0]'
    }),
    classOf.number('windZ', RAIN.wind[1], [-20, 20], 'Wind along, units a second.', {
        on: 'RainOptions.wind[1]'
    }),
    classOf.number('thickness', RAIN.thickness, [0.005, 0.2], 'A streak’s cross-section.', {
        on: 'RainOptions.thickness'
    }),
    classOf.number('length', RAIN.length, [0.2, 8], 'A streak’s length.', {
        on: 'RainOptions.length'
    }),
    ...stormControls
];

const rain = onPlinth(
    'rain',
    'Rain',
    ({ scene, shaders }, v) => {
        const streaks = new RainEmitter({
            scene,
            shaders,
            options: {
                count: Number(v.count),
                radius: Number(v.radius),
                height: Number(v.height),
                below: Number(v.below),
                speed: Number(v.speed),
                wind: [Number(v.windX), Number(v.windZ)],
                thickness: Number(v.thickness),
                length: Number(v.length)
            }
        });
        const storm = flashing(v);
        streaks.setActive(true);
        return { update: (dt) => streaks.update(dt, storm(dt)), dispose: streaks.dispose };
    },
    undefined,
    { thing: 'RainManager', controls: rainControls }
);

const spray = onPlinth(
    'spray',
    'Sea spray',
    ({ scene, shaders }, v) => {
        const mist = new SprayEmitter({ scene, shaders });
        const storm = flashing(v);
        mist.setActive(true);
        return { update: (dt) => mist.update(dt, storm(dt)), dispose: mist.dispose };
    },
    undefined,
    { thing: 'SprayManager', controls: stormControls }
);

const oceanControls: readonly Control[] = [
    classOf.number('size', 30, [4, 80, 1], 'How many cells across the sea is.', {
        on: 'OceanManagerProps.size'
    }),
    classOf.number('spacing', 3, [1, 8], 'How far apart the cells are.', {
        on: 'OceanManagerProps.spacing'
    }),
    ...stormControls
];

const ocean = onPlinth(
    'ocean',
    'Ocean',
    ({ scene, shaders }, v) => {
        const sea = new Ocean({
            scene,
            shaders,
            voxelManager: new VoxelFactory({ engine: scene.surface.engine }),
            size: Number(v.size),
            spacing: Number(v.spacing)
        });
        const storm = flashing(v);
        sea.setActive(true);
        return { update: (dt) => sea.update(dt, storm(dt)), dispose: sea.dispose };
    },
    { position: [0, 14, -40], target: [0, 0, 0] },
    { thing: 'OceanManager', controls: oceanControls }
);

export const weatherExhibits: readonly Exhibit[] = [rain, spray, ocean];
