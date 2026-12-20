<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { controlsOf, showing } from '#lib/_storybook/stage/plinth';
    import StageView from '#lib/_storybook/stage/StageView.svelte';
    import { citadelExhibits } from './Citadel.exhibits';

    /** Show the code as written: Storybook's Svelte source step would otherwise blank it. */
    const keep = (code: string) => code;

    const { Story } = defineMeta({
        title: 'shaders/Citadel',
        component: StageView,
        tags: ['autodocs'],
        parameters: {
            docs: {
                description: {
                    component:
                        'The rock every ward stands on, alone: the `monolith` shader.\n\nEach shader of this part, seen through the class that draws with it. Open a story\u0027s Docs for where its code is and how the game uses it; the Source tab shows the code that builds it.\n\nIn `src/lib/visit/city/metropolis/_stories`: `monolith`.'
                }
            }
        },
        args: { gameRig: false, whole: true }
    });
</script>

<Story
    name="monolith"
    args={showing(citadelExhibits, 'citadel')}
    argTypes={controlsOf(citadelExhibits, 'citadel')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/city/metropolis/_stories/Citadel.exhibits.ts` (id `citadel`).\n\n**`Plinth`**: A stage part made of the floor and these pieces.\n\n- Where: `src/lib/_storybook/stage/plinth.ts:48`\n- Used by: `src/lib/_storybook/stage/structures.ts`\n\n**`Citadel`**: The rock every ward stands on, and the shoreline it gives the water: pure shapes (a height for each column, drawn on the sea\u0027s 1-unit grid) and the manager that draws them with the `monolith` shader. The structures themselves are the living lattice (`spires.ts`).\n\n- Where: `src/lib/visit/city/metropolis/skyline/citadel.ts:133`\n- Used by: `src/lib/visit/city/metropolis/build/city-parts.ts`\n\n**`buildCitadelVoxels`**: Voxelise the rock every ward stands on into translation matrices. It stops to let the page paint between pieces.\n\n- Where: `src/lib/visit/city/metropolis/skyline/citadel.ts:96`\n- Used by: only this story\n\n**`createStormState`**: no description yet.\n\n- Where: `src/lib/visit/city/metropolis/weather/storm.ts:12`\n- Used by: `src/lib/visit/city/metropolis/metropolis.ts`'
            },
            source: {
                type: 'code',
                code: 'import { Plinth } from \u0027#lib/_storybook/stage/plinth\u0027;\nimport { Citadel } from \u0027#lib/visit/city/metropolis/skyline/citadel\u0027;\nimport { buildCitadelVoxels } from \u0027#lib/visit/city/metropolis/skyline/citadel\u0027;\nimport { createStormState } from \u0027#lib/visit/city/metropolis/weather/storm\u0027;\n\n    id: \u0027citadel\u0027,\n    title: \u0027Citadel rock\u0027,\n    pose: { position: [0, 160, -420], target: [0, 0, 0] },\n    thing: \u0027CitadelManager\u0027,\n    controls,\n    build: async ({ scene, shaders }: StageWorld, v = {}) => {\n        const rock = new Citadel({ scene, shaders, voxels: await buildCitadelVoxels() });\n        const storm = createStormState();\n        let time = 0;\n        // no plinth floor: the rock is the ground\n        return new Plinth({\n            scene,\n            floor: false,\n            pieces: [\n                {\n                    update: (dt) => {\n                        time += dt;\n                        storm.flash = v.strobe ? Math.max(0, 1 - ((time % 5) / 5) * 6) : Number(v.flash ?? 0);\n                        storm.position = [Number(v.strikeX ?? 0), Number(v.strikeY ?? 200), Number(v.strikeZ ?? 0)];\n                        rock.update(dt, storm);\n                    },\n                    dispose: rock.dispose\n                }\n            ]\n        });\n    }\n};\n\n// #lib/visit/city/metropolis/skyline/citadel\nexport const buildCitadelVoxels = async () => {\n    const voxels: Vec3Tuple[] = [];\n    for (const f of C.footprint) {\n        voxels.push(...shelfAround(f));\n        await breathe();\n    }\n    const matrices = new Float32Array(voxels.length * 16);\n    voxels.forEach(([x, y, z], i) => translationToArray(x, y, z, matrices, i * 16));\n    return { matrices, count: voxels.length };\n};\n\n// #lib/visit/city/metropolis/weather/storm\nexport const createStormState = (): StormState => ({ flash: 0, position: [0, 0, 0] });',
                transform: keep
            }
        }
    }}
/>
