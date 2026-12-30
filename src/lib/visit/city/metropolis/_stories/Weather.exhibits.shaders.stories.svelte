<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { controlsOf, showing } from '#lib/_storybook/stage/plinth';
    import StageView from '#lib/_storybook/stage/StageView.svelte';
    import { weatherExhibits } from './Weather.exhibits';

    /** Show the code as written: Storybook's Svelte source step would otherwise blank it. */
    const keep = (code: string) => code;

    const { Story } = defineMeta({
        title: 'shaders/Weather',
        component: StageView,
        tags: ['autodocs'],
        parameters: {
            docs: {
                description: {
                    component:
                        'The city\u0027s weather alone: rain, the sea\u0027s spray and the sea.\n\nEach shader of this part, seen through the class that draws with it. Open a story\u0027s Docs for where its code is and how the game uses it; the Source tab shows the code that builds it.\n\nIn `src/lib/visit/city/metropolis/_stories`: `ocean`, `spray`, `rain`.'
                }
            }
        },
        args: { gameRig: false, whole: true }
    });
</script>

<Story
    name="ocean"
    args={showing(weatherExhibits, 'ocean')}
    argTypes={controlsOf(weatherExhibits, 'ocean')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/city/metropolis/_stories/Weather.exhibits.ts` (id `ocean`).\n\n**`VoxelFactory`**: Factory for unit-cube voxel meshes. Lite meshes are plain data that callers add to (and remove from) the scene themselves, so each consumer owns the voxel it receives.\n\n- Where: `src/lib/engine/voxels/lattice/factory.ts:13`\n- Used by: `src/lib/_storybook/stage/stage.ts`, `src/lib/_test/voxels.ts`, `src/lib/app/game/services.ts`\n\n**`Ocean`**: no description yet.\n\n- Where: `src/lib/visit/city/metropolis/weather/ocean.ts:109`\n- Used by: `src/lib/visit/city/metropolis/build/city-parts.ts`'
            },
            source: {
                type: 'code',
                code: 'import { VoxelFactory } from \u0027#lib/engine/voxels/lattice/factory\u0027;\nimport { Ocean } from \u0027#lib/visit/city/metropolis/weather/ocean\u0027;\n\n    \u0027ocean\u0027,\n    \u0027Ocean\u0027,\n    ({ scene, shaders }, v) => {\n        const sea = new Ocean({\n            scene,\n            shaders,\n            voxelManager: new VoxelFactory({ engine: scene.surface.engine }),\n            size: Number(v.size),\n            spacing: Number(v.spacing)\n        });\n        const storm = flashing(v);\n        sea.setActive(true);\n        return { update: (dt) => sea.update(dt, storm(dt)), dispose: sea.dispose };\n    },\n    { position: [0, 14, -40], target: [0, 0, 0] },\n    { thing: \u0027OceanManager\u0027, controls: oceanControls }\n);',
                transform: keep
            }
        }
    }}
/>
<Story
    name="spray"
    args={showing(weatherExhibits, 'spray')}
    argTypes={controlsOf(weatherExhibits, 'spray')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/city/metropolis/_stories/Weather.exhibits.ts` (id `spray`).\n\n**`SprayEmitter`**: no description yet.\n\n- Where: `src/lib/visit/city/metropolis/weather/spray.ts:106`\n- Used by: `src/lib/visit/city/metropolis/build/city-parts.ts`'
            },
            source: {
                type: 'code',
                code: 'import { SprayEmitter } from \u0027#lib/visit/city/metropolis/weather/spray\u0027;\n\n    \u0027spray\u0027,\n    \u0027Sea spray\u0027,\n    ({ scene, shaders }, v) => {\n        const mist = new SprayEmitter({ scene, shaders });\n        const storm = flashing(v);\n        mist.setActive(true);\n        return { update: (dt) => mist.update(dt, storm(dt)), dispose: mist.dispose };\n    },\n    undefined,\n    { thing: \u0027SprayManager\u0027, controls: stormControls }\n);',
                transform: keep
            }
        }
    }}
/>
<Story
    name="rain"
    args={showing(weatherExhibits, 'rain')}
    argTypes={controlsOf(weatherExhibits, 'rain')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/city/metropolis/_stories/Weather.exhibits.ts` (id `rain`).\n\n**`RainEmitter`**: Rain that falls round the eyes wherever they are, a streak at a time (restored for the street).\n\n- Where: `src/lib/visit/city/metropolis/weather/rain.ts:79`\n- Used by: `src/lib/visit/city/metropolis/build/city-parts.ts`'
            },
            source: {
                type: 'code',
                code: 'import { RainEmitter } from \u0027#lib/visit/city/metropolis/weather/rain\u0027;\n\n    \u0027rain\u0027,\n    \u0027Rain\u0027,\n    ({ scene, shaders }, v) => {\n        const streaks = new RainEmitter({\n            scene,\n            shaders,\n            options: {\n                count: Number(v.count),\n                radius: Number(v.radius),\n                height: Number(v.height),\n                below: Number(v.below),\n                speed: Number(v.speed),\n                wind: [Number(v.windX), Number(v.windZ)],\n                thickness: Number(v.thickness),\n                length: Number(v.length)\n            }\n        });\n        const storm = flashing(v);\n        streaks.setActive(true);\n        return { update: (dt) => streaks.update(dt, storm(dt)), dispose: streaks.dispose };\n    },\n    undefined,\n    { thing: \u0027RainManager\u0027, controls: rainControls }\n);',
                transform: keep
            }
        }
    }}
/>
