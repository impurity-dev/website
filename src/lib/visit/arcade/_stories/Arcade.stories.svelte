<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { controlsOf, showing } from '#lib/_storybook/stage/plinth';
    import StageView from '#lib/_storybook/stage/StageView.svelte';
    import { arcadeExhibits } from './Arcade.exhibits';

    /** Show the code as written: Storybook's Svelte source step would otherwise blank it. */
    const keep = (code: string) => code;

    const { Story } = defineMeta({
        title: 'exhibits/Arcade',
        component: StageView,
        tags: ['autodocs'],
        parameters: {
            docs: {
                description: {
                    component:
                        'The arcade\u0027s cabinet screens alone, each playing its demo, and its kart loop.\n\n4 stories, each one thing alone. Open a story\u0027s Docs for where its code is and how the game uses it; the Source tab shows the code that builds it.\n\nIn `src/lib/visit/arcade/_stories`: `Cabinet screens`, `The kart loop`, `Confetti`, `The kart scoreboard`.'
                }
            }
        },
        args: { gameRig: false, whole: true }
    });
</script>

<Story
    name="Cabinet screens"
    args={showing(arcadeExhibits, 'cabinets')}
    argTypes={controlsOf(arcadeExhibits, 'cabinets')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/arcade/_stories/Arcade.exhibits.ts` (id `cabinets`).\n\n**`CabinetScreens`**: The live cabinets\u0027 screens: a flat box laid over each cabinet\u0027s face, drawn by the `cabinet` shader (chunky pixels on a curved tube). Each runs its attract loop; played, it runs its demo for a while (`DEMO_SECONDS`). DEEP STACK stays dark. The shader draws every pixel; this says only where the screens are, which game each is, and when it was played.\n\n- Where: `src/lib/visit/arcade/look/arcade-screens.ts:105`\n- Used by: `src/lib/visit/arcade/look/arcade-set.ts`\n\n**`SCREENS`**: The live cabinets, each with its game: the order the shader knows them in.\n\n- Where: `src/lib/visit/arcade/look/arcade-screens.ts:24`\n- Used by: only this story'
            },
            source: {
                type: 'code',
                code: 'import { CabinetScreens } from \u0027#lib/visit/arcade/look/arcade-screens\u0027;\nimport { SCREENS } from \u0027#lib/visit/arcade/look/arcade-screens\u0027;\n\n    \u0027cabinets\u0027,\n    \u0027Cabinet screens\u0027,\n    ({ scene, shaders }, v) => {\n        const row = new CabinetScreens({ scene, shaders });\n        let time = Infinity;\n        return {\n            update: (dt) => {\n                time += dt;\n                // each demo is played, runs its length, and is played again\n                if (time >= Number(v.every)) {\n                    time = 0;\n                    SCREENS.forEach(({ id }) => {\n                        if (v.play === \u0027all\u0027 || v.play === id) row.play(id);\n                    });\n                    if (v.glimpse) row.glimpse();\n                }\n                row.update(dt);\n            },\n            dispose: row.dispose\n        };\n    },\n    { position: [0, 5, -16], target: [0, 5, 0] },\n    { thing: \u0027CabinetScreens\u0027, controls }\n);\n\n// #lib/visit/arcade/look/arcade-screens\nexport const SCREENS = CABINETS.filter((c) => !(\u0027dead\u0027 in c && c.dead)).map((c, game) => ({\n    id: c.id,\n    game,\n    x: c.x\n}));',
                transform: keep
            }
        }
    }}
/>
<Story
    name="The kart loop"
    args={showing(arcadeExhibits, 'karts')}
    argTypes={controlsOf(arcadeExhibits, 'karts')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/arcade/_stories/Arcade.exhibits.ts` (id `karts`).\n\n**`WORLD_FRAME`**: The world\u0027s own axes.\n\n- Where: `src/lib/engine/voxels/town.ts:195`\n- Used by: `src/lib/_storybook/stage/structures.ts`, `src/lib/visit/arcade/look/arcade-screens.ts`\n\n**`Karts`**: The kart loop in the back hall, seen from the deck high over it: five karts on an oval, each one mesh of parts (body, nose, four wheels, seat, wing and its struts, lamps, steering wheel) drawn by the `kart` shader, each with a driver sat in it (`drivers`, the city\u0027s jointed people). This says where each stands (from the cluster\u0027s `Snapshot`, `track.ts`) and what it is to the cluster; the rules are `track.ts`, never here.\n\n- Where: `src/lib/visit/arcade/cabinets/karts.ts:213`\n- Used by: `src/lib/visit/arcade/look/arcade-set.ts`\n\n**`Track`**: The back room\u0027s kart track: a small consensus cluster you can break from the gokarts spot. Five karts are the nodes of one system; one is the leader. A lap only counts once a quorum of the leader\u0027s side has crossed the line for it (`COMMIT`), so killing the leader stalls the pack until an election, and a partition leaves the smaller side running laps that never commit. `heal` rejoins the sides and replays what was lost. Optional: nothing here gates a lesson, a ticket or the grant. Pure and without randomness: each kart\u0027s pace comes from its number, so a run repeats exactly. Time arrives as `tick`. The world and the sound read `snapshot()`; they never change it.\n\n- Where: `src/lib/visit/arcade/cabinets/track.ts:163`\n- Used by: `src/lib/visit/arcade/look/arcade-set.ts`'
            },
            source: {
                type: 'code',
                code: 'import { WORLD_FRAME } from \u0027#lib/engine/voxels/town\u0027;\nimport { Karts } from \u0027#lib/visit/arcade/cabinets/karts\u0027;\nimport { Track } from \u0027#lib/visit/arcade/cabinets/track\u0027;\n\n    \u0027karts\u0027,\n    \u0027The kart loop\u0027,\n    ({ scene, shaders }, v) => {\n        const track = new Track();\n        const row = new Karts({ scene, shaders, frame: WORLD_FRAME });\n        if (v.cluster === \u0027leader down\u0027) track.kill();\n        if (v.cluster === \u0027partitioned\u0027) track.partition();\n        row.setActive(true);\n        return {\n            update: (dt) => {\n                track.tick(dt);\n                row.show(track.snapshot());\n                row.update(dt);\n            },\n            dispose: row.dispose\n        };\n    },\n    { position: [0, 40, 50], target: [0, 0, 108] },\n    { thing: \u0027Karts\u0027, controls: kartControls }\n);\n\n// #lib/engine/voxels/town\nexport const WORLD_FRAME: Frame = { at: (p) => p, x: [1, 0, 0], z: [0, 0, 1] };',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Confetti"
    args={showing(arcadeExhibits, 'confetti')}
    argTypes={controlsOf(arcadeExhibits, 'confetti')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/arcade/_stories/Arcade.exhibits.ts` (id `confetti`).\n\n**`ConfettiEmitter`**: ConfettiEmitter, shot from cannons either side of the line as a kart makes a lap (owner, 2026-12-14). `ConfettiEmitterBurst` is the pure flight of the paper (seeded: the same lap, the same burst); `ConfettiEmitter` draws it, one thin-instanced flat box a piece, in the `confetti` shader. The sound is `arcade.lapped`\u0027s.\n\n- Where: `src/lib/visit/arcade/look/confetti.ts:117`\n- Used by: `src/lib/visit/arcade/look/arcade-set.ts`'
            },
            source: {
                type: 'code',
                code: 'import { ConfettiEmitter } from \u0027#lib/visit/arcade/look/confetti\u0027;\n\n    \u0027confetti\u0027,\n    \u0027Confetti\u0027,\n    ({ scene, shaders }, v) => {\n        const shower = new ConfettiEmitter({ scene, shaders, floor: -20 });\n        shower.setActive(true);\n        let time = Infinity;\n        return {\n            update: (dt) => {\n                time += dt;\n                // a cannon each side of the line, every two seconds\n                if (time >= Number(v.every)) {\n                    time = 0;\n                    shower.fire([-4, 0, 0], [1, 0]);\n                    shower.fire([4, 0, 0], [-1, 0]);\n                }\n                shower.update(dt);\n            },\n            dispose: shower.dispose\n        };\n    },\n    { position: [0, 6, -22], target: [0, 8, 0] },\n    { thing: \u0027Confetti\u0027, controls: confettiControls }\n);',
                transform: keep
            }
        }
    }}
/>
<Story
    name="The kart scoreboard"
    args={showing(arcadeExhibits, 'scoreboard')}
    argTypes={controlsOf(arcadeExhibits, 'scoreboard')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/arcade/_stories/Arcade.exhibits.ts` (id `scoreboard`).\n\n**`WORLD_FRAME`**: The world\u0027s own axes.\n\n- Where: `src/lib/engine/voxels/town.ts:195`\n- Used by: `src/lib/_storybook/stage/structures.ts`, `src/lib/visit/arcade/look/arcade-screens.ts`\n\n**`Scoreboard`**: The scoreboard hung over the kart course: each kart\u0027s laps, who leads, what the cluster is doing, and the laps the quorum has agreed on. Its words are drawn into a picture (the browser\u0027s own text) whenever the count changes, and laid on a flat box by the `board` shader. `boardLines` is the pure part: the words for a snapshot.\n\n- Where: `src/lib/visit/arcade/cabinets/scoreboard.ts:95`\n- Used by: `src/lib/visit/arcade/look/arcade-set.ts`\n\n**`Track`**: The back room\u0027s kart track: a small consensus cluster you can break from the gokarts spot. Five karts are the nodes of one system; one is the leader. A lap only counts once a quorum of the leader\u0027s side has crossed the line for it (`COMMIT`), so killing the leader stalls the pack until an election, and a partition leaves the smaller side running laps that never commit. `heal` rejoins the sides and replays what was lost. Optional: nothing here gates a lesson, a ticket or the grant. Pure and without randomness: each kart\u0027s pace comes from its number, so a run repeats exactly. Time arrives as `tick`. The world and the sound read `snapshot()`; they never change it.\n\n- Where: `src/lib/visit/arcade/cabinets/track.ts:163`\n- Used by: `src/lib/visit/arcade/look/arcade-set.ts`'
            },
            source: {
                type: 'code',
                code: 'import { WORLD_FRAME } from \u0027#lib/engine/voxels/town\u0027;\nimport { Scoreboard } from \u0027#lib/visit/arcade/cabinets/scoreboard\u0027;\nimport { Track } from \u0027#lib/visit/arcade/cabinets/track\u0027;\n\n    \u0027scoreboard\u0027,\n    \u0027The kart scoreboard\u0027,\n    ({ scene, shaders }, v) => {\n        const track = new Track();\n        if (v.cluster === \u0027leader down\u0027) track.kill();\n        if (v.cluster === \u0027partitioned\u0027) track.partition();\n        const board = new Scoreboard({ scene, shaders, frame: WORLD_FRAME });\n        board.setActive(true);\n        return {\n            update: (dt) => {\n                track.tick(dt);\n                board.show(track.snapshot());\n                board.update(dt);\n            },\n            dispose: board.dispose\n        };\n    },\n    { position: [0, 8.6, 70], target: [0, 8.6, 116] },\n    { thing: \u0027Scoreboard\u0027, controls: scoreboardControls }\n);\n\n// #lib/engine/voxels/town\nexport const WORLD_FRAME: Frame = { at: (p) => p, x: [1, 0, 0], z: [0, 0, 1] };',
                transform: keep
            }
        }
    }}
/>
