<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { controlsOf, showing } from '#lib/_storybook/stage/plinth';
    import StageView from '#lib/_storybook/stage/StageView.svelte';
    import { cityStructures } from './CityStructures.exhibits';

    /** Show the code as written: Storybook's Svelte source step would otherwise blank it. */
    const keep = (code: string) => code;

    const { Story } = defineMeta({
        title: 'shaders/City',
        component: StageView,
        tags: ['autodocs'],
        parameters: {
            docs: {
                description: {
                    component:
                        'Every voxel structure of the city, one at a time: wards, wall, skyline, pods, lattice.\n\nEach shader of this part, seen through the class that draws with it. Open a story\u0027s Docs for where its code is and how the game uses it; the Source tab shows the code that builds it.\n\nIn `src/lib/visit/city/metropolis/_stories`: `pods`.'
                }
            }
        },
        args: { gameRig: false, whole: true }
    });
</script>

<Story
    name="pods"
    args={showing(cityStructures, 'pods')}
    argTypes={controlsOf(cityStructures, 'pods')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/city/metropolis/_stories/CityStructures.exhibits.ts` (id `pods`).\n\n**`allPodCells`**: Every pod, every crown, and the tower\u0027s rings.\n\n- Where: `src/lib/visit/city/metropolis/build/pods.ts:143`\n- Used by: `src/lib/visit/city/metropolis/build/city-parts.ts`, `src/lib/visit/city/metropolis/metropolis.ts`, `src/lib/visit/city/metropolis/nav/nav.ts`\n\n**`POD_SLOTS`**: The most machines the shader\u0027s table of states holds (the seed is read as `floor(seed * 64)`).\n\n- Where: `src/lib/visit/city/metropolis/build/pods.ts:25`\n- Used by: `src/lib/visit/city/metropolis/build/city-parts.ts`, `src/lib/visit/city/metropolis/metropolis.ts`'
            },
            source: {
                type: 'code',
                code: 'import { allPodCells } from \u0027#lib/visit/city/metropolis/build/pods\u0027;\nimport { POD_SLOTS } from \u0027#lib/visit/city/metropolis/build/pods\u0027;\n\n    cellsExhibit(\u0027pods\u0027, \u0027Pods\u0027, allPodCells, { shader: \u0027pods\u0027, states: POD_SLOTS * 2 })\n];\n\n// #lib/visit/city/metropolis/build/pods\nexport const allPodCells = (): Cell[] => [...PODS.flatMap(podCells), ...BUILDINGS.flatMap(crownCells), ...ringCells()];\n\n// #lib/visit/city/metropolis/build/pods\nexport const POD_SLOTS = 64;',
                transform: keep
            }
        }
    }}
/>
