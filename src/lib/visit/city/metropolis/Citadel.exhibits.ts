/** The rock every ward stands on, alone: the `monolith` shader. */
import { controlsFor, type Control } from '#lib/_storybook/stage/controls';
import { Plinth, type Exhibit } from '#lib/_storybook/stage/plinth';
import type { StageWorld } from '#lib/_storybook/stage/stage';
import { Citadel, buildCitadelVoxels } from '#lib/visit/city/metropolis/skyline/citadel';
import { createStormState } from '#lib/visit/city/metropolis/weather/storm';

const classOf = controlsFor('class');
const showcase = controlsFor('showcase');

const controls: readonly Control[] = [
    classOf.number('flash', 0, [0, 1], 'Brightness of the flash the rock is lit by.', {
        on: 'StormState.flash',
        live: true
    }),
    classOf.number('strikeX', 0, [-300, 300], 'Where the light comes from: across.', {
        on: 'StormState.position[0]',
        live: true
    }),
    classOf.number('strikeY', 200, [0, 500], 'Where the light comes from: height.', {
        on: 'StormState.position[1]',
        live: true
    }),
    classOf.number('strikeZ', 0, [-300, 300], 'Where the light comes from: depth.', {
        on: 'StormState.position[2]',
        live: true
    }),
    showcase.boolean('strobe', false, 'Flash every few seconds so the rock is seen lit; off, the flash above is yours.', {
        live: true
    })
];

const citadel: Exhibit = {
    id: 'citadel',
    title: 'Citadel rock',
    pose: { position: [0, 160, -420], target: [0, 0, 0] },
    thing: 'CitadelManager',
    controls,
    build: async ({ scene, shaders }: StageWorld, v = {}) => {
        const rock = new Citadel({ scene, shaders, voxels: await buildCitadelVoxels() });
        const storm = createStormState();
        let time = 0;
        // no plinth floor: the rock is the ground
        return new Plinth({
            scene,
            floor: false,
            pieces: [
                {
                    update: (dt) => {
                        time += dt;
                        storm.flash = v.strobe ? Math.max(0, 1 - ((time % 5) / 5) * 6) : Number(v.flash ?? 0);
                        storm.position = [Number(v.strikeX ?? 0), Number(v.strikeY ?? 200), Number(v.strikeZ ?? 0)];
                        rock.update(dt, storm);
                    },
                    dispose: rock.dispose
                }
            ]
        });
    }
};

export const citadelExhibits: readonly Exhibit[] = [citadel];
