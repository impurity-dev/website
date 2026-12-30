<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { controlsOf, showing } from '#lib/_storybook/stage/plinth';
    import StageView from '#lib/_storybook/stage/StageView.svelte';
    import { shaderExhibits } from './Shaders.exhibits';

    /** Show the code as written: Storybook's Svelte source step would otherwise blank it. */
    const keep = (code: string) => code;

    const { Story } = defineMeta({
        title: 'exhibits/Sky, grid and bolt',
        component: StageView,
        tags: ['autodocs'],
        parameters: {
            docs: {
                description: {
                    component:
                        'Shaders that belong to no one class: the sky every story has behind it, and ones in `SHADERS` that no code uses yet, made the plainest way their own source allows so they can still be looked at. If one fails to compile its story says so.\n\n3 stories, each one thing alone. Open a story\u0027s Docs for where its code is and how the game uses it; the Source tab shows the code that builds it.\n\nIn `src/lib/engine/shaders/_stories`: `Sky`, `grid (unused)`, `bolt (unused)`.'
                }
            }
        },
        args: { gameRig: false, whole: true }
    });
</script>

<Story
    name="Sky"
    args={showing(shaderExhibits, 'shader-sky')}
    argTypes={controlsOf(shaderExhibits, 'shader-sky')}
    parameters={{
        docs: {
            description: { story: 'Made in `src/lib/engine/shaders/_stories/Shaders.exhibits.ts` (id `shader-sky`).' },
            source: { type: 'code', code: 'const sky = onPlinth(\u0027shader-sky\u0027, \u0027Sky\u0027, () => []);', transform: keep }
        }
    }}
/>
<Story
    name="grid (unused)"
    args={showing(shaderExhibits, 'shader-grid')}
    argTypes={controlsOf(shaderExhibits, 'shader-grid')}
    parameters={{
        docs: {
            description: { story: 'Made in `src/lib/engine/shaders/_stories/Shaders.exhibits.ts` (id `shader-grid`).' },
            source: {
                type: 'code',
                code: '    \u0027shader-grid\u0027,\n    \u0027grid (unused)\u0027,\n    ({ scene, shaders }, v) => {\n        const mesh: Mesh = createGround(scene.surface.engine, {\n            width: Number(v.size),\n            height: Number(v.size),\n            subdivisions: Number(v.subdivisions)\n        });\n        mesh.pickable = false;\n        const material: ShaderMaterial = createShaderMaterial({\n            name: \u0027exhibit-grid\u0027,\n            ...shaders.get(\u0027grid\u0027),\n            attributes: [\u0027position\u0027, \u0027uv\u0027],\n            uniforms: [{ name: \u0027time\u0027, type: \u0027f32\u0027 }]\n        });\n        mesh.material = material;\n        addToScene(scene, mesh);\n        let time = 0;\n        return {\n            update: (dt) => setShaderFloat(material, \u0027time\u0027, v.run ? (time += dt) : Number(v.time)),\n            dispose: () => removeFromScene(scene, mesh)\n        };\n    },\n    undefined,\n    { thing: \u0027grid shader\u0027, controls: gridControls }\n);',
                transform: keep
            }
        }
    }}
/>
<Story
    name="bolt (unused)"
    args={showing(shaderExhibits, 'shader-bolt')}
    argTypes={controlsOf(shaderExhibits, 'shader-bolt')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/shaders/_stories/Shaders.exhibits.ts` (id `shader-bolt`).\n\n**`Disc`**: A flat disc of light: `width` across either way, a thin `thick`, its middle at `at`. Drawn by an `Apparition`.\n\n- Where: `src/lib/engine/effects/surface/disc.ts:7`\n- Used by: `src/lib/visit/street/fx/rift.ts`, `src/lib/visit/street/plunge/throat.ts`'
            },
            source: {
                type: 'code',
                code: 'import { Disc } from \u0027#lib/engine/effects/surface/disc\u0027;\n\n    \u0027shader-bolt\u0027,\n    \u0027bolt (unused)\u0027,\n    ({ scene, shaders }, v) => {\n        const mesh: Mesh = createBox(scene.surface.engine, { size: 1 });\n        mesh.pickable = false;\n        const material: ShaderMaterial = createShaderMaterial({\n            name: \u0027exhibit-bolt\u0027,\n            ...shaders.get(\u0027bolt\u0027),\n            attributes: [\u0027position\u0027, \u0027normal\u0027],\n            uniforms: [\u0027view\u0027, \u0027viewProjection\u0027, { name: \u0027intensity\u0027, type: \u0027f32\u0027 }]\n        });\n        mesh.material = material;\n        // one long thin cube, standing\n        const bolt = new BoltBatch({ scene, mesh, items: [new Disc({ at: [0, Number(v.length) / 2, 0], width: Number(v.thickness), thick: Number(v.length) })] });\n        let time = 0;\n        return {\n            // it flashes and fades, over and over\n            update: (dt) => setShaderFloat(material, \u0027intensity\u0027, v.flash ? Math.max(0, 1 - ((time += dt) % Number(v.every)) / Number(v.every)) : Number(v.intensity)),\n            dispose: bolt.dispose\n        };\n    },\n    undefined,\n    { thing: \u0027bolt shader\u0027, controls: boltControls }\n);',
                transform: keep
            }
        }
    }}
/>
