<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { controlsOf, showing } from '#lib/_storybook/stage/plinth';
    import StageView from '#lib/_storybook/stage/StageView.svelte';
    import { placeStructures } from './Structures.exhibits';

    /** Show the code as written: Storybook's Svelte source step would otherwise blank it. */
    const keep = (code: string) => code;

    const { Story } = defineMeta({
        title: 'shaders/Places',
        component: StageView,
        tags: ['autodocs'],
        parameters: {
            docs: {
                description: {
                    component:
                        'The five places\u0027 voxel structures, one at a time: scenery, each prop, each construct and landmark.\n\nEach shader of this part, seen through the class that draws with it. Open a story\u0027s Docs for where its code is and how the game uses it; the Source tab shows the code that builds it.\n\nIn `src/lib/visit/city/places`: `place`.'
                }
            }
        },
        args: { gameRig: false, whole: true }
    });
</script>

<Story
    name="place"
    args={showing(placeStructures, 'place-about-scenery')}
    argTypes={controlsOf(placeStructures, 'place-about-scenery')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/city/places/Structures.exhibits.ts` (id `place-about-scenery`).'
            },
            source: {
                type: 'code',
                code: 'import { rng } from \u0027#lib/engine/shared/rng\u0027;\nimport { aboutLayout } from \u0027#lib/visit/city/places/about\u0027;\nimport { archiveLayout } from \u0027#lib/visit/city/places/archive\u0027;\nimport { LANDMARKS } from \u0027#lib/visit/city/places/archive\u0027;\nimport { signalLayout } from \u0027#lib/visit/city/places/contact\u0027;\nimport { CONSTRUCTS } from \u0027#lib/visit/city/places/projects\u0027;\nimport { foundryLayout } from \u0027#lib/visit/city/places/projects\u0027;\nimport { helixLayout } from \u0027#lib/visit/city/places/skills\u0027;\n\n/** The five places\u0027 voxel structures, one at a time: scenery, each prop, each construct and landmark. */\n\nconst SEED = 17;\n/** The last two parts of a path: files of different folders share names. */\nconst name = (path: string) => path.split(\u0027/\u0027).filter(Boolean).slice(-2).join(\u0027/\u0027) || path;\n\n/** A place: its scenery and each of its props (a memory, a vault, a pod, a beacon), alone. */\nconst place = (id: string, title: string, layout: PlaceLayout): Exhibit[] => [\n\tvoxelsExhibit(`place-${id}-scenery`, `${title}: scenery`, () => layout.scenery, {\n\t\tscale: layout.scale\n\t}),\n\t...layout.props.map((prop, i) =>\n\t\tvoxelsExhibit(`place-${id}-prop-${i}`, `${title}: ${name(prop.path)}`, () => prop.voxels, {\n\t\t\tscale: layout.scale\n\t\t})\n\t)\n];\n\nexport const placeStructures: readonly Exhibit[] = [\n\t...place(\u0027about\u0027, \u0027About\u0027, aboutLayout(rng(SEED))),\n\t...place(\u0027experience\u0027, \u0027Experience\u0027, archiveLayout(rng(SEED))),\n\t...place(\u0027projects\u0027, \u0027Projects\u0027, foundryLayout(rng(SEED))),\n\t...place(\u0027skills\u0027, \u0027Skills\u0027, helixLayout(rng(SEED))),\n\t...place(\u0027contact\u0027, \u0027Contact\u0027, signalLayout(rng(SEED))),\n\t// what is forged in a project\u0027s bay, and what stands over each job\u0027s vault\n\t...CONSTRUCTS.map(({ name: construct, build }) =>\n\t\tvoxelsExhibit(`construct-${construct}`, `Construct: ${construct}`, () => build([0, 0, 0]), {\n\t\t\tscale: 3.5\n\t\t})\n\t),\n\t...LANDMARKS.map(({ name: landmark, tint, build }) =>\n\t\tvoxelsExhibit(`landmark-${landmark}`, `Landmark: ${landmark}`, () => build(0, 0), {\n\t\t\tedge: tint\n\t\t})\n\t)\n];\n\n// #lib/engine/shared/rng\nexport const rng = (seed: number) => {\n\tlet a = seed >>> 0;\n\treturn () => {\n\t\ta = (a + 0x6d2b79f5) >>> 0;\n\t\tlet t = a;\n\t\tt = Math.imul(t ^ (t >>> 15), t | 1);\n\t\tt ^= t + Math.imul(t ^ (t >>> 7), t | 61);\n\t\treturn ((t ^ (t >>> 14)) >>> 0) / 4294967296;\n\t};\n};\n\n// #lib/visit/city/places/about\nexport const aboutLayout = (random: Random = Math.random): PlaceLayout => {\n\tconst files = (lookup(ROOT) as FsDir).children;\n\tconst slots = arcSlots(files.length);\n\tconst props: Prop[] = files.map((file, i) => {\n\t\tconst { x, z, base } = slots[i];\n\t\tconst shape = MEMORIES[file.name] ?? fallback;\n\t\tconst lines = file.kind === \u0027file\u0027 ? file.lines.length : file.children.length;\n\t\treturn {\n\t\t\tpath: childPath(ROOT, file.name),\n\t\t\tat: [x, base + 5, z],\n\t\t\ttop: base + 11.5,\n\t\t\tvoxels: [\n\t\t\t\t...box([x, base - 1.2, z], [7, 2, 7], 0.9, { c: TISSUE }),\n\t\t\t\t...ring([x, base + 0.7, z], 3.6, \u0027xz\u0027, 0.35, glow(0.45)),\n\t\t\t\t...shape([x, base + 0.8, z], lines)\n\t\t\t]\n\t\t};\n\t});\n\treturn {\n\t\troot: ROOT,\n\t\t// its memories are the finest things in any place: more cells to a unit than elsewhere\n\t\tscale: 3.5,\n\t\tscenery: aboutScenery(props, random),\n\t\tprops,\n\t\toverview: { position: [-50, 20, 0], target: [14, 8, 0] }\n\t};\n};',
                transform: keep
            }
        }
    }}
/>
