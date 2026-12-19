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
                        'The rock every ward stands on, alone: the `monolith` shader.\n\nEach shader of this part, seen through the class that draws with it. Open a story\u0027s Docs for where its code is and how the game uses it; the Source tab shows the code that builds it.\n\nIn `src/lib/visit/city/metropolis`: `monolith`.'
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
                story: 'Made in `src/lib/visit/city/metropolis/Citadel.exhibits.ts` (id `citadel`).\n\n**`Plinth`**: A stage part made of the floor and these pieces.\n\n- Where: `src/lib/_storybook/stage/plinth.ts:46`\n- Used by: `src/lib/_storybook/stage/structures.ts`\n\n**`Citadel`**: The rock every ward stands on, and the shoreline it gives the water: pure shapes (a height for each column, drawn on the sea\u0027s 1-unit grid) and the manager that draws them with the `monolith` shader. The structures themselves are the living lattice (`spires.ts`).\n\n- Where: `src/lib/visit/city/metropolis/skyline/citadel.ts:156`\n- Used by: `src/lib/visit/city/metropolis/metropolis.ts`\n\n**`buildCitadelVoxels`**: Voxelise the rock every ward stands on into translation matrices. It stops to let the page paint between pieces.\n\n- Where: `src/lib/visit/city/metropolis/skyline/citadel.ts:129`\n- Used by: `src/lib/visit/city/metropolis/metropolis.ts`\n\n**`createStormState`**: no description yet.\n\n- Where: `src/lib/visit/city/metropolis/weather/storm.ts:17`\n- Used by: `src/lib/visit/city/metropolis/metropolis.ts`'
            },
            source: {
                type: 'code',
                code: 'import { Plinth } from \u0027#lib/_storybook/stage/plinth\u0027;\nimport { Citadel } from \u0027#lib/visit/city/metropolis/skyline/citadel\u0027;\nimport { buildCitadelVoxels } from \u0027#lib/visit/city/metropolis/skyline/citadel\u0027;\nimport { createStormState } from \u0027#lib/visit/city/metropolis/weather/storm\u0027;\n\nconst citadel: Exhibit = {\n\tid: \u0027citadel\u0027,\n\ttitle: \u0027Citadel rock\u0027,\n\tpose: { position: [0, 160, -420], target: [0, 0, 0] },\n\tthing: \u0027CitadelManager\u0027,\n\tcontrols,\n\tbuild: async ({ scene, shaders }: StageWorld, v = {}) => {\n\t\tconst rock = new Citadel({ scene, shaders, voxels: await buildCitadelVoxels() });\n\t\tconst storm = createStormState();\n\t\tlet time = 0;\n\t\t// no plinth floor: the rock is the ground\n\t\treturn new Plinth(\n\t\t\tscene,\n\t\t\t[\n\t\t\t\t{\n\t\t\t\t\tupdate: (dt) => {\n\t\t\t\t\t\ttime += dt;\n\t\t\t\t\t\tstorm.flash = v.strobe\n\t\t\t\t\t\t\t? Math.max(0, 1 - ((time % 5) / 5) * 6)\n\t\t\t\t\t\t\t: Number(v.flash ?? 0);\n\t\t\t\t\t\tstorm.position = [\n\t\t\t\t\t\t\tNumber(v.strikeX ?? 0),\n\t\t\t\t\t\t\tNumber(v.strikeY ?? 200),\n\t\t\t\t\t\t\tNumber(v.strikeZ ?? 0)\n\t\t\t\t\t\t];\n\t\t\t\t\t\trock.update(dt, storm);\n\t\t\t\t\t},\n\t\t\t\t\tdispose: rock.dispose\n\t\t\t\t}\n\t\t\t],\n\t\t\tfalse\n\t\t);\n\t}\n};\n\n// #lib/visit/city/metropolis/skyline/citadel\nexport const buildCitadelVoxels = async () => {\n\tconst voxels: Vec3Tuple[] = [];\n\tfor (const f of C.footprint) {\n\t\tvoxels.push(...shelfAround(f));\n\t\tawait breathe();\n\t}\n\tconst matrices = new Float32Array(voxels.length * 16);\n\tvoxels.forEach(([x, y, z], i) => translationToArray(x, y, z, matrices, i * 16));\n\treturn { matrices, count: voxels.length };\n};\n\n// #lib/visit/city/metropolis/weather/storm\nexport const createStormState = (): StormState => ({ flash: 0, position: [0, 0, 0] });',
                transform: keep
            }
        }
    }}
/>
