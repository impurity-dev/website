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
                        'Each effect alone on a plinth: the owning class, used as the game uses it. Every control says whose it is: a variable of the class on show (named for where it lives on it), or something only this story does to show it (the loop, the layout of the panes): see `stage/controls.ts`.\n\n7 stories, each one thing alone. Open a story\u0027s Docs for where its code is and how the game uses it; the Source tab shows the code that builds it.\n\nIn `src/lib/engine/effects`: `Beam`, `Steam`, `Window glass`, `Holograms`, `Screens`, `Neon signs`, `Falling debris`.'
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
                story: 'Made in `src/lib/engine/effects/Effects.exhibits.ts` (id `beam`).\n\n**`Beam`**: A smooth, see-through cone of light that adds itself over whatever is behind it.\n\n- Where: `src/lib/engine/effects/beam.ts:31`\n- Used by: `src/lib/app/world/hunt.ts`, `src/lib/kit/watcher/flock.ts`, `src/lib/visit/city/places/place-realm.ts`, `src/lib/visit/city/metropolis/metropolis.ts`'
            },
            source: {
                type: 'code',
                code: 'import { Beam } from \u0027#lib/engine/effects/beam\u0027;\n\nconst beam = onPlinth(\n\t\u0027beam\u0027,\n\t\u0027Beam\u0027,\n\t({ scene, shaders }, v) => {\n\t\tconst light = new Beam({ scene, shaders, name: \u0027exhibit-beam\u0027, tint: rgbOf(v.tint) });\n\t\tlet time = 0;\n\t\treturn {\n\t\t\tupdate: (dt) => {\n\t\t\t\ttime += dt;\n\t\t\t\tconst swing = Math.sin(time * num(v, \u0027swaySpeed\u0027)) * num(v, \u0027sway\u0027);\n\t\t\t\tlight.set(\n\t\t\t\t\t{\n\t\t\t\t\t\tapex: [num(v, \u0027apexX\u0027), num(v, \u0027apexY\u0027), num(v, \u0027apexZ\u0027)],\n\t\t\t\t\t\ttip: [num(v, \u0027tipX\u0027) + swing, num(v, \u0027tipY\u0027), num(v, \u0027tipZ\u0027)],\n\t\t\t\t\t\tradius: num(v, \u0027radius\u0027),\n\t\t\t\t\t\tpower: num(v, \u0027power\u0027),\n\t\t\t\t\t\ttint: rgbOf(v.tint)\n\t\t\t\t\t},\n\t\t\t\t\tdt\n\t\t\t\t);\n\t\t\t},\n\t\t\tdispose: light.dispose\n\t\t};\n\t},\n\tundefined,\n\t{ thing: \u0027Beam\u0027, controls: beamControls }\n);',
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
                story: 'Made in `src/lib/engine/effects/Effects.exhibits.ts` (id `steam`).\n\n**`SteamEmitter`**: A plume of steam: soft puffs that rise from a point, drift, swell and fade, over and over. Not voxels (they are for the world): each puff is a flat soft disc turned to the eyes, laid over what is behind it. The shader moves every puff; this only says where and how.\n\n- Where: `src/lib/engine/effects/steam.ts:52`\n- Used by: `src/lib/visit/street/street-set.ts`'
            },
            source: {
                type: 'code',
                code: 'import { SteamEmitter } from \u0027#lib/engine/effects/steam\u0027;\n\nconst steam = onPlinth(\n\t\u0027steam\u0027,\n\t\u0027Steam\u0027,\n\t({ scene, shaders }, v) => {\n\t\tconst plume = new SteamEmitter({\n\t\t\tscene,\n\t\t\tshaders,\n\t\t\tname: \u0027exhibit-steam\u0027,\n\t\t\toptions: {\n\t\t\t\tat: [num(v, \u0027atX\u0027), num(v, \u0027atY\u0027), num(v, \u0027atZ\u0027)],\n\t\t\t\tdrift: [num(v, \u0027driftX\u0027), num(v, \u0027driftZ\u0027)],\n\t\t\t\tpuffs: num(v, \u0027puffs\u0027),\n\t\t\t\tlife: num(v, \u0027life\u0027),\n\t\t\t\trise: num(v, \u0027rise\u0027),\n\t\t\t\tsize: num(v, \u0027size\u0027),\n\t\t\t\tstrength: num(v, \u0027strength\u0027)\n\t\t\t}\n\t\t});\n\t\treturn {\n\t\t\tupdate: (dt) => {\n\t\t\t\tplume.setActive(flag(v, \u0027active\u0027));\n\t\t\t\tplume.place([num(v, \u0027atX\u0027), num(v, \u0027atY\u0027), num(v, \u0027atZ\u0027)], num(v, \u0027strength\u0027));\n\t\t\t\tplume.update(dt);\n\t\t\t},\n\t\t\tdispose: plume.dispose\n\t\t};\n\t},\n\tundefined,\n\t{ thing: \u0027SteamPlume\u0027, controls: steamControls }\n);',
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
                story: 'Made in `src/lib/engine/effects/Effects.exhibits.ts` (id `glass`).\n\n**`PaneGlass`**: Panes of window glass, see-through, placed by the page (a handful of them: the windows of a train). Not voxels: glass is one smooth sheet.\n\n- Where: `src/lib/engine/effects/glass.ts:20`\n- Used by: `src/lib/visit/arcade/arcade-set.ts`, `src/lib/visit/street/street-set.ts`'
            },
            source: {
                type: 'code',
                code: 'import { PaneGlass } from \u0027#lib/engine/effects/glass\u0027;\n\nconst glass = onPlinth(\n\t\u0027glass\u0027,\n\t\u0027Window glass\u0027,\n\t({ scene, shaders }, v) => {\n\t\tconst count = num(v, \u0027count\u0027);\n\t\tconst panes = new PaneGlass({ scene, shaders, name: \u0027exhibit-glass\u0027, count });\n\t\tpanes.setActive(true);\n\t\treturn {\n\t\t\tupdate: (dt) => {\n\t\t\t\t// each: across it, up it, out of it, then its middle\n\t\t\t\tconst w = num(v, \u0027width\u0027);\n\t\t\t\tconst matrices = new Float32Array(count * 16);\n\t\t\t\tfor (let i = 0; i \u003c count; i++) {\n\t\t\t\t\tconst x = (i - (count - 1) / 2) * (w + num(v, \u0027gap\u0027));\n\t\t\t\t\tmatrices.set(\n\t\t\t\t\t\t[\n\t\t\t\t\t\t\tw,\n\t\t\t\t\t\t\t0,\n\t\t\t\t\t\t\t0,\n\t\t\t\t\t\t\t0,\n\t\t\t\t\t\t\t0,\n\t\t\t\t\t\t\tnum(v, \u0027height\u0027),\n\t\t\t\t\t\t\t0,\n\t\t\t\t\t\t\t0,\n\t\t\t\t\t\t\t0,\n\t\t\t\t\t\t\t0,\n\t\t\t\t\t\t\tnum(v, \u0027thickness\u0027),\n\t\t\t\t\t\t\t0,\n\t\t\t\t\t\t\tx,\n\t\t\t\t\t\t\tnum(v, \u0027raise\u0027),\n\t\t\t\t\t\t\t0,\n\t\t\t\t\t\t\t1\n\t\t\t\t\t\t],\n\t\t\t\t\t\ti * 16\n\t\t\t\t\t);\n\t\t\t\t}\n\t\t\t\tpanes.place(matrices, num(v, \u0027lit\u0027));\n\t\t\t\tpanes.update(dt);\n\t\t\t},\n\t\t\tdispose: panes.dispose\n\t\t};\n\t},\n\tundefined,\n\t{ thing: \u0027PaneGlass\u0027, controls: glassControls }\n);',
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
                story: 'Made in `src/lib/engine/effects/Effects.exhibits.ts` (id `holograms`).\n\n**`Holograms`**: Holograms: sheets of moving light hung in the air, each in its colour, added over whatever is behind. Not blocks (they are light); the `holo` shader draws what is on them.\n\n- Where: `src/lib/engine/effects/holograms.ts:52`\n- Used by: `src/lib/visit/city/metropolis/metropolis.ts`, `src/lib/visit/street/street-set.ts`'
            },
            source: {
                type: 'code',
                code: 'import { Holograms } from \u0027#lib/engine/effects/holograms\u0027;\n\nconst holograms = onPlinth(\n\t\u0027holograms\u0027,\n\t\u0027Holograms\u0027,\n\t({ scene, shaders }, v) => {\n\t\tconst [wide, high, height, apart] = [\u0027wide\u0027, \u0027high\u0027, \u0027height\u0027, \u0027apart\u0027].map((n) =>\n\t\t\tnum(v, n)\n\t\t);\n\t\tconst field = new Holograms({\n\t\t\tscene,\n\t\t\tshaders,\n\t\t\tname: \u0027exhibit-holograms\u0027,\n\t\t\tholograms: [\n\t\t\t\t{ at: [-apart, height, 0], facing: [0, -1], wide, high, tint: rgbOf(v.tintA) },\n\t\t\t\t{ at: [apart, height, 0], facing: [0, -1], wide, high, tint: rgbOf(v.tintB) }\n\t\t\t]\n\t\t});\n\t\tlet time = 0;\n\t\treturn {\n\t\t\tupdate: (dt) => {\n\t\t\t\ttime += dt;\n\t\t\t\tconst base = flag(v, \u0027replay\u0027) ? (time % LOOP) - 0.5 : num(v, \u0027since\u0027);\n\t\t\t\tfield.power((i) => base - i * num(v, \u0027stagger\u0027), flag(v, \u0027still\u0027));\n\t\t\t\tfield.update(dt);\n\t\t\t},\n\t\t\tsetActive: field.setActive,\n\t\t\tdispose: field.dispose\n\t\t};\n\t},\n\tundefined,\n\t{ thing: \u0027Holograms\u0027, controls: hologramControls }\n);',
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
                story: 'Made in `src/lib/engine/effects/Effects.exhibits.ts` (id `screens`).\n\n**`Screens`**: Lit screens on walls with someone on them: a presenter talking, until it stops and looks at you. Flat sheets (the `screen` shader draws what is on them, in coarse square pixels, as voxel as the wall behind). A screen of an `eye` shows nothing until it looks, and then one great eye.\n\n- Where: `src/lib/engine/effects/screens.ts:71`\n- Used by: `src/lib/visit/street/street-set.ts`'
            },
            source: {
                type: 'code',
                code: 'import { Screens } from \u0027#lib/engine/effects/screens\u0027;\n\nconst screens = onPlinth(\n\t\u0027screens\u0027,\n\t\u0027Screens\u0027,\n\t({ scene, shaders }, v) => {\n\t\tconst [wide, high, height, apart] = [\u0027wide\u0027, \u0027high\u0027, \u0027height\u0027, \u0027apart\u0027].map((n) =>\n\t\t\tnum(v, n)\n\t\t);\n\t\tconst shows = (name: string) => String(v[name]) as Screen[\u0027shows\u0027];\n\t\tconst wall = new Screens({\n\t\t\tscene,\n\t\t\tshaders,\n\t\t\tname: \u0027exhibit-screens\u0027,\n\t\t\tscreens: [\n\t\t\t\t{\n\t\t\t\t\tat: [-apart, height, 0],\n\t\t\t\t\tfacing: [0, -1],\n\t\t\t\t\twide,\n\t\t\t\t\thigh,\n\t\t\t\t\tshows: shows(\u0027showsLeft\u0027),\n\t\t\t\t\tseed: num(v, \u0027seedLeft\u0027)\n\t\t\t\t},\n\t\t\t\t{\n\t\t\t\t\tat: [apart, height, 0],\n\t\t\t\t\tfacing: [0, -1],\n\t\t\t\t\twide,\n\t\t\t\t\thigh,\n\t\t\t\t\tshows: shows(\u0027showsRight\u0027),\n\t\t\t\t\tseed: num(v, \u0027seedRight\u0027)\n\t\t\t\t}\n\t\t\t]\n\t\t});\n\t\tlet time = 0;\n\t\treturn {\n\t\t\tupdate: (dt) => {\n\t\t\t\ttime += dt;\n\t\t\t\t// they come on, turn to look, and go angry, one after the other\n\t\t\t\tconst phase = (time % LOOP) / LOOP;\n\t\t\t\twall.set(() =>\n\t\t\t\t\tflag(v, \u0027autoplay\u0027)\n\t\t\t\t\t\t? { on: Math.min(1, phase * 4), look: phase, anger: phase * phase }\n\t\t\t\t\t\t: { on: num(v, \u0027on\u0027), look: num(v, \u0027look\u0027), anger: num(v, \u0027anger\u0027) }\n\t\t\t\t);\n\t\t\t\twall.update(dt);\n\t\t\t},\n\t\t\tsetActive: wall.setActive,\n\t\t\tdispose: wall.dispose\n\t\t};\n\t},\n\tundefined,\n\t{ thing: \u0027Screens\u0027, controls: screenControls }\n);',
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
                story: 'Made in `src/lib/engine/effects/Effects.exhibits.ts` (id `neon`).\n\n**`NeonSigns`**: Neon signs hung in the world: a panel each, its words drawn once into one picture (the browser\u0027s own text, so any script reads) and lit by the `neon` shader as glass tubes with a glow round them. Not blocks: no voxel text.\n\n- Where: `src/lib/engine/effects/neon.ts:124`\n- Used by: `src/lib/visit/arcade/arcade-set.ts`, `src/lib/visit/street/street-set.ts`'
            },
            source: {
                type: 'code',
                code: 'import { NeonSigns } from \u0027#lib/engine/effects/neon\u0027;\n\nconst neon = onPlinth(\n\t\u0027neon\u0027,\n\t\u0027Neon signs\u0027,\n\t({ scene, shaders }, v) => {\n\t\tconst signs = new NeonSigns({\n\t\t\tscene,\n\t\t\tshaders,\n\t\t\tname: \u0027exhibit-neon\u0027,\n\t\t\tsigns: SIGNS.map((s) => ({\n\t\t\t\tid: s.id,\n\t\t\t\ttext: String(v[`${s.id}Text`]),\n\t\t\t\tvertical: flag(v, `${s.id}Vertical`),\n\t\t\t\tsize: num(v, `${s.id}Size`)\n\t\t\t})),\n\t\t\tfont: { family: \u0027Noto Sans JP Signs\u0027, url: \u0027/fonts/noto-sans-jp-subset.woff2\u0027 }\n\t\t});\n\t\tsigns.setActive(true);\n\t\treturn {\n\t\t\tupdate: (dt) => {\n\t\t\t\tsigns.show(\n\t\t\t\t\tSIGNS.map((s): NeonState => ({\n\t\t\t\t\t\tid: s.id,\n\t\t\t\t\t\tat: [num(v, `${s.id}X`), 4, 0],\n\t\t\t\t\t\tacross: [1, 0],\n\t\t\t\t\t\tout: [0, 1],\n\t\t\t\t\t\tcolour: rgbOf(v[`${s.id}Colour`]),\n\t\t\t\t\t\tlit: num(v, `${s.id}Lit`),\n\t\t\t\t\t\tflicker: Number(v[`${s.id}Flicker`]) as 0 | 1 | 2\n\t\t\t\t\t}))\n\t\t\t\t);\n\t\t\t\tsigns.update(dt);\n\t\t\t},\n\t\t\tdispose: signs.dispose\n\t\t};\n\t},\n\tundefined,\n\t{ thing: \u0027NeonSigns\u0027, controls: neonControls }\n);',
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
                story: 'Made in `src/lib/engine/effects/Effects.exhibits.ts` (id `debris`).\n\n**`DebrisEmitter`**: Pieces of what falls with you (the fall\u0027s swirl of voxels and the city\u0027s cars, people and blocks): plain cubes, each placed, turned and sized by the page every frame. A handful at most, so the matrices are rebuilt on the CPU.\n\n- Where: `src/lib/engine/effects/debris.ts:71`\n- Used by: `src/lib/visit/street/street-set.ts`'
            },
            source: {
                type: 'code',
                code: 'import { DebrisEmitter } from \u0027#lib/engine/effects/debris\u0027;\n\nconst debris = onPlinth(\n\t\u0027debris\u0027,\n\t\u0027Falling debris\u0027,\n\t({ scene, shaders }, v) => {\n\t\tconst rubble = new DebrisEmitter(scene, shaders, num(v, \u0027capacity\u0027));\n\t\tlet time = 0;\n\t\treturn {\n\t\t\tupdate: (dt) => {\n\t\t\t\ttime += dt;\n\t\t\t\tconst fall = (time % num(v, \u0027fall\u0027)) / num(v, \u0027fall\u0027);\n\t\t\t\tconst [spread, height] = [num(v, \u0027spread\u0027), num(v, \u0027height\u0027)];\n\t\t\t\tconst chunks: Chunk[] = Array.from({ length: num(v, \u0027count\u0027) }, (_, i) => ({\n\t\t\t\t\tat: [\n\t\t\t\t\t\tMath.sin(i * 2.4) * spread,\n\t\t\t\t\t\theight - fall * height * (0.6 + (i % 5) * 0.1),\n\t\t\t\t\t\tMath.cos(i * 1.7) * spread\n\t\t\t\t\t],\n\t\t\t\t\tspin: time * (num(v, \u0027spin\u0027) + (i % 4)),\n\t\t\t\t\tsize: num(v, \u0027size\u0027) + (i % 3) * 0.25\n\t\t\t\t}));\n\t\t\t\trubble.place(chunks);\n\t\t\t},\n\t\t\tdispose: rubble.dispose\n\t\t};\n\t},\n\tundefined,\n\t{ thing: \u0027FallDebris\u0027, controls: debrisControls }\n);',
                transform: keep
            }
        }
    }}
/>
