<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { controlsOf, showing } from '#lib/_storybook/stage/plinth';
    import StageView from '#lib/_storybook/stage/StageView.svelte';
    import { effectExhibits } from './Effects.exhibits';

    /** Show the code as written: Storybook's Svelte source step would otherwise blank it. */
    const keep = (code: string) => code;

    const { Story } = defineMeta({
        title: 'exhibits/Effects',
        component: StageView,
        tags: ['autodocs'],
        parameters: {
            docs: {
                description: {
                    component:
                        'Each effect alone on a plinth: the owning class, used as the game uses it. Every control says whose it is: a variable of the class on show (named for where it lives on it), or something only this story does to show it (the loop, the layout of the panes): see `stage/controls.ts`.\n\n9 stories, each one thing alone. Open a story\u0027s Docs for where its code is and how the game uses it; the Source tab shows the code that builds it.\n\nIn `src/lib/engine/effects/_stories`: `Beam`, `Steam`, `Window glass`, `Holograms`, `Screens`, `Neon signs`, `Falling debris`, `What the shot takes`, `What the visor has hold of`.'
                }
            }
        },
        args: { gameRig: false, whole: true }
    });
</script>

<Story
    name="Beam"
    args={showing(effectExhibits, 'beam')}
    argTypes={controlsOf(effectExhibits, 'beam')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/effects/_stories/Effects.exhibits.ts` (id `beam`).\n\n**`Beam`**: A smooth, see-through cone of light that adds itself over whatever is behind it.\n\n- Where: `src/lib/engine/effects/light/beam.ts:38`\n- Used by: `src/lib/app/host/host-parts.ts`, `src/lib/app/host/hunt-rig.ts`, `src/lib/kit/watcher/body/flock.ts`, `src/lib/visit/city/metropolis/build/city-parts.ts`, `src/lib/visit/city/metropolis/look/city-atmosphere.ts`, `src/lib/visit/city/places/place-realm.ts`'
            },
            source: {
                type: 'code',
                code: 'import { Beam } from \u0027#lib/engine/effects/light/beam\u0027;\n\n    \u0027beam\u0027,\n    \u0027Beam\u0027,\n    ({ scene, shaders }, v) => {\n        const light = new Beam({ scene, shaders, name: \u0027exhibit-beam\u0027, tint: rgbOf(v.tint) });\n        let time = 0;\n        return {\n            update: (dt) => {\n                time += dt;\n                const swing = Math.sin(time * num(v, \u0027swaySpeed\u0027)) * num(v, \u0027sway\u0027);\n                light.set(\n                    {\n                        apex: [num(v, \u0027apexX\u0027), num(v, \u0027apexY\u0027), num(v, \u0027apexZ\u0027)],\n                        tip: [num(v, \u0027tipX\u0027) + swing, num(v, \u0027tipY\u0027), num(v, \u0027tipZ\u0027)],\n                        radius: num(v, \u0027radius\u0027),\n                        power: num(v, \u0027power\u0027),\n                        tint: rgbOf(v.tint)\n                    },\n                    dt\n                );\n            },\n            dispose: light.dispose\n        };\n    },\n    undefined,\n    { thing: \u0027Beam\u0027, controls: beamControls }\n);',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Steam"
    args={showing(effectExhibits, 'steam')}
    argTypes={controlsOf(effectExhibits, 'steam')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/effects/_stories/Effects.exhibits.ts` (id `steam`).\n\n**`SteamEmitter`**: A plume of steam: soft puffs that rise from a point, drift, swell and fade, over and over. Not voxels (they are for the world): each puff is a flat soft disc turned to the eyes, laid over what is behind it. The shader moves every puff; this only says where and how.\n\n- Where: `src/lib/engine/effects/particles/steam.ts:47`\n- Used by: `src/lib/visit/street/street-parts.ts`'
            },
            source: {
                type: 'code',
                code: 'import { SteamEmitter } from \u0027#lib/engine/effects/particles/steam\u0027;\n\n    \u0027steam\u0027,\n    \u0027Steam\u0027,\n    ({ scene, shaders }, v) => {\n        const plume = new SteamEmitter({\n            scene,\n            shaders,\n            name: \u0027exhibit-steam\u0027,\n            options: {\n                at: [num(v, \u0027atX\u0027), num(v, \u0027atY\u0027), num(v, \u0027atZ\u0027)],\n                drift: [num(v, \u0027driftX\u0027), num(v, \u0027driftZ\u0027)],\n                puffs: num(v, \u0027puffs\u0027),\n                life: num(v, \u0027life\u0027),\n                rise: num(v, \u0027rise\u0027),\n                size: num(v, \u0027size\u0027),\n                strength: num(v, \u0027strength\u0027)\n            }\n        });\n        return {\n            update: (dt) => {\n                plume.setActive(flag(v, \u0027active\u0027));\n                plume.place([num(v, \u0027atX\u0027), num(v, \u0027atY\u0027), num(v, \u0027atZ\u0027)], num(v, \u0027strength\u0027));\n                plume.update(dt);\n            },\n            dispose: plume.dispose\n        };\n    },\n    undefined,\n    { thing: \u0027SteamPlume\u0027, controls: steamControls }\n);',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Window glass"
    args={showing(effectExhibits, 'glass')}
    argTypes={controlsOf(effectExhibits, 'glass')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/effects/_stories/Effects.exhibits.ts` (id `glass`).\n\n**`Pane`**: One pane of glass: a flat sheet placed by a `Transform` (its position the middle, its rotation how it stands, its scale `[wide, high, thick]`). Not voxels: a pane is one smooth sheet. It knows nothing of the GPU; a `PaneBatch` draws it with the others.\n\n- Where: `src/lib/engine/effects/surface/pane.ts:12`\n- Used by: `src/lib/_test/pane-matrices.ts`, `src/lib/visit/arcade/look/arcade-set.ts`, `src/lib/visit/street/street-parts.ts`\n\n**`PaneBatch`**: The panes of window glass of one place, drawn in a single call (the train\u0027s windows, the arcade\u0027s doors and cases): see-through, laid over everything solid. Each is a `Pane`; it starts hidden.\n\n- Where: `src/lib/engine/effects/surface/pane-batch.ts:17`\n- Used by: `src/lib/visit/arcade/look/arcade-set.ts`, `src/lib/visit/street/street-parts.ts`'
            },
            source: {
                type: 'code',
                code: 'import { Pane } from \u0027#lib/engine/effects/surface/pane\u0027;\nimport { PaneBatch } from \u0027#lib/engine/effects/surface/pane-batch\u0027;\n\n    \u0027glass\u0027,\n    \u0027Window glass\u0027,\n    ({ scene, shaders }, v) => {\n        const count = num(v, \u0027count\u0027);\n        const items = Array.from({ length: count }, () => new Pane());\n        const panes = new PaneBatch({ scene, shaders, name: \u0027exhibit-glass\u0027, panes: items });\n        panes.setActive(true);\n        return {\n            update: (dt) => {\n                const w = num(v, \u0027width\u0027);\n                items.forEach((pane, i) => {\n                    const x = (i - (count - 1) / 2) * (w + num(v, \u0027gap\u0027));\n                    pane.place({ position: [x, num(v, \u0027raise\u0027), 0], rotation: [0, (num(v, \u0027turn\u0027) * Math.PI) / 180, 0], scale: [w, num(v, \u0027height\u0027), num(v, \u0027thickness\u0027)] });\n                });\n                panes.place(num(v, \u0027lit\u0027));\n                panes.update(dt);\n            },\n            dispose: panes.dispose\n        };\n    },\n    undefined,\n    { thing: \u0027PaneBatch\u0027, controls: glassControls }\n);',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Holograms"
    args={showing(effectExhibits, 'holograms')}
    argTypes={controlsOf(effectExhibits, 'holograms')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/effects/_stories/Effects.exhibits.ts` (id `holograms`).\n\n**`Hologram`**: One hologram: a sheet of moving light, placed by a transform (position, a turn about the vertical, scale `[wide, high]`) and drawn with others by a `HologramBatch`. It knows its colour and how far it has come on (`ignite.ts`), nothing of the GPU.\n\n- Where: `src/lib/engine/effects/surface/hologram.ts:24`\n- Used by: `src/lib/environment/base/signs/hologram-sheet.ts`\n\n**`HologramBatch`**: The holograms of one place, drawn in a single call: each a `Hologram`, added over whatever is behind. Not blocks (they are light); the `holo` shader draws what is on them.\n\n- Where: `src/lib/engine/effects/surface/hologram-batch.ts:17`\n- Used by: `src/lib/visit/city/metropolis/build/city-parts.ts`, `src/lib/visit/street/street-parts.ts`'
            },
            source: {
                type: 'code',
                code: 'import { Hologram } from \u0027#lib/engine/effects/surface/hologram\u0027;\nimport { HologramBatch } from \u0027#lib/engine/effects/surface/hologram-batch\u0027;\n\n    \u0027holograms\u0027,\n    \u0027Holograms\u0027,\n    ({ scene, shaders }, v) => {\n        const [wide, high, atY, apart] = [\u0027wide\u0027, \u0027high\u0027, \u0027atY\u0027, \u0027apart\u0027].map((n) => num(v, n));\n        const turn = (num(v, \u0027turn\u0027) * Math.PI) / 180;\n        const hung = (x: number, tint: [number, number, number]) =>\n            new Hologram({ transform: { position: [x, atY, 0], rotation: [0, Math.PI + turn, 0], scale: [wide, high, 1] }, tint });\n        const field = new HologramBatch({\n            scene,\n            shaders,\n            name: \u0027exhibit-holograms\u0027,\n            holograms: [hung(-apart, rgbOf(v.tintA)), hung(apart, rgbOf(v.tintB))]\n        });\n        let time = 0;\n        return {\n            update: (dt) => {\n                time += dt;\n                const base = flag(v, \u0027replay\u0027) ? (time % LOOP) - 0.5 : num(v, \u0027since\u0027);\n                field.power((i) => base - i * num(v, \u0027stagger\u0027), flag(v, \u0027still\u0027));\n                field.update(dt);\n            },\n            setActive: field.setActive,\n            dispose: field.dispose\n        };\n    },\n    undefined,\n    { thing: \u0027HologramBatch\u0027, controls: hologramControls }\n);',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Screens"
    args={showing(effectExhibits, 'screens')}
    argTypes={controlsOf(effectExhibits, 'screens')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/effects/_stories/Effects.exhibits.ts` (id `screens`).\n\n**`Screen`**: One lit screen on a wall with someone on it: a presenter talking, until every screen goes wrong at once. A flat sheet (the `screen` shader draws what is on it, in coarse square pixels). A screen of an `eye` shows nothing until it looks, and then one great eye. It knows its place and how it is (`on`, `look`, `anger`), nothing of the GPU; a `ScreenBatch` draws it with the others.\n\n- Where: `src/lib/engine/effects/surface/screen.ts:35`\n- Used by: `src/lib/visit/street/signage/ads.ts`\n\n**`ScreenBatch`**: The screens of one place, drawn in a single call: each a `Screen`, flat sheets the `screen` shader draws what is on, in coarse square pixels, as voxel as the wall behind.\n\n- Where: `src/lib/engine/effects/surface/screen-batch.ts:17`\n- Used by: `src/lib/visit/street/street-parts.ts`'
            },
            source: {
                type: 'code',
                code: 'import { Screen } from \u0027#lib/engine/effects/surface/screen\u0027;\nimport { ScreenBatch } from \u0027#lib/engine/effects/surface/screen-batch\u0027;\n\n    \u0027screens\u0027,\n    \u0027Screens\u0027,\n    ({ scene, shaders }, v) => {\n        const [wide, high, height, apart] = [\u0027wide\u0027, \u0027high\u0027, \u0027height\u0027, \u0027apart\u0027].map((n) => num(v, n));\n        const shows = (name: string) => String(v[name]) as \u0027talker\u0027 | \u0027eye\u0027;\n        const wall = new ScreenBatch({\n            scene,\n            shaders,\n            name: \u0027exhibit-screens\u0027,\n            screens: [\n                new Screen({ at: [-apart, height, 0], facing: [0, -1], wide, high, shows: shows(\u0027showsLeft\u0027), seed: num(v, \u0027seedLeft\u0027) }),\n                new Screen({ at: [apart, height, 0], facing: [0, -1], wide, high, shows: shows(\u0027showsRight\u0027), seed: num(v, \u0027seedRight\u0027) })\n            ]\n        });\n        let time = 0;\n        return {\n            update: (dt) => {\n                time += dt;\n                // they come on, turn to look, and go angry, one after the other\n                const phase = (time % LOOP) / LOOP;\n                wall.set(() =>\n                    flag(v, \u0027autoplay\u0027) ? { on: Math.min(1, phase * 4), look: phase, anger: phase * phase } : { on: num(v, \u0027on\u0027), look: num(v, \u0027look\u0027), anger: num(v, \u0027anger\u0027) }\n                );\n                wall.update(dt);\n            },\n            setActive: wall.setActive,\n            dispose: wall.dispose\n        };\n    },\n    undefined,\n    { thing: \u0027ScreenBatch\u0027, controls: screenControls }\n);',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Neon signs"
    args={showing(effectExhibits, 'neon')}
    argTypes={controlsOf(effectExhibits, 'neon')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/effects/_stories/Effects.exhibits.ts` (id `neon`).\n\n**`NeonBatch`**: Neon signs hung in the world: a panel each, its words drawn once into one picture (the browser\u0027s own text, so any script reads) and lit by the `neon` shader as glass tubes with a glow round them. Not blocks: no voxel text.\n\n- Where: `src/lib/engine/effects/light/neon.ts:238`\n- Used by: `src/lib/visit/arcade/look/arcade-set.ts`, `src/lib/visit/street/street-parts.ts`\n\n**`NeonSign`**: One neon sign: its words (drawn once into the batch\u0027s picture), and how it hangs and burns now (`NeonState`). It knows nothing of the GPU; a `NeonBatch` draws it with the others. One not lit is dark and not drawn.\n\n- Where: `src/lib/engine/effects/light/neon.ts:119`\n- Used by: `src/lib/visit/arcade/look/arcade-signs.ts`, `src/lib/visit/street/street-parts.ts`'
            },
            source: {
                type: 'code',
                code: 'import { NeonBatch } from \u0027#lib/engine/effects/light/neon\u0027;\nimport { NeonSign } from \u0027#lib/engine/effects/light/neon\u0027;\n\n    \u0027neon\u0027,\n    \u0027Neon signs\u0027,\n    ({ scene, shaders }, v) => {\n        const signs = new NeonBatch({\n            scene,\n            shaders,\n            name: \u0027exhibit-neon\u0027,\n            signs: SIGNS.map(\n                (s) =>\n                    new NeonSign({\n                        id: s.id,\n                        text: String(v[`${s.id}Text`]),\n                        vertical: flag(v, `${s.id}Vertical`),\n                        size: num(v, `${s.id}Size`)\n                    })\n            ),\n            font: { family: \u0027Noto Sans JP Signs\u0027, url: \u0027/fonts/noto-sans-jp-subset.woff2\u0027 }\n        });\n        signs.setActive(true);\n        return {\n            update: (dt) => {\n                signs.show(\n                    SIGNS.map((s): NeonState => ({\n                        id: s.id,\n                        at: [num(v, `${s.id}X`), 4, 0],\n                        across: [1, 0],\n                        out: [0, 1],\n                        colour: rgbOf(v[`${s.id}Colour`]),\n                        lit: num(v, `${s.id}Lit`),\n                        flicker: Number(v[`${s.id}Flicker`]) as 0 | 1 | 2\n                    }))\n                );\n                signs.update(dt);\n            },\n            dispose: signs.dispose\n        };\n    },\n    undefined,\n    { thing: \u0027NeonBatch\u0027, controls: neonControls }\n);',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Falling debris"
    args={showing(effectExhibits, 'debris')}
    argTypes={controlsOf(effectExhibits, 'debris')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/effects/_stories/Effects.exhibits.ts` (id `debris`).\n\n**`DebrisEmitter`**: The fall\u0027s debris, and the street\u0027s blasts: a `ChunkPool` with the `debris` shader.\n\n- Where: `src/lib/engine/effects/particles/debris.ts:74`\n- Used by: `src/lib/visit/street/street-parts.ts`'
            },
            source: {
                type: 'code',
                code: 'import { DebrisEmitter } from \u0027#lib/engine/effects/particles/debris\u0027;\n\n    \u0027debris\u0027,\n    \u0027Falling debris\u0027,\n    ({ scene, shaders }, v) => {\n        const rubble = new DebrisEmitter({ scene, shaders, capacity: num(v, \u0027capacity\u0027) });\n        let time = 0;\n        return {\n            update: (dt) => {\n                time += dt;\n                const fall = (time % num(v, \u0027fall\u0027)) / num(v, \u0027fall\u0027);\n                const [spread, height] = [num(v, \u0027spread\u0027), num(v, \u0027height\u0027)];\n                const chunks: ChunkSpec[] = Array.from({ length: num(v, \u0027count\u0027) }, (_, i) => ({\n                    at: [Math.sin(i * 2.4) * spread, height - fall * height * (0.6 + (i % 5) * 0.1), Math.cos(i * 1.7) * spread],\n                    spin: time * (num(v, \u0027spin\u0027) + (i % 4)),\n                    size: num(v, \u0027size\u0027) + (i % 3) * 0.25\n                }));\n                rubble.place(chunks);\n            },\n            dispose: rubble.dispose\n        };\n    },\n    undefined,\n    { thing: \u0027FallDebris\u0027, controls: debrisControls }\n);',
                transform: keep
            }
        }
    }}
/>
<Story
    name="What the shot takes"
    args={showing(effectExhibits, 'dissolve')}
    argTypes={controlsOf(effectExhibits, 'dissolve')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/effects/_stories/Effects.exhibits.ts` (id `dissolve`).\n\n**`Dissolve`**: What the shot takes (docs/features/opening-chase.md): the body is cubes, and a noise front eats them away from the top down. The whole body is matrix code in the beam\u0027s colour (`BEAM_COLOUR`, the arm\u0027s own) from the first frame, and each cube wears away where it stands as the front passes, shrinking to nothing; none falls. Under reduced motion nothing shrinks or falls: the body stands and fades to the beam\u0027s colour. A handful of bodies at most, so the matrices are rebuilt on the CPU.\n\n- Where: `src/lib/engine/effects/particles/shot-dissolve.ts:98`\n- Used by: `src/lib/visit/street/street-parts.ts`'
            },
            source: {
                type: 'code',
                code: 'import { Dissolve } from \u0027#lib/engine/effects/particles/shot-dissolve\u0027;\n\n    \u0027dissolve\u0027,\n    \u0027What the shot takes\u0027,\n    ({ scene, shaders }, v) => {\n        const taken = new Dissolve({ scene, shaders, capacity: num(v, \u0027capacity\u0027), reduced: flag(v, \u0027reduced\u0027) });\n        let time = 0;\n        let begun = 0;\n        return {\n            update: (dt) => {\n                time += dt;\n                // one after another, in a row, each begun in its turn\n                while (begun \u003c num(v, \u0027bodies\u0027) && time >= begun * num(v, \u0027gap\u0027)) {\n                    taken.begin(400 + begun, [(begun - (num(v, \u0027bodies\u0027) - 1) / 2) * 1.2, 0, 0]);\n                    begun++;\n                }\n                if (time > num(v, \u0027bodies\u0027) * num(v, \u0027gap\u0027) + 1.5) [time, begun] = [0, 0];\n                taken.step(dt);\n            },\n            dispose: taken.dispose\n        };\n    },\n    undefined,\n    { thing: \u0027Dissolve\u0027, controls: dissolveControls }\n);',
                transform: keep
            }
        }
    }}
/>
<Story
    name="What the visor has hold of"
    args={showing(effectExhibits, 'target')}
    argTypes={controlsOf(effectExhibits, 'target')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/effects/_stories/Effects.exhibits.ts` (id `target`).\n\n**`TargetField`**: What the visor has hold of, picked out in the world (owner, 2026-12-23): a volume of light round each, outlined along its edges. Scanned (cyan): bands of light sweep up and down it. Attacked: the outline is hard and pulses (a shot\u0027s own bodies are scanned instead, in green). Added over whatever is behind; light, not blocks. A handful at most.\n\n- Where: `src/lib/engine/effects/surface/target-field.ts:130`\n- Used by: `src/lib/visit/street/street-parts.ts`'
            },
            source: {
                type: 'code',
                code: 'import { TargetField } from \u0027#lib/engine/effects/surface/target-field\u0027;\n\n    \u0027target\u0027,\n    \u0027What the visor has hold of\u0027,\n    ({ scene, shaders }, v) => {\n        const field = new TargetField({ scene, shaders, capacity: num(v, \u0027capacity\u0027) });\n        return {\n            update: (dt) => field.show([{ at: [0, num(v, \u0027height\u0027), 0], mode: flag(v, \u0027attack\u0027) ? \u0027attack\u0027 : \u0027scan\u0027 }], dt),\n            dispose: field.dispose\n        };\n    },\n    undefined,\n    { thing: \u0027TargetField\u0027, controls: targetControls }\n);',
                transform: keep
            }
        }
    }}
/>
