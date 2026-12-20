<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { controlsOf, showing } from '#lib/_storybook/stage/plinth';
    import StageView from '#lib/_storybook/stage/StageView.svelte';
    import { placeStructures } from './PlaceStructures.exhibits';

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
                        'The five places\u0027 voxel structures, one at a time: scenery, each prop, each construct and landmark.\n\nEach shader of this part, seen through the class that draws with it. Open a story\u0027s Docs for where its code is and how the game uses it; the Source tab shows the code that builds it.\n\nIn `src/lib/visit/city/places/_stories`: `place`.'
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
            description: { story: 'Made in `src/lib/visit/city/places/_stories/PlaceStructures.exhibits.ts` (id `place-about-scenery`).' },
            source: {
                type: 'code',
                code: 'import { rng } from \u0027#lib/core/data/rng\u0027;\nimport { aboutLayout } from \u0027#lib/visit/city/places/layouts/about\u0027;\nimport { archiveLayout } from \u0027#lib/visit/city/places/layouts/archive\u0027;\nimport { LANDMARKS } from \u0027#lib/visit/city/places/layouts/archive\u0027;\nimport { signalLayout } from \u0027#lib/visit/city/places/layouts/contact\u0027;\nimport { CONSTRUCTS } from \u0027#lib/visit/city/places/layouts/projects\u0027;\nimport { foundryLayout } from \u0027#lib/visit/city/places/layouts/projects\u0027;\nimport { helixLayout } from \u0027#lib/visit/city/places/layouts/skills\u0027;\n\n/** The five places\u0027 voxel structures, one at a time: scenery, each prop, each construct and landmark. */\n\nconst SEED = 17;\n/** The last two parts of a path: files of different folders share names. */\nconst name = (path: string) => path.split(\u0027/\u0027).filter(Boolean).slice(-2).join(\u0027/\u0027) || path;\n\n/** A place: its scenery and each of its props (a memory, a vault, a pod, a beacon), alone. */\nconst place = (id: string, title: string, layout: PlaceLayout): Exhibit[] => [\n    voxelsExhibit(`place-${id}-scenery`, `${title}: scenery`, () => layout.scenery, {\n        scale: layout.scale\n    }),\n    ...layout.props.map((prop, i) =>\n        voxelsExhibit(`place-${id}-prop-${i}`, `${title}: ${name(prop.path)}`, () => prop.voxels, {\n            scale: layout.scale\n        })\n    )\n];\n\nexport const placeStructures: readonly Exhibit[] = [\n    ...place(\u0027about\u0027, \u0027About\u0027, aboutLayout(rng(SEED))),\n    ...place(\u0027experience\u0027, \u0027Experience\u0027, archiveLayout(rng(SEED))),\n    ...place(\u0027projects\u0027, \u0027Projects\u0027, foundryLayout(rng(SEED))),\n    ...place(\u0027skills\u0027, \u0027Skills\u0027, helixLayout(rng(SEED))),\n    ...place(\u0027contact\u0027, \u0027Contact\u0027, signalLayout(rng(SEED))),\n    // what is forged in a project\u0027s bay, and what stands over each job\u0027s vault\n    ...CONSTRUCTS.map(({ name: construct, build }) =>\n        voxelsExhibit(`construct-${construct}`, `Construct: ${construct}`, () => build([0, 0, 0]), {\n            scale: 3.5\n        })\n    ),\n    ...LANDMARKS.map(({ name: landmark, tint, build }) =>\n        voxelsExhibit(`landmark-${landmark}`, `Landmark: ${landmark}`, () => build(0, 0), {\n            edge: tint\n        })\n    )\n];\n\n// #lib/core/data/rng\nexport const rng = (seed: number) => {\n    let a = seed >>> 0;\n    return () => {\n        a = (a + 0x6d2b79f5) >>> 0;\n        let t = a;\n        t = Math.imul(t ^ (t >>> 15), t | 1);\n        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);\n        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;\n    };\n};\n\n// #lib/visit/city/places/layouts/about\nexport const aboutLayout = (random: Random = Math.random): PlaceLayout => {\n    const files = (lookup(ROOT) as FsDir).children;\n    const slots = arcSlots(files.length);\n    const props: Prop[] = files.map((file, i) => {\n        const { x, z, base } = slots[i];\n        const shape = MEMORIES[file.name] ?? fallback;\n        const lines = file.kind === \u0027file\u0027 ? file.lines.length : file.children.length;\n        return {\n            path: childPath(ROOT, file.name),\n            at: [x, base + 5, z],\n            top: base + 11.5,\n            voxels: [\n                // the plinth is built, what stands on it grew\n                ...made(\u0027real\u0027, box([x, base - 1.2, z], [7, 2, 7], 0.9, { c: TISSUE })),\n                ...made(\u0027grown\u0027, [...ring([x, base + 0.7, z], 3.6, \u0027xz\u0027, 0.35, glow(0.45)), ...shape([x, base + 0.8, z], lines)])\n            ]\n        };\n    });\n    return {\n        root: ROOT,\n        // its memories are the finest things in any place: more cells to a unit than elsewhere\n        scale: 3.5,\n        scenery: made(\u0027grown\u0027, aboutScenery(props, random)),\n        props,\n        overview: { position: [-50, 20, 0], target: [14, 8, 0] }\n    };\n};',
                transform: keep
            }
        }
    }}
/>
