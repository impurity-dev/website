<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { controlsOf, showing } from '#lib/_storybook/stage/plinth';
    import StageView from '#lib/_storybook/stage/StageView.svelte';
    import { environmentExhibits } from './Environment.exhibits';

    /** Show the code as written: Storybook's Svelte source step would otherwise blank it. */
    const keep = (code: string) => code;

    const { Story } = defineMeta({
        title: 'exhibits/Environment',
        component: StageView,
        tags: ['autodocs'],
        parameters: {
            docs: {
                description: {
                    component:
                        'The environment objects that are drawn by an effect, not made of cubes: a neon sign and a hologram. Each story\u0027s controls are the object\u0027s own props and channels.\n\n2 stories, each one thing alone. Open a story\u0027s Docs for where its code is and how the game uses it; the Source tab shows the code that builds it.\n\nIn `src/lib/environment/_stories`: `Environment: a neon panel`, `Environment: a hologram sheet`.'
                }
            }
        },
        args: { gameRig: false, whole: true }
    });
</script>

<Story
    name="Environment: a neon panel"
    args={showing(environmentExhibits, 'environment-neon')}
    argTypes={controlsOf(environmentExhibits, 'environment-neon')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/environment/_stories/Environment.exhibits.ts` (id `environment-neon`).\n\n**`NeonBatch`**: Neon signs hung in the world: a panel each, its words drawn once into one picture (the browser\u0027s own text, so any script reads) and lit by the `neon` shader as glass tubes with a glow round them. Not blocks: no voxel text.\n\n- Where: `src/lib/engine/effects/light/neon.ts:238`\n- Used by: `src/lib/visit/arcade/look/arcade-set.ts`, `src/lib/visit/street/street-parts.ts`\n\n**`NeonSign`**: One neon sign: its words (drawn once into the batch\u0027s picture), and how it hangs and burns now (`NeonState`). It knows nothing of the GPU; a `NeonBatch` draws it with the others. One not lit is dark and not drawn.\n\n- Where: `src/lib/engine/effects/light/neon.ts:119`\n- Used by: `src/lib/visit/arcade/look/arcade-signs.ts`, `src/lib/visit/street/street-parts.ts`\n\n**`NeonPanel`**: What `environment` shows the rest of the app: reusable objects for the things a place is made of, in three levels (`base`, `compound`, `complex`; each imports only below itself), and the generic contracts that influence them (`control`). An object knows nothing of where it is used: it is put, switched, tinted and tuned from outside (docs/features/environment.md).\n\n- Where: `src/lib/environment/index.ts:1`\n- Used by: `src/lib/visit/arcade/look/arcade-signs.ts`, `src/lib/visit/street/signage/street-neon.ts`\n\n**`at`**: What `environment` shows the rest of the app: reusable objects for the things a place is made of, in three levels (`base`, `compound`, `complex`; each imports only below itself), and the generic contracts that influence them (`control`). An object knows nothing of where it is used: it is put, switched, tinted and tuned from outside (docs/features/environment.md).\n\n- Where: `src/lib/environment/index.ts:1`\n- Used by: `src/lib/visit/arcade/look/arcade-lights.ts`, `src/lib/visit/arcade/look/arcade-signs.ts`, `src/lib/visit/city/metropolis/build/quay.ts`, `src/lib/visit/city/metropolis/look/city-holograms.ts`, `src/lib/visit/city/metropolis/wards/ward-kit.ts`, `src/lib/visit/city/places/place-realm.ts`'
            },
            source: {
                type: 'code',
                code: 'import { NeonBatch } from \u0027#lib/engine/effects/light/neon\u0027;\nimport { NeonSign } from \u0027#lib/engine/effects/light/neon\u0027;\nimport { NeonPanel } from \u0027#lib/environment\u0027;\nimport { at } from \u0027#lib/environment\u0027;\nimport { tune } from \u0027#lib/environment\u0027;\n\n    \u0027environment-neon\u0027,\n    \u0027Environment: a neon panel\u0027,\n    ({ scene, shaders }, v) => {\n        const panel = new NeonPanel({\n            id: \u0027panel\u0027,\n            text: String(v.text),\n            vertical: v.vertical === true,\n            size: num(v, \u0027size\u0027),\n            colour: rgbOf(v.colour),\n            flicker: Number(v.flicker) as 0 | 1 | 2,\n            angry: rgbOf(v.angry),\n            sick: rgbOf(v.sick)\n        });\n        panel.place(at([0, 4, 0]));\n        panel.face([1, 0], [0, 1]);\n        const signs = new NeonBatch({\n            scene,\n            shaders,\n            name: \u0027exhibit-environment-neon\u0027,\n            signs: [new NeonSign(panel.sign)],\n            font: { family: \u0027Noto Sans JP Signs\u0027, url: \u0027/fonts/noto-sans-jp-subset.woff2\u0027 }\n        });\n        signs.setActive(true);\n        return {\n            update: (dt) => {\n                panel.tint(rgbOf(v.colour));\n                for (const name of [\u0027lit\u0027, \u0027anger\u0027, \u0027wrong\u0027]) tune(panel, name, num(v, name));\n                signs.show([panel.state()]);\n                signs.update(dt);\n            },\n            setActive: signs.setActive,\n            dispose: signs.dispose\n        };\n    },\n    undefined,\n    { thing: \u0027NeonPanel\u0027, controls: neonControls }\n);',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Environment: a hologram sheet"
    args={showing(environmentExhibits, 'environment-hologram')}
    argTypes={controlsOf(environmentExhibits, 'environment-hologram')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/environment/_stories/Environment.exhibits.ts` (id `environment-hologram`).\n\n**`HologramBatch`**: The holograms of one place, drawn in a single call: each a `Hologram`, added over whatever is behind. Not blocks (they are light); the `holo` shader draws what is on them.\n\n- Where: `src/lib/engine/effects/surface/hologram-batch.ts:17`\n- Used by: `src/lib/visit/city/metropolis/build/city-parts.ts`, `src/lib/visit/street/street-parts.ts`\n\n**`HologramSheet`**: What `environment` shows the rest of the app: reusable objects for the things a place is made of, in three levels (`base`, `compound`, `complex`; each imports only below itself), and the generic contracts that influence them (`control`). An object knows nothing of where it is used: it is put, switched, tinted and tuned from outside (docs/features/environment.md).\n\n- Where: `src/lib/environment/index.ts:1`\n- Used by: `src/lib/visit/city/metropolis/look/city-holograms.ts`, `src/lib/visit/street/signage/ads.ts`, `src/lib/visit/street/signage/street-holograms.ts`\n\n**`at`**: What `environment` shows the rest of the app: reusable objects for the things a place is made of, in three levels (`base`, `compound`, `complex`; each imports only below itself), and the generic contracts that influence them (`control`). An object knows nothing of where it is used: it is put, switched, tinted and tuned from outside (docs/features/environment.md).\n\n- Where: `src/lib/environment/index.ts:1`\n- Used by: `src/lib/visit/arcade/look/arcade-lights.ts`, `src/lib/visit/arcade/look/arcade-signs.ts`, `src/lib/visit/city/metropolis/build/quay.ts`, `src/lib/visit/city/metropolis/look/city-holograms.ts`, `src/lib/visit/city/metropolis/wards/ward-kit.ts`, `src/lib/visit/city/places/place-realm.ts`'
            },
            source: {
                type: 'code',
                code: 'import { HologramBatch } from \u0027#lib/engine/effects/surface/hologram-batch\u0027;\nimport { HologramSheet } from \u0027#lib/environment\u0027;\nimport { at } from \u0027#lib/environment\u0027;\n\n    \u0027environment-hologram\u0027,\n    \u0027Environment: a hologram sheet\u0027,\n    ({ scene, shaders }, v) => {\n        const turn = (num(v, \u0027turn\u0027) * Math.PI) / 180;\n        const sheet = new HologramSheet({ facing: [Math.sin(turn), -Math.cos(turn)], wide: num(v, \u0027wide\u0027), high: num(v, \u0027high\u0027), tint: rgbOf(v.tint) });\n        sheet.place(at([0, 3, 0]));\n        const field = new HologramBatch({ scene, shaders, name: \u0027exhibit-environment-hologram\u0027, holograms: [sheet.hologram()] });\n        // lit through: how it comes on is the renderer\u0027s, not the sheet\u0027s\n        field.power(() => 99);\n        return {\n            update: field.update,\n            setActive: field.setActive,\n            dispose: field.dispose\n        };\n    },\n    undefined,\n    { thing: \u0027HologramSheet\u0027, controls: hologramControls }\n);',
                transform: keep
            }
        }
    }}
/>
