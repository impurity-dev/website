<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { controlsOf, showing } from '#lib/_storybook/stage/plinth';
    import StageView from '#lib/_storybook/stage/StageView.svelte';
    import { streetExhibits } from './Street.exhibits';

    /** Show the code as written: Storybook's Svelte source step would otherwise blank it. */
    const keep = (code: string) => code;

    const { Story } = defineMeta({
        title: 'exhibits/Street',
        component: StageView,
        tags: ['autodocs'],
        parameters: {
            docs: {
                description: {
                    component:
                        'Street pieces alone: the portal\u0027s rift and the great mouth\u0027s throat.\n\n3 stories, each one thing alone. Open a story\u0027s Docs for where its code is and how the game uses it; the Source tab shows the code that builds it.\n\nIn `src/lib/visit/street`: `Portal rift`, `Great mouth throat`, `Street critters`.'
                }
            }
        },
        args: { gameRig: false, whole: true }
    });
</script>

<Story
    name="Portal rift"
    args={showing(streetExhibits, 'rift')}
    argTypes={controlsOf(streetExhibits, 'rift')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/street/Street.exhibits.ts` (id `rift`).\n\n**`RIFT`**: The portal: how long it takes to open, and when (into the beat `through`) you reach it.\n\n- Where: `src/lib/visit/street/fx/fall.ts:65`\n- Used by: `src/lib/visit/street/fx/rift.ts`, `src/lib/visit/street/buildings/stands.ts`\n\n**`RiftDisc`**: The inside of the green portal under you in the fall: not voxels but light, a disc drawn by the `rift` shader, lying in the ring of voxels the street\u0027s own cubes make round it. It opens out from its middle as the ring locks together.\n\n- Where: `src/lib/visit/street/fx/rift.ts:43`\n- Used by: `src/lib/visit/street/street-set.ts`'
            },
            source: {
                type: 'code',
                code: 'import { RIFT } from \u0027#lib/visit/street/fx/fall\u0027;\nimport { RiftDisc } from \u0027#lib/visit/street/fx/rift\u0027;\n\nconst rift = onPlinth(\n\t\u0027rift\u0027,\n\t\u0027Portal rift\u0027,\n\t({ scene, shaders }, v) => {\n\t\tconst disc = new RiftDisc({\n\t\t\tscene,\n\t\t\tshaders,\n\t\t\tat: [Number(v.atX), Number(v.atY), Number(v.atZ)]\n\t\t});\n\t\tlet time = 0;\n\t\treturn {\n\t\t\tupdate: (dt) => {\n\t\t\t\ttime += dt;\n\t\t\t\t// the seconds since it began to open, so it opens, holds and starts over\n\t\t\t\tdisc.update(dt, v.replay ? time % Number(v.every) : Number(v.opened));\n\t\t\t},\n\t\t\tsetActive: disc.setActive,\n\t\t\tdispose: disc.dispose\n\t\t};\n\t},\n\t{ position: [0, RIFT.radius * 1.2, -RIFT.radius * 1.6], target: [0, 0, 0] },\n\t{ thing: \u0027RiftDisc\u0027, controls: riftControls }\n);\n\n// #lib/visit/street/fx/fall\nexport const RIFT = { forms: 1.4, reached: 2.6, radius: 9, below: 9 } as const;',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Great mouth throat"
    args={showing(streetExhibits, 'throat')}
    argTypes={controlsOf(streetExhibits, 'throat')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/street/Street.exhibits.ts` (id `throat`).\n\n**`Throat`**: The inside of the great mouth (`mouth.ts`): a disc behind its teeth, drawn by the `throat` shader.\n\n- Where: `src/lib/visit/street/throat.ts:27`\n- Used by: `src/lib/visit/street/street-set.ts`'
            },
            source: {
                type: 'code',
                code: 'import { Throat } from \u0027#lib/visit/street/throat\u0027;\n\nconst throat = onPlinth(\n\t\u0027throat\u0027,\n\t\u0027Great mouth throat\u0027,\n\t({ scene, shaders }, v) => {\n\t\tconst mouth = new Throat({ scene, shaders });\n\t\tlet time = 0;\n\t\treturn {\n\t\t\tupdate: (dt) => {\n\t\t\t\ttime += dt;\n\t\t\t\tmouth.update(dt, v.replay ? time % Number(v.every) : Number(v.since));\n\t\t\t},\n\t\t\tsetActive: mouth.setActive,\n\t\t\tdispose: mouth.dispose\n\t\t};\n\t},\n\tTHROAT_POSE,\n\t{ thing: \u0027Throat\u0027, controls: throatControls }\n);',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Street critters"
    args={showing(streetExhibits, 'critters')}
    argTypes={controlsOf(streetExhibits, 'critters')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/street/Street.exhibits.ts` (id `critters`).\n\n**`MoverSwarm`**: A set of movers drawn as one skin of the town\u0027s kind.\n\n- Where: `src/lib/engine/voxels/movers.ts:118`\n- Used by: `src/lib/visit/city/metropolis/metropolis.ts`, `src/lib/visit/street/street-set.ts`\n\n**`critters`**: The small life at ground level besides the crowd: cats up on the vending machines with their tails going, and wet paper turning over along the road. Pure and seeded.\n\n- Where: `src/lib/visit/street/folk/critters.ts:48`\n- Used by: `src/lib/visit/street/street-set.ts`'
            },
            source: {
                type: 'code',
                code: 'import { MoverSwarm } from \u0027#lib/engine/voxels/movers\u0027;\nimport { critters } from \u0027#lib/visit/street/folk/critters\u0027;\n\nconst critter = onPlinth(\n\t\u0027critters\u0027,\n\t\u0027Street critters\u0027,\n\t({ scene, shaders }, v) => {\n\t\tconst swarm = new MoverSwarm({\n\t\t\tscene,\n\t\t\tshaders,\n\t\t\tname: \u0027exhibit-critters\u0027,\n\t\t\tmovers,\n\t\t\taccent: rgbOf(v.accent),\n\t\t\tcalm: rgbOf(v.calm)\n\t\t});\n\t\treturn { update: swarm.update, dispose: swarm.dispose };\n\t},\n\t{ position: [cx, cy + 4, cz - 9], target: [cx, cy + 1, cz] },\n\t{ thing: \u0027MoverSwarm\u0027, controls: critterControls }\n);\n\n// #lib/visit/street/folk/critters\nexport const critters = (): Mover[] => {\n\tconst random = rng(79);\n\tconst paper: Mover[] = Array.from({ length: 10 }, (_, i) => {\n\t\tconst side = i % 2 ? 1 : -1;\n\t\tconst u = side * (4.5 + random() * 6);\n\t\tconst s = 40 + random() * 140;\n\t\treturn {\n\t\t\tway: there(s, s + 18, u, u + side * 2, ROAD + 0.15),\n\t\t\tspeed: 1.5 + random() * 2.5,\n\t\t\tfrom: random() * 36,\n\t\t\tseed: random(),\n\t\t\tgait: 3,\n\t\t\tparts: [\n\t\t\t\t{\n\t\t\t\t\tat: [0, 0.2, 0],\n\t\t\t\t\tsize: [0.6, 0.08, 0.45],\n\t\t\t\t\tmaterial: Material.Marble,\n\t\t\t\t\tswing: { axis: \u0027up\u0027, reach: 0.2, phase: 0 }\n\t\t\t\t}\n\t\t\t]\n\t\t};\n\t});\n\treturn [cat(3, 0.2), cat(2, 0.7), ...paper];\n};',
                transform: keep
            }
        }
    }}
/>
