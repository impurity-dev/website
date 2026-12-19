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
                        'The city\u0027s weather alone: rain, the sea\u0027s spray and the sea.\n\nEach shader of this part, seen through the class that draws with it. Open a story\u0027s Docs for where its code is and how the game uses it; the Source tab shows the code that builds it.\n\nIn `src/lib/visit/city/metropolis`: `ocean`, `spray`, `rain`.'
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
                story: 'Made in `src/lib/visit/city/metropolis/Weather.exhibits.ts` (id `ocean`).\n\n**`VoxelFactory`**: Factory for unit-cube voxel meshes. Lite meshes are plain data that callers add to (and remove from) the scene themselves, so each consumer owns the voxel it receives.\n\n- Where: `src/lib/engine/voxels/manager.ts:7`\n- Used by: `src/lib/_storybook/stage/structures.ts`, `src/lib/engine/voxels/jointed-figures.ts`, `src/lib/engine/voxels/movers.ts`, `src/lib/engine/voxels/place-skin.ts`, `src/lib/visit/arcade/arcade-set.ts`, `src/lib/visit/city/places/place-realm.ts`\n\n**`Ocean`**: no description yet.\n\n- Where: `src/lib/visit/city/metropolis/weather/ocean.ts:132`\n- Used by: `src/lib/visit/city/metropolis/metropolis.ts`'
            },
            source: {
                type: 'code',
                code: 'import { VoxelFactory } from \u0027#lib/engine/voxels/manager\u0027;\nimport { Ocean } from \u0027#lib/visit/city/metropolis/weather/ocean\u0027;\n\nconst ocean = onPlinth(\n\t\u0027ocean\u0027,\n\t\u0027Ocean\u0027,\n\t({ scene, shaders }, v) => {\n\t\tconst sea = new Ocean({\n\t\t\tscene,\n\t\t\tshaders,\n\t\t\tvoxelManager: new VoxelFactory({ engine: scene.surface.engine }),\n\t\t\tsize: Number(v.size),\n\t\t\tspacing: Number(v.spacing)\n\t\t});\n\t\tconst storm = flashing(v);\n\t\tsea.setActive(true);\n\t\treturn { update: (dt) => sea.update(dt, storm(dt)), dispose: sea.dispose };\n\t},\n\t{ position: [0, 14, -40], target: [0, 0, 0] },\n\t{ thing: \u0027OceanManager\u0027, controls: oceanControls }\n);',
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
                story: 'Made in `src/lib/visit/city/metropolis/Weather.exhibits.ts` (id `spray`).\n\n**`SprayEmitter`**: no description yet.\n\n- Where: `src/lib/visit/city/metropolis/weather/spray.ts:88`\n- Used by: `src/lib/visit/city/metropolis/metropolis.ts`'
            },
            source: {
                type: 'code',
                code: 'import { SprayEmitter } from \u0027#lib/visit/city/metropolis/weather/spray\u0027;\n\nconst spray = onPlinth(\n\t\u0027spray\u0027,\n\t\u0027Sea spray\u0027,\n\t({ scene, shaders }, v) => {\n\t\tconst mist = new SprayEmitter({ scene, shaders });\n\t\tconst storm = flashing(v);\n\t\tmist.setActive(true);\n\t\treturn { update: (dt) => mist.update(dt, storm(dt)), dispose: mist.dispose };\n\t},\n\tundefined,\n\t{ thing: \u0027SprayManager\u0027, controls: stormControls }\n);',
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
                story: 'Made in `src/lib/visit/city/metropolis/Weather.exhibits.ts` (id `rain`).\n\n**`RainEmitter`**: Rain that falls round the eyes wherever they are, a streak at a time (restored for the street).\n\n- Where: `src/lib/visit/city/metropolis/weather/rain.ts:88`\n- Used by: `src/lib/visit/city/metropolis/metropolis.ts`'
            },
            source: {
                type: 'code',
                code: 'import { RainEmitter } from \u0027#lib/visit/city/metropolis/weather/rain\u0027;\n\nconst rain = onPlinth(\n\t\u0027rain\u0027,\n\t\u0027Rain\u0027,\n\t({ scene, shaders }, v) => {\n\t\tconst streaks = new RainEmitter({\n\t\t\tscene,\n\t\t\tshaders,\n\t\t\toptions: {\n\t\t\t\tcount: Number(v.count),\n\t\t\t\tradius: Number(v.radius),\n\t\t\t\theight: Number(v.height),\n\t\t\t\tbelow: Number(v.below),\n\t\t\t\tspeed: Number(v.speed),\n\t\t\t\twind: [Number(v.windX), Number(v.windZ)],\n\t\t\t\tthickness: Number(v.thickness),\n\t\t\t\tlength: Number(v.length)\n\t\t\t}\n\t\t});\n\t\tconst storm = flashing(v);\n\t\tstreaks.setActive(true);\n\t\treturn { update: (dt) => streaks.update(dt, storm(dt)), dispose: streaks.dispose };\n\t},\n\tundefined,\n\t{ thing: \u0027RainManager\u0027, controls: rainControls }\n);',
                transform: keep
            }
        }
    }}
/>
