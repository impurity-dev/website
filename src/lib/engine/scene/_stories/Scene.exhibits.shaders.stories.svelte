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
                        'Scene pieces alone: the doorway sheet and the wormhole tunnel. Controls: the class\u0027s own variables (named for where they live on it) and, apart, what only the story does to show it.\n\nEach shader of this part, seen through the class that draws with it. Open a story\u0027s Docs for where its code is and how the game uses it; the Source tab shows the code that builds it.\n\nIn `src/lib/engine/scene/_stories`: `wormhole`, `doorway`.'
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
                story: 'Made in `src/lib/engine/scene/_stories/Scene.exhibits.ts` (id `wormhole`).\n\n**`NO_WORMHOLE`**: no description yet.\n\n- Where: `src/lib/engine/scene/wormhole.ts:27`\n- Used by: `src/lib/app/host/arrival/arrival-warp.ts`\n\n**`Wormhole`**: A wormhole drawn round the camera: the same tunnel every time, one mesh, moved and made by the shader. Nothing of it shows (no cells are drawn) while it is not in use.\n\n- Where: `src/lib/engine/scene/wormhole.ts:50`\n- Used by: `src/lib/app/host/arrival/arrival-warp.ts`'
            },
            source: {
                type: 'code',
                code: 'import { NO_WORMHOLE } from \u0027#lib/engine/scene/wormhole\u0027;\nimport { Wormhole } from \u0027#lib/engine/scene/wormhole\u0027;\n\n        \u0027wormhole\u0027,\n        \u0027Wormhole\u0027,\n        ({ scene, shaders }, v) => {\n            const tunnel = new Wormhole({ scene, shaders });\n            let time = 0;\n            return {\n                update: (dt) => {\n                    time += dt;\n                    const phase = (time % LOOP) / LOOP;\n                    tunnel.update(\n                        dt,\n                        v.autoplay\n                            ? {\n                                  ...NO_WORMHOLE,\n                                  amount: Math.min(1, phase * 3),\n                                  speed: Number(v.speed),\n                                  approach: Math.max(0, (phase - 0.6) / 0.4),\n                                  flare: phase > 0.55 && phase \u003c 0.65 ? 1 : 0,\n                                  tint: rgbOf(v.tint),\n                                  roll: time * Number(v.spin),\n                                  twist: Number(v.twist)\n                              }\n                            : {\n                                  ...NO_WORMHOLE,\n                                  amount: Number(v.amount),\n                                  speed: Number(v.speed),\n                                  approach: Number(v.approach),\n                                  flare: Number(v.flare),\n                                  tint: rgbOf(v.tint),\n                                  roll: Number(v.roll),\n                                  twist: Number(v.twist)\n                              },\n                        INSIDE\n                    );\n                },\n                dispose: tunnel.dispose\n            };\n        },\n        undefined,\n        { thing: \u0027Wormhole\u0027, controls: wormholeControls }\n    ),\n    pose: INSIDE\n};\n\n// #lib/engine/scene/wormhole\nexport const NO_WORMHOLE: WormState = {\n    amount: 0,\n    speed: 0,\n    approach: 0,\n    flare: 0,\n    tint: [1, 1, 1],\n    roll: 0,\n    twist: 0\n};',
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
                story: 'Made in `src/lib/engine/scene/_stories/Scene.exhibits.ts` (id `doorway`).\n\n**`Portal`**: The light in a doorway you can go through: a sheet drawn by the `doorway` shader, a passage with depth to it. Only ways in have one; a door that cannot be gone through is voxels.\n\n- Where: `src/lib/engine/scene/portal.ts:54`\n- Used by: `src/lib/visit/city/metropolis/build/city-parts.ts`'
            },
            source: {
                type: 'code',
                code: 'import { Portal } from \u0027#lib/engine/scene/portal\u0027;\n\n    \u0027doorway\u0027,\n    \u0027Portal\u0027,\n    ({ scene, shaders }, v) => {\n        const turn = (Number(v.facing) * Math.PI) / 180;\n        const sheet = new Portal({\n            scene,\n            shaders,\n            spec: {\n                at: [Number(v.atX), Number(v.atY), Number(v.atZ)],\n                facing: [Math.sin(turn), 0, Math.cos(turn)],\n                half: [Number(v.halfWide), Number(v.halfHigh)],\n                round: Boolean(v.round),\n                tint: rgbOf(v.tint)\n            }\n        });\n        let time = 0;\n        return {\n            update: (dt) => {\n                time += dt;\n                // it burns up and dies down, so the power can be seen at every level\n                sheet.update(dt, v.breathe ? 0.5 + 0.5 * Math.sin((time / LOOP) * Math.PI * 2) : Number(v.power));\n            },\n            dispose: sheet.dispose\n        };\n    },\n    undefined,\n    { thing: \u0027Portal\u0027, controls: doorwayControls }\n);',
                transform: keep
            }
        }
    }}
/>
