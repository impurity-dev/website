<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { controlsOf, showing } from '#lib/_storybook/stage/plinth';
    import StageView from '#lib/_storybook/stage/StageView.svelte';
    import { streetExhibits } from './Street.exhibits';

    /** Show the code as written: Storybook's Svelte source step would otherwise blank it. */
    const keep = (code: string) => code;

    const { Story } = defineMeta({
        title: 'shaders/Street',
        component: StageView,
        tags: ['autodocs'],
        parameters: {
            docs: {
                description: {
                    component:
                        'Street pieces alone: the portal\u0027s rift, the great mouth\u0027s throat, the mouth that gnashes after you, the tentacle people and the critters.\n\nEach shader of this part, seen through the class that draws with it. Open a story\u0027s Docs for where its code is and how the game uses it; the Source tab shows the code that builds it.\n\nIn `src/lib/visit/street/_stories`: `rift`, `throat`.'
                }
            }
        },
        args: { gameRig: false, whole: true }
    });
</script>

<Story
    name="rift"
    args={showing(streetExhibits, 'rift')}
    argTypes={controlsOf(streetExhibits, 'rift')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/street/_stories/Street.exhibits.ts` (id `rift`).\n\n**`RIFT`**: The portal: how long it takes to open, and when (into the beat `through`) you reach it.\n\n- Where: `src/lib/visit/street/fx/fall.ts:66`\n- Used by: `src/lib/visit/street/buildings/stands.ts`, `src/lib/visit/street/fx/rift.ts`\n\n**`RiftDisc`**: The inside of the green portal under you in the fall: not voxels but light, a disc drawn by the `rift` shader, lying in the ring of voxels the street\u0027s own cubes make round it. It opens out from its middle as the ring locks together.\n\n- Where: `src/lib/visit/street/fx/rift.ts:44`\n- Used by: `src/lib/visit/street/street-parts.ts`'
            },
            source: {
                type: 'code',
                code: 'import { RIFT } from \u0027#lib/visit/street/fx/fall\u0027;\nimport { RiftDisc } from \u0027#lib/visit/street/fx/rift\u0027;\n\n    \u0027rift\u0027,\n    \u0027Portal rift\u0027,\n    ({ scene, shaders }, v) => {\n        const disc = new RiftDisc({\n            scene,\n            shaders,\n            at: [Number(v.atX), Number(v.atY), Number(v.atZ)]\n        });\n        let time = 0;\n        return {\n            update: (dt) => {\n                time += dt;\n                // the seconds since it began to open, so it opens, holds and starts over\n                disc.update(dt, v.replay ? time % Number(v.every) : Number(v.opened));\n            },\n            setActive: disc.setActive,\n            dispose: disc.dispose\n        };\n    },\n    { position: [0, RIFT.radius * 1.2, -RIFT.radius * 1.6], target: [0, 0, 0] },\n    { thing: \u0027RiftDisc\u0027, controls: riftControls }\n);\n\n// #lib/visit/street/fx/fall\nexport const RIFT = { forms: 1.4, reached: 2.6, radius: 9, below: 9 } as const;',
                transform: keep
            }
        }
    }}
/>
<Story
    name="throat"
    args={showing(streetExhibits, 'throat')}
    argTypes={controlsOf(streetExhibits, 'throat')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/street/_stories/Street.exhibits.ts` (id `throat`).\n\n**`Throat`**: The inside of the great mouth (`mouth.ts`): a disc behind its teeth, drawn by the `throat` shader.\n\n- Where: `src/lib/visit/street/plunge/throat.ts:29`\n- Used by: `src/lib/visit/street/street-parts.ts`'
            },
            source: {
                type: 'code',
                code: 'import { Throat } from \u0027#lib/visit/street/plunge/throat\u0027;\n\n    \u0027throat\u0027,\n    \u0027Great mouth throat\u0027,\n    ({ scene, shaders }, v) => {\n        const mouth = new Throat({ scene, shaders });\n        let time = 0;\n        return {\n            update: (dt) => {\n                time += dt;\n                mouth.update(dt, v.replay ? time % Number(v.every) : Number(v.since));\n            },\n            setActive: mouth.setActive,\n            dispose: mouth.dispose\n        };\n    },\n    THROAT_POSE,\n    { thing: \u0027Throat\u0027, controls: throatControls }\n);',
                transform: keep
            }
        }
    }}
/>
