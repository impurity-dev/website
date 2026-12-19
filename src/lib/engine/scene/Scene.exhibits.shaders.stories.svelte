<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { controlsOf, showing } from '#lib/_storybook/stage/plinth';
    import StageView from '#lib/_storybook/stage/StageView.svelte';
    import { sceneExhibits } from './Scene.exhibits';

    /** Show the code as written: Storybook's Svelte source step would otherwise blank it. */
    const keep = (code: string) => code;

    const { Story } = defineMeta({
        title: 'shaders/Scene',
        component: StageView,
        tags: ['autodocs'],
        parameters: {
            docs: {
                description: {
                    component:
                        'Scene pieces alone: the doorway sheet and the wormhole tunnel. Controls: the class\u0027s own variables (named for where they live on it) and, apart, what only the story does to show it.\n\nEach shader of this part, seen through the class that draws with it. Open a story\u0027s Docs for where its code is and how the game uses it; the Source tab shows the code that builds it.\n\nIn `src/lib/engine/scene`: `wormhole`, `doorway`.'
                }
            }
        },
        args: { gameRig: false, whole: true }
    });
</script>

<Story
    name="wormhole"
    args={showing(sceneExhibits, 'wormhole')}
    argTypes={controlsOf(sceneExhibits, 'wormhole')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/scene/Scene.exhibits.ts` (id `wormhole`).\n\n**`NO_WORMHOLE`**: no description yet.\n\n- Where: `src/lib/engine/scene/wormhole.ts:39`\n- Used by: `src/lib/app/world/traveller.ts`\n\n**`Wormhole`**: A wormhole drawn round the camera: the same tunnel every time, one mesh, moved and made by the shader. Nothing of it shows (no cells are drawn) while it is not in use.\n\n- Where: `src/lib/engine/scene/wormhole.ts:60`\n- Used by: `src/lib/app/world/traveller.ts`'
            },
            source: {
                type: 'code',
                code: 'import { NO_WORMHOLE } from \u0027#lib/engine/scene/wormhole\u0027;\nimport { Wormhole } from \u0027#lib/engine/scene/wormhole\u0027;\n\nconst wormhole: Exhibit = {\n\t...onPlinth(\n\t\t\u0027wormhole\u0027,\n\t\t\u0027Wormhole\u0027,\n\t\t({ scene, shaders }, v) => {\n\t\t\tconst tunnel = new Wormhole({ scene, shaders });\n\t\t\tlet time = 0;\n\t\t\treturn {\n\t\t\t\tupdate: (dt) => {\n\t\t\t\t\ttime += dt;\n\t\t\t\t\tconst phase = (time % LOOP) / LOOP;\n\t\t\t\t\ttunnel.update(\n\t\t\t\t\t\tdt,\n\t\t\t\t\t\tv.autoplay\n\t\t\t\t\t\t\t? {\n\t\t\t\t\t\t\t\t\t...NO_WORMHOLE,\n\t\t\t\t\t\t\t\t\tamount: Math.min(1, phase * 3),\n\t\t\t\t\t\t\t\t\tspeed: Number(v.speed),\n\t\t\t\t\t\t\t\t\tapproach: Math.max(0, (phase - 0.6) / 0.4),\n\t\t\t\t\t\t\t\t\tflare: phase > 0.55 && phase \u003c 0.65 ? 1 : 0,\n\t\t\t\t\t\t\t\t\ttint: rgbOf(v.tint),\n\t\t\t\t\t\t\t\t\troll: time * Number(v.spin),\n\t\t\t\t\t\t\t\t\ttwist: Number(v.twist)\n\t\t\t\t\t\t\t\t}\n\t\t\t\t\t\t\t: {\n\t\t\t\t\t\t\t\t\t...NO_WORMHOLE,\n\t\t\t\t\t\t\t\t\tamount: Number(v.amount),\n\t\t\t\t\t\t\t\t\tspeed: Number(v.speed),\n\t\t\t\t\t\t\t\t\tapproach: Number(v.approach),\n\t\t\t\t\t\t\t\t\tflare: Number(v.flare),\n\t\t\t\t\t\t\t\t\ttint: rgbOf(v.tint),\n\t\t\t\t\t\t\t\t\troll: Number(v.roll),\n\t\t\t\t\t\t\t\t\ttwist: Number(v.twist)\n\t\t\t\t\t\t\t\t},\n\t\t\t\t\t\tINSIDE\n\t\t\t\t\t);\n\t\t\t\t},\n\t\t\t\tdispose: tunnel.dispose\n\t\t\t};\n\t\t},\n\t\tundefined,\n\t\t{ thing: \u0027Wormhole\u0027, controls: wormholeControls }\n\t),\n\tpose: INSIDE\n};\n\n// #lib/engine/scene/wormhole\nexport const NO_WORMHOLE: WormState = {\n\tamount: 0,\n\tspeed: 0,\n\tapproach: 0,\n\tflare: 0,\n\ttint: [1, 1, 1],\n\troll: 0,\n\ttwist: 0\n};',
                transform: keep
            }
        }
    }}
/>
<Story
    name="doorway"
    args={showing(sceneExhibits, 'doorway')}
    argTypes={controlsOf(sceneExhibits, 'doorway')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/scene/Scene.exhibits.ts` (id `doorway`).\n\n**`Portal`**: The light in a doorway you can go through: a sheet drawn by the `doorway` shader, a passage with depth to it. Only ways in have one; a door that cannot be gone through is voxels.\n\n- Where: `src/lib/engine/scene/portal.ts:37`\n- Used by: `src/lib/visit/city/metropolis/metropolis.ts`'
            },
            source: {
                type: 'code',
                code: 'import { Portal } from \u0027#lib/engine/scene/portal\u0027;\n\nconst doorway = onPlinth(\n\t\u0027doorway\u0027,\n\t\u0027Doorway\u0027,\n\t({ scene, shaders }, v) => {\n\t\tconst turn = (Number(v.facing) * Math.PI) / 180;\n\t\tconst sheet = new Portal({\n\t\t\tscene,\n\t\t\tshaders,\n\t\t\tspec: {\n\t\t\t\tat: [Number(v.atX), Number(v.atY), Number(v.atZ)],\n\t\t\t\tfacing: [Math.sin(turn), 0, Math.cos(turn)],\n\t\t\t\thalf: [Number(v.halfWide), Number(v.halfHigh)],\n\t\t\t\tround: Boolean(v.round),\n\t\t\t\ttint: rgbOf(v.tint)\n\t\t\t}\n\t\t});\n\t\tlet time = 0;\n\t\treturn {\n\t\t\tupdate: (dt) => {\n\t\t\t\ttime += dt;\n\t\t\t\t// it burns up and dies down, so the power can be seen at every level\n\t\t\t\tsheet.update(\n\t\t\t\t\tdt,\n\t\t\t\t\tv.breathe ? 0.5 + 0.5 * Math.sin((time / LOOP) * Math.PI * 2) : Number(v.power)\n\t\t\t\t);\n\t\t\t},\n\t\t\tdispose: sheet.dispose\n\t\t};\n\t},\n\tundefined,\n\t{ thing: \u0027Doorway\u0027, controls: doorwayControls }\n);',
                transform: keep
            }
        }
    }}
/>
