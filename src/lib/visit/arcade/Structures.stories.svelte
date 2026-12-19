<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { controlsOf, showing } from '#lib/_storybook/stage/plinth';
    import StageView from '#lib/_storybook/stage/StageView.svelte';
    import { arcadeStructures } from './Structures.exhibits';

    /** Show the code as written: Storybook's Svelte source step would otherwise blank it. */
    const keep = (code: string) => code;

    const { Story } = defineMeta({
        title: 'structures/Arcade',
        component: StageView,
        tags: ['autodocs'],
        parameters: {
            docs: {
                description: {
                    component:
                        'The arcade\u0027s room, one structure at a time.\n\n19 stories, each one thing alone. Open a story\u0027s Docs for where its code is and how the game uses it; the Source tab shows the code that builds it.\n\nIn `src/lib/visit/arcade`: `Arcade: a cabinet`, `Arcade: a dead cabinet`, `Arcade: a tower cabinet`, `Arcade: a racer cabinet`, `Arcade: a stack cabinet`, `Arcade: a gunner cabinet`, `Arcade: a pad cabinet`, `Arcade: pinball table 1`, `Arcade: pinball table 2`, `Arcade: pinball table 3`, `Arcade: vault, columns, bays, halo, gallery and spiral stair`, `Arcade: claw machine`, `Arcade: booth`, `Arcade: change machine`, `Arcade: counter`, `Arcade: score board`, `Arcade: back wall`, `Arcade: the shell of the room`, `Arcade: the whole room`.'
                }
            }
        },
        args: { gameRig: false, whole: true }
    });
</script>

<Story
    name="Arcade: a cabinet"
    args={showing(arcadeStructures, 'arcade-cabinet')}
    argTypes={controlsOf(arcadeStructures, 'arcade-cabinet')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/arcade/Structures.exhibits.ts` (id `arcade-cabinet`).\n\n**`cabinet`**: A cabinet: a tall dark box, art down its sides, a screen, a marquee, controls and a crown, each style its own.\n\n- Where: `src/lib/visit/arcade/room/interior.ts:511`\n- Used by: only this story'
            },
            source: {
                type: 'code',
                code: 'import { cabinet } from \u0027#lib/visit/arcade/room/interior\u0027;\n\npiece(\u0027cabinet\u0027, \u0027a cabinet\u0027, (blocks) => cabinet(blocks, [0, 40], \u0027front\u0027, 0.4)),\n\n// #lib/visit/arcade/room/interior\nexport const cabinet = (\n\tblocks: Blocks,\n\tat: [number, number],\n\tfacing: \u0027front\u0027 | \u0027left\u0027 | \u0027right\u0027,\n\thue: number,\n\tdead = false,\n\tstyle: Style = STYLES[0]\n) => {\n\tconst put = putter(blocks, hue, 10);\n\tconst [cx, cz] = at;\n\t// in its own terms: `a` across its face, `d` back from it\n\tconst place = (a: number, y: number, d: number, m: MaterialId, size = FINE) => {\n\t\tif (facing === \u0027front\u0027) put(cx + a, y, cz + d, m, size);\n\t\telse if (facing === \u0027left\u0027) put(cx + d, y, cz - a, m, size);\n\t\telse put(cx - d, y, cz + a, m, size);\n\t};\n\tconst { half } = style;\n\tfor (let a = -half + FINE / 2; a \u003c half; a += FINE)\n\t\tfor (let y = FINE / 2; y \u003c 8; y += FINE)\n\t\t\tfor (let d = FINE / 2; d \u003c 3; d += FINE) {\n\t\t\t\tconst side = Math.abs(a) > 1.1;\n\t\t\t\tconst face = d \u003c FINE;\n\t\t\t\tconst screen = face && y > 3.8 && y \u003c 6.2 && Math.abs(a) \u003c 1.1;\n\t\t\t\tconst lit = marqueeLit(style, a, y);\n\t\t\t\tconst panel = y > 3 && y \u003c 3.8 && d \u003c 2;\n\t\t\t\tconst art =\n\t\t\t\t\tstyle.art === \u0027stripes\u0027\n\t\t\t\t\t\t? Math.round(y / FINE) % 6 === 0\n\t\t\t\t\t\t\t? Material.Neon\n\t\t\t\t\t\t\t: Material.Awning\n\t\t\t\t\t\t: style.art === \u0027checks\u0027\n\t\t\t\t\t\t\t? (Math.round(y / FINE) + Math.round(d / FINE)) % 4\n\t\t\t\t\t\t\t\t? Material.Awning\n\t\t\t\t\t\t\t\t: Material.Neon\n\t\t\t\t\t\t\t: Material.Trim;\n\t\t\t\tif (screen) place(a, y, d + FINE, dead ? Material.Glass : Material.Screen);\n\t\t\t\telse if (face && y > 6.8 && lit)\n\t\t\t\t\tplace(a, y, d, dead ? Material.Trim : Material.Neon);\n\t\t\t\telse if (panel && face) place(a, y, d - FINE, Material.Stone);\n\t\t\t\telse if (side && y > 1 && y \u003c 7)\n\t\t\t\t\tplace(\n\t\t\t\t\t\ta,\n\t\t\t\t\t\ty,\n\t\t\t\t\t\td,\n\t\t\t\t\t\tstyle.art === \u0027glow\u0027 && d > 0.5 && d \u003c 2.2 ? Material.Trim : art\n\t\t\t\t\t);\n\t\t\t\telse if (face || side || y > 7.5)\n\t\t\t\t\tplace(a, y, d, y > 3.8 && y \u003c 6.2 && face ? style.bezel : Material.Trim);\n\t\t\t}\n\tif (dead) return;\n\textras(place, style, half);\n\t// the marquee\u0027s extra: an arch rising in the middle, steps down each side\n\tif (style.marquee === \u0027arch\u0027)\n\t\tfor (let a = -0.6; a \u003c= 0.6; a += FINE)\n\t\t\tfor (let y = 8; y \u003c 8.9 - Math.abs(a) * 0.9; y += FINE) place(a, y, 0.3, Material.Neon);\n\t// the controls on the panel\n\tconst buttons = [-0.6, 0, 0.6];\n\tif (style.controls === \u0027stick\u0027) {\n\t\tfor (let y = 4; y \u003c 5; y += FINE / 2) place(-0.45, y, 0.9, Material.Metal, FINE / 2);\n\t\tplace(-0.45, 5.15, 0.9, Material.Neon, FINE);\n\t\tfor (const a of [0.2, 0.7]) place(a, 3.95, 0.1, Material.Neon, FINE / 2);\n\t} else if (style.controls === \u0027wheel\u0027) {\n\t\tfor (let t = 0; t \u003c Math.PI * 2; t += Math.PI / 4)\n\t\t\tplace(Math.cos(t) * 0.75, 4.7 + Math.sin(t) * 0.75, -0.55, Material.Neon, FINE / 2);\n\t\tplace(0, 4.7, -0.55, Material.Metal, FINE / 2);\n\t} else if (style.controls === \u0027ball\u0027) {\n\t\tplace(0, 4.1, 0.6, Material.Neon, FINE * 1.2);\n\t\tfor (const a of [-0.9, 0.9]) place(a, 3.95, 0.1, Material.Neon, FINE / 2);\n\t} else {\n\t\t// a gun to each hand, on its cord\n// ...',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Arcade: a dead cabinet"
    args={showing(arcadeStructures, 'arcade-cabinet-dead')}
    argTypes={controlsOf(arcadeStructures, 'arcade-cabinet-dead')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/arcade/Structures.exhibits.ts` (id `arcade-cabinet-dead`).\n\n**`cabinet`**: A cabinet: a tall dark box, art down its sides, a screen, a marquee, controls and a crown, each style its own.\n\n- Where: `src/lib/visit/arcade/room/interior.ts:511`\n- Used by: only this story'
            },
            source: {
                type: 'code',
                code: 'import { cabinet } from \u0027#lib/visit/arcade/room/interior\u0027;\n\npiece(\u0027cabinet-dead\u0027, \u0027a dead cabinet\u0027, (blocks) =>\n\tcabinet(blocks, [0, 40], \u0027front\u0027, 0.9, true)\n),\n\n// #lib/visit/arcade/room/interior\nexport const cabinet = (\n\tblocks: Blocks,\n\tat: [number, number],\n\tfacing: \u0027front\u0027 | \u0027left\u0027 | \u0027right\u0027,\n\thue: number,\n\tdead = false,\n\tstyle: Style = STYLES[0]\n) => {\n\tconst put = putter(blocks, hue, 10);\n\tconst [cx, cz] = at;\n\t// in its own terms: `a` across its face, `d` back from it\n\tconst place = (a: number, y: number, d: number, m: MaterialId, size = FINE) => {\n\t\tif (facing === \u0027front\u0027) put(cx + a, y, cz + d, m, size);\n\t\telse if (facing === \u0027left\u0027) put(cx + d, y, cz - a, m, size);\n\t\telse put(cx - d, y, cz + a, m, size);\n\t};\n\tconst { half } = style;\n\tfor (let a = -half + FINE / 2; a \u003c half; a += FINE)\n\t\tfor (let y = FINE / 2; y \u003c 8; y += FINE)\n\t\t\tfor (let d = FINE / 2; d \u003c 3; d += FINE) {\n\t\t\t\tconst side = Math.abs(a) > 1.1;\n\t\t\t\tconst face = d \u003c FINE;\n\t\t\t\tconst screen = face && y > 3.8 && y \u003c 6.2 && Math.abs(a) \u003c 1.1;\n\t\t\t\tconst lit = marqueeLit(style, a, y);\n\t\t\t\tconst panel = y > 3 && y \u003c 3.8 && d \u003c 2;\n\t\t\t\tconst art =\n\t\t\t\t\tstyle.art === \u0027stripes\u0027\n\t\t\t\t\t\t? Math.round(y / FINE) % 6 === 0\n\t\t\t\t\t\t\t? Material.Neon\n\t\t\t\t\t\t\t: Material.Awning\n\t\t\t\t\t\t: style.art === \u0027checks\u0027\n\t\t\t\t\t\t\t? (Math.round(y / FINE) + Math.round(d / FINE)) % 4\n\t\t\t\t\t\t\t\t? Material.Awning\n\t\t\t\t\t\t\t\t: Material.Neon\n\t\t\t\t\t\t\t: Material.Trim;\n\t\t\t\tif (screen) place(a, y, d + FINE, dead ? Material.Glass : Material.Screen);\n\t\t\t\telse if (face && y > 6.8 && lit)\n\t\t\t\t\tplace(a, y, d, dead ? Material.Trim : Material.Neon);\n\t\t\t\telse if (panel && face) place(a, y, d - FINE, Material.Stone);\n\t\t\t\telse if (side && y > 1 && y \u003c 7)\n\t\t\t\t\tplace(\n\t\t\t\t\t\ta,\n\t\t\t\t\t\ty,\n\t\t\t\t\t\td,\n\t\t\t\t\t\tstyle.art === \u0027glow\u0027 && d > 0.5 && d \u003c 2.2 ? Material.Trim : art\n\t\t\t\t\t);\n\t\t\t\telse if (face || side || y > 7.5)\n\t\t\t\t\tplace(a, y, d, y > 3.8 && y \u003c 6.2 && face ? style.bezel : Material.Trim);\n\t\t\t}\n\tif (dead) return;\n\textras(place, style, half);\n\t// the marquee\u0027s extra: an arch rising in the middle, steps down each side\n\tif (style.marquee === \u0027arch\u0027)\n\t\tfor (let a = -0.6; a \u003c= 0.6; a += FINE)\n\t\t\tfor (let y = 8; y \u003c 8.9 - Math.abs(a) * 0.9; y += FINE) place(a, y, 0.3, Material.Neon);\n\t// the controls on the panel\n\tconst buttons = [-0.6, 0, 0.6];\n\tif (style.controls === \u0027stick\u0027) {\n\t\tfor (let y = 4; y \u003c 5; y += FINE / 2) place(-0.45, y, 0.9, Material.Metal, FINE / 2);\n\t\tplace(-0.45, 5.15, 0.9, Material.Neon, FINE);\n\t\tfor (const a of [0.2, 0.7]) place(a, 3.95, 0.1, Material.Neon, FINE / 2);\n\t} else if (style.controls === \u0027wheel\u0027) {\n\t\tfor (let t = 0; t \u003c Math.PI * 2; t += Math.PI / 4)\n\t\t\tplace(Math.cos(t) * 0.75, 4.7 + Math.sin(t) * 0.75, -0.55, Material.Neon, FINE / 2);\n\t\tplace(0, 4.7, -0.55, Material.Metal, FINE / 2);\n\t} else if (style.controls === \u0027ball\u0027) {\n\t\tplace(0, 4.1, 0.6, Material.Neon, FINE * 1.2);\n\t\tfor (const a of [-0.9, 0.9]) place(a, 3.95, 0.1, Material.Neon, FINE / 2);\n\t} else {\n\t\t// a gun to each hand, on its cord\n// ...',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Arcade: a tower cabinet"
    args={showing(arcadeStructures, 'arcade-cabinet-tower')}
    argTypes={controlsOf(arcadeStructures, 'arcade-cabinet-tower')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/arcade/Structures.exhibits.ts` (id `arcade-cabinet-tower`).'
            },
            source: {
                type: 'code',
                code: 'import { arcadeBlocks } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { back } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { booth } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { cabinet } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { change } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { claw } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { counter } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { pinball } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { scores } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { shell } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { STYLES } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { structure } from \u0027#lib/visit/arcade/room/structure\u0027;\n\n/** The arcade\u0027s room, one structure at a time. */\n\nconst piece = (id: string, title: string, lay: (blocks: Blocks) => void) =>\n\tblocksExhibit(`arcade-${id}`, `Arcade: ${title}`, () => {\n\t\tconst blocks = new Blocks();\n\t\tlay(blocks);\n\t\treturn blocks.out;\n\t});\n\nexport const arcadeStructures: readonly Exhibit[] = [\n\tpiece(\u0027cabinet\u0027, \u0027a cabinet\u0027, (blocks) => cabinet(blocks, [0, 40], \u0027front\u0027, 0.4)),\n\tpiece(\u0027cabinet-dead\u0027, \u0027a dead cabinet\u0027, (blocks) =>\n\t\tcabinet(blocks, [0, 40], \u0027front\u0027, 0.9, true)\n\t),\n\t// each shape of cabinet on its own\n\t...STYLES.map((style, i) =>\n\t\tpiece(`cabinet-${style.shape}`, `a ${style.shape} cabinet`, (blocks) =>\n\t\t\tcabinet(blocks, [0, 40], \u0027front\u0027, 0.15 + i * 0.2, false, style)\n\t\t)\n\t),\n\t// each pinball table, and the architecture\n\t...[0, 1, 2].map((i) =>\n\t\tpiece(`pinball-${i}`, `pinball table ${i + 1}`, (blocks) =>\n\t\t\tpinball(blocks, [0, 40], \u0027left\u0027, 0.05 + i * 0.3, i)\n\t\t)\n\t),\n\tpiece(\u0027structure\u0027, \u0027vault, columns, bays, halo, gallery and spiral stair\u0027, structure),\n\tpiece(\u0027claw\u0027, \u0027claw machine\u0027, claw),\n\tpiece(\u0027booth\u0027, \u0027booth\u0027, booth),\n\tpiece(\u0027change\u0027, \u0027change machine\u0027, change),\n\tpiece(\u0027counter\u0027, \u0027counter\u0027, counter),\n\tpiece(\u0027scores\u0027, \u0027score board\u0027, scores),\n\tpiece(\u0027back\u0027, \u0027back wall\u0027, back),\n\tpiece(\u0027shell\u0027, \u0027the shell of the room\u0027, shell),\n\tblocksExhibit(\u0027arcade-room\u0027, \u0027Arcade: the whole room\u0027, arcadeBlocks)\n];\n\n// #lib/visit/arcade/room/interior\nexport const arcadeBlocks = (): Block[] => {\n\tconst blocks = new Blocks();\n\t// the row: four cabinets toward the door\n\tCABINETS.forEach((c, i) =>\n\t\tcabinet(\n\t\t\tblocks,\n\t\t\t[c.x, ROW_Z],\n\t\t\t\u0027front\u0027,\n\t\t\tc.hue,\n\t\t\t\u0027dead\u0027 in c,\n\t\t\tSTYLES[(i * 2 + 1) % STYLES.length]\n\t\t)\n\t);\n\tPINBALLS.forEach((p, i) => pinball(blocks, p.at, \u0027left\u0027, p.hue, i));\n\t// more along the right wall and the back, for the look of a busy room\n\tfor (let z = 36; z \u003c 50; z += 4)\n\t\tcabinet(\n\t\t\tblocks,\n\t\t\t[ROOM.right - 3, z],\n\t\t\t\u0027left\u0027,\n\t\t\t0.15 + z / 97,\n\t\t\tfalse,\n\t\t\tSTYLES[(z / 4) % STYLES.length]\n\t\t);\n\tfor (let z = 36; z \u003c 44; z += 4)\n\t\tcabinet(\n\t\t\tblocks,\n\t\t\t[ROOM.left + 3, z],\n\t\t\t\u0027right\u0027,\n\t\t\t0.7 + z / 101,\n\t\t\tfalse,\n\t\t\tSTYLES[(z / 4 + 2) % STYLES.length]\n\t\t);\n\tclaw(blocks);\n\tbooth(blocks);\n\tchange(blocks);\n\tcounter(blocks);\n\tscores(blocks);\n\tback(blocks);\n\thall(blocks);\n\twalls(blocks);\n\trigs(blocks);\n\tstructure(blocks);\n\tshell(blocks);\n\treturn blocks.out;\n};\n\n// #lib/visit/arcade/room/interior\nexport const back = (blocks: Blocks) => {\n\tconst put = putter(blocks, 0.66, 13);\n\tbox(put, [-18, -14], [0, 8], [55.25, 56], Material.Metal);\n\tbox(put, [-18.75, -13.25], [8, 8.75], [55.25, 56], Material.Trim);\n\tbox(put, [-12, -6], [3, 9], [55.25, 56], Material.Awning);\n\tfor (const [x, y] of [\n\t\t[-11, 7.5],\n\t\t[-9, 6],\n\t\t[-8, 8],\n\t\t[-10.5, 4.5],\n\t\t[-7.5, 4.8]\n\t])\n\t\tbox(put, [x, x + 1.5], [y, y + 1.5], [54.75, 55.25], Material.Stone);\n};',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Arcade: a racer cabinet"
    args={showing(arcadeStructures, 'arcade-cabinet-racer')}
    argTypes={controlsOf(arcadeStructures, 'arcade-cabinet-racer')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/arcade/Structures.exhibits.ts` (id `arcade-cabinet-racer`).'
            },
            source: {
                type: 'code',
                code: 'import { arcadeBlocks } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { back } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { booth } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { cabinet } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { change } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { claw } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { counter } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { pinball } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { scores } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { shell } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { STYLES } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { structure } from \u0027#lib/visit/arcade/room/structure\u0027;\n\n/** The arcade\u0027s room, one structure at a time. */\n\nconst piece = (id: string, title: string, lay: (blocks: Blocks) => void) =>\n\tblocksExhibit(`arcade-${id}`, `Arcade: ${title}`, () => {\n\t\tconst blocks = new Blocks();\n\t\tlay(blocks);\n\t\treturn blocks.out;\n\t});\n\nexport const arcadeStructures: readonly Exhibit[] = [\n\tpiece(\u0027cabinet\u0027, \u0027a cabinet\u0027, (blocks) => cabinet(blocks, [0, 40], \u0027front\u0027, 0.4)),\n\tpiece(\u0027cabinet-dead\u0027, \u0027a dead cabinet\u0027, (blocks) =>\n\t\tcabinet(blocks, [0, 40], \u0027front\u0027, 0.9, true)\n\t),\n\t// each shape of cabinet on its own\n\t...STYLES.map((style, i) =>\n\t\tpiece(`cabinet-${style.shape}`, `a ${style.shape} cabinet`, (blocks) =>\n\t\t\tcabinet(blocks, [0, 40], \u0027front\u0027, 0.15 + i * 0.2, false, style)\n\t\t)\n\t),\n\t// each pinball table, and the architecture\n\t...[0, 1, 2].map((i) =>\n\t\tpiece(`pinball-${i}`, `pinball table ${i + 1}`, (blocks) =>\n\t\t\tpinball(blocks, [0, 40], \u0027left\u0027, 0.05 + i * 0.3, i)\n\t\t)\n\t),\n\tpiece(\u0027structure\u0027, \u0027vault, columns, bays, halo, gallery and spiral stair\u0027, structure),\n\tpiece(\u0027claw\u0027, \u0027claw machine\u0027, claw),\n\tpiece(\u0027booth\u0027, \u0027booth\u0027, booth),\n\tpiece(\u0027change\u0027, \u0027change machine\u0027, change),\n\tpiece(\u0027counter\u0027, \u0027counter\u0027, counter),\n\tpiece(\u0027scores\u0027, \u0027score board\u0027, scores),\n\tpiece(\u0027back\u0027, \u0027back wall\u0027, back),\n\tpiece(\u0027shell\u0027, \u0027the shell of the room\u0027, shell),\n\tblocksExhibit(\u0027arcade-room\u0027, \u0027Arcade: the whole room\u0027, arcadeBlocks)\n];\n\n// #lib/visit/arcade/room/interior\nexport const arcadeBlocks = (): Block[] => {\n\tconst blocks = new Blocks();\n\t// the row: four cabinets toward the door\n\tCABINETS.forEach((c, i) =>\n\t\tcabinet(\n\t\t\tblocks,\n\t\t\t[c.x, ROW_Z],\n\t\t\t\u0027front\u0027,\n\t\t\tc.hue,\n\t\t\t\u0027dead\u0027 in c,\n\t\t\tSTYLES[(i * 2 + 1) % STYLES.length]\n\t\t)\n\t);\n\tPINBALLS.forEach((p, i) => pinball(blocks, p.at, \u0027left\u0027, p.hue, i));\n\t// more along the right wall and the back, for the look of a busy room\n\tfor (let z = 36; z \u003c 50; z += 4)\n\t\tcabinet(\n\t\t\tblocks,\n\t\t\t[ROOM.right - 3, z],\n\t\t\t\u0027left\u0027,\n\t\t\t0.15 + z / 97,\n\t\t\tfalse,\n\t\t\tSTYLES[(z / 4) % STYLES.length]\n\t\t);\n\tfor (let z = 36; z \u003c 44; z += 4)\n\t\tcabinet(\n\t\t\tblocks,\n\t\t\t[ROOM.left + 3, z],\n\t\t\t\u0027right\u0027,\n\t\t\t0.7 + z / 101,\n\t\t\tfalse,\n\t\t\tSTYLES[(z / 4 + 2) % STYLES.length]\n\t\t);\n\tclaw(blocks);\n\tbooth(blocks);\n\tchange(blocks);\n\tcounter(blocks);\n\tscores(blocks);\n\tback(blocks);\n\thall(blocks);\n\twalls(blocks);\n\trigs(blocks);\n\tstructure(blocks);\n\tshell(blocks);\n\treturn blocks.out;\n};\n\n// #lib/visit/arcade/room/interior\nexport const back = (blocks: Blocks) => {\n\tconst put = putter(blocks, 0.66, 13);\n\tbox(put, [-18, -14], [0, 8], [55.25, 56], Material.Metal);\n\tbox(put, [-18.75, -13.25], [8, 8.75], [55.25, 56], Material.Trim);\n\tbox(put, [-12, -6], [3, 9], [55.25, 56], Material.Awning);\n\tfor (const [x, y] of [\n\t\t[-11, 7.5],\n\t\t[-9, 6],\n\t\t[-8, 8],\n\t\t[-10.5, 4.5],\n\t\t[-7.5, 4.8]\n\t])\n\t\tbox(put, [x, x + 1.5], [y, y + 1.5], [54.75, 55.25], Material.Stone);\n};',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Arcade: a stack cabinet"
    args={showing(arcadeStructures, 'arcade-cabinet-stack')}
    argTypes={controlsOf(arcadeStructures, 'arcade-cabinet-stack')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/arcade/Structures.exhibits.ts` (id `arcade-cabinet-stack`).'
            },
            source: {
                type: 'code',
                code: 'import { arcadeBlocks } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { back } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { booth } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { cabinet } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { change } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { claw } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { counter } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { pinball } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { scores } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { shell } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { STYLES } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { structure } from \u0027#lib/visit/arcade/room/structure\u0027;\n\n/** The arcade\u0027s room, one structure at a time. */\n\nconst piece = (id: string, title: string, lay: (blocks: Blocks) => void) =>\n\tblocksExhibit(`arcade-${id}`, `Arcade: ${title}`, () => {\n\t\tconst blocks = new Blocks();\n\t\tlay(blocks);\n\t\treturn blocks.out;\n\t});\n\nexport const arcadeStructures: readonly Exhibit[] = [\n\tpiece(\u0027cabinet\u0027, \u0027a cabinet\u0027, (blocks) => cabinet(blocks, [0, 40], \u0027front\u0027, 0.4)),\n\tpiece(\u0027cabinet-dead\u0027, \u0027a dead cabinet\u0027, (blocks) =>\n\t\tcabinet(blocks, [0, 40], \u0027front\u0027, 0.9, true)\n\t),\n\t// each shape of cabinet on its own\n\t...STYLES.map((style, i) =>\n\t\tpiece(`cabinet-${style.shape}`, `a ${style.shape} cabinet`, (blocks) =>\n\t\t\tcabinet(blocks, [0, 40], \u0027front\u0027, 0.15 + i * 0.2, false, style)\n\t\t)\n\t),\n\t// each pinball table, and the architecture\n\t...[0, 1, 2].map((i) =>\n\t\tpiece(`pinball-${i}`, `pinball table ${i + 1}`, (blocks) =>\n\t\t\tpinball(blocks, [0, 40], \u0027left\u0027, 0.05 + i * 0.3, i)\n\t\t)\n\t),\n\tpiece(\u0027structure\u0027, \u0027vault, columns, bays, halo, gallery and spiral stair\u0027, structure),\n\tpiece(\u0027claw\u0027, \u0027claw machine\u0027, claw),\n\tpiece(\u0027booth\u0027, \u0027booth\u0027, booth),\n\tpiece(\u0027change\u0027, \u0027change machine\u0027, change),\n\tpiece(\u0027counter\u0027, \u0027counter\u0027, counter),\n\tpiece(\u0027scores\u0027, \u0027score board\u0027, scores),\n\tpiece(\u0027back\u0027, \u0027back wall\u0027, back),\n\tpiece(\u0027shell\u0027, \u0027the shell of the room\u0027, shell),\n\tblocksExhibit(\u0027arcade-room\u0027, \u0027Arcade: the whole room\u0027, arcadeBlocks)\n];\n\n// #lib/visit/arcade/room/interior\nexport const arcadeBlocks = (): Block[] => {\n\tconst blocks = new Blocks();\n\t// the row: four cabinets toward the door\n\tCABINETS.forEach((c, i) =>\n\t\tcabinet(\n\t\t\tblocks,\n\t\t\t[c.x, ROW_Z],\n\t\t\t\u0027front\u0027,\n\t\t\tc.hue,\n\t\t\t\u0027dead\u0027 in c,\n\t\t\tSTYLES[(i * 2 + 1) % STYLES.length]\n\t\t)\n\t);\n\tPINBALLS.forEach((p, i) => pinball(blocks, p.at, \u0027left\u0027, p.hue, i));\n\t// more along the right wall and the back, for the look of a busy room\n\tfor (let z = 36; z \u003c 50; z += 4)\n\t\tcabinet(\n\t\t\tblocks,\n\t\t\t[ROOM.right - 3, z],\n\t\t\t\u0027left\u0027,\n\t\t\t0.15 + z / 97,\n\t\t\tfalse,\n\t\t\tSTYLES[(z / 4) % STYLES.length]\n\t\t);\n\tfor (let z = 36; z \u003c 44; z += 4)\n\t\tcabinet(\n\t\t\tblocks,\n\t\t\t[ROOM.left + 3, z],\n\t\t\t\u0027right\u0027,\n\t\t\t0.7 + z / 101,\n\t\t\tfalse,\n\t\t\tSTYLES[(z / 4 + 2) % STYLES.length]\n\t\t);\n\tclaw(blocks);\n\tbooth(blocks);\n\tchange(blocks);\n\tcounter(blocks);\n\tscores(blocks);\n\tback(blocks);\n\thall(blocks);\n\twalls(blocks);\n\trigs(blocks);\n\tstructure(blocks);\n\tshell(blocks);\n\treturn blocks.out;\n};\n\n// #lib/visit/arcade/room/interior\nexport const back = (blocks: Blocks) => {\n\tconst put = putter(blocks, 0.66, 13);\n\tbox(put, [-18, -14], [0, 8], [55.25, 56], Material.Metal);\n\tbox(put, [-18.75, -13.25], [8, 8.75], [55.25, 56], Material.Trim);\n\tbox(put, [-12, -6], [3, 9], [55.25, 56], Material.Awning);\n\tfor (const [x, y] of [\n\t\t[-11, 7.5],\n\t\t[-9, 6],\n\t\t[-8, 8],\n\t\t[-10.5, 4.5],\n\t\t[-7.5, 4.8]\n\t])\n\t\tbox(put, [x, x + 1.5], [y, y + 1.5], [54.75, 55.25], Material.Stone);\n};',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Arcade: a gunner cabinet"
    args={showing(arcadeStructures, 'arcade-cabinet-gunner')}
    argTypes={controlsOf(arcadeStructures, 'arcade-cabinet-gunner')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/arcade/Structures.exhibits.ts` (id `arcade-cabinet-gunner`).'
            },
            source: {
                type: 'code',
                code: 'import { arcadeBlocks } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { back } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { booth } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { cabinet } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { change } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { claw } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { counter } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { pinball } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { scores } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { shell } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { STYLES } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { structure } from \u0027#lib/visit/arcade/room/structure\u0027;\n\n/** The arcade\u0027s room, one structure at a time. */\n\nconst piece = (id: string, title: string, lay: (blocks: Blocks) => void) =>\n\tblocksExhibit(`arcade-${id}`, `Arcade: ${title}`, () => {\n\t\tconst blocks = new Blocks();\n\t\tlay(blocks);\n\t\treturn blocks.out;\n\t});\n\nexport const arcadeStructures: readonly Exhibit[] = [\n\tpiece(\u0027cabinet\u0027, \u0027a cabinet\u0027, (blocks) => cabinet(blocks, [0, 40], \u0027front\u0027, 0.4)),\n\tpiece(\u0027cabinet-dead\u0027, \u0027a dead cabinet\u0027, (blocks) =>\n\t\tcabinet(blocks, [0, 40], \u0027front\u0027, 0.9, true)\n\t),\n\t// each shape of cabinet on its own\n\t...STYLES.map((style, i) =>\n\t\tpiece(`cabinet-${style.shape}`, `a ${style.shape} cabinet`, (blocks) =>\n\t\t\tcabinet(blocks, [0, 40], \u0027front\u0027, 0.15 + i * 0.2, false, style)\n\t\t)\n\t),\n\t// each pinball table, and the architecture\n\t...[0, 1, 2].map((i) =>\n\t\tpiece(`pinball-${i}`, `pinball table ${i + 1}`, (blocks) =>\n\t\t\tpinball(blocks, [0, 40], \u0027left\u0027, 0.05 + i * 0.3, i)\n\t\t)\n\t),\n\tpiece(\u0027structure\u0027, \u0027vault, columns, bays, halo, gallery and spiral stair\u0027, structure),\n\tpiece(\u0027claw\u0027, \u0027claw machine\u0027, claw),\n\tpiece(\u0027booth\u0027, \u0027booth\u0027, booth),\n\tpiece(\u0027change\u0027, \u0027change machine\u0027, change),\n\tpiece(\u0027counter\u0027, \u0027counter\u0027, counter),\n\tpiece(\u0027scores\u0027, \u0027score board\u0027, scores),\n\tpiece(\u0027back\u0027, \u0027back wall\u0027, back),\n\tpiece(\u0027shell\u0027, \u0027the shell of the room\u0027, shell),\n\tblocksExhibit(\u0027arcade-room\u0027, \u0027Arcade: the whole room\u0027, arcadeBlocks)\n];\n\n// #lib/visit/arcade/room/interior\nexport const arcadeBlocks = (): Block[] => {\n\tconst blocks = new Blocks();\n\t// the row: four cabinets toward the door\n\tCABINETS.forEach((c, i) =>\n\t\tcabinet(\n\t\t\tblocks,\n\t\t\t[c.x, ROW_Z],\n\t\t\t\u0027front\u0027,\n\t\t\tc.hue,\n\t\t\t\u0027dead\u0027 in c,\n\t\t\tSTYLES[(i * 2 + 1) % STYLES.length]\n\t\t)\n\t);\n\tPINBALLS.forEach((p, i) => pinball(blocks, p.at, \u0027left\u0027, p.hue, i));\n\t// more along the right wall and the back, for the look of a busy room\n\tfor (let z = 36; z \u003c 50; z += 4)\n\t\tcabinet(\n\t\t\tblocks,\n\t\t\t[ROOM.right - 3, z],\n\t\t\t\u0027left\u0027,\n\t\t\t0.15 + z / 97,\n\t\t\tfalse,\n\t\t\tSTYLES[(z / 4) % STYLES.length]\n\t\t);\n\tfor (let z = 36; z \u003c 44; z += 4)\n\t\tcabinet(\n\t\t\tblocks,\n\t\t\t[ROOM.left + 3, z],\n\t\t\t\u0027right\u0027,\n\t\t\t0.7 + z / 101,\n\t\t\tfalse,\n\t\t\tSTYLES[(z / 4 + 2) % STYLES.length]\n\t\t);\n\tclaw(blocks);\n\tbooth(blocks);\n\tchange(blocks);\n\tcounter(blocks);\n\tscores(blocks);\n\tback(blocks);\n\thall(blocks);\n\twalls(blocks);\n\trigs(blocks);\n\tstructure(blocks);\n\tshell(blocks);\n\treturn blocks.out;\n};\n\n// #lib/visit/arcade/room/interior\nexport const back = (blocks: Blocks) => {\n\tconst put = putter(blocks, 0.66, 13);\n\tbox(put, [-18, -14], [0, 8], [55.25, 56], Material.Metal);\n\tbox(put, [-18.75, -13.25], [8, 8.75], [55.25, 56], Material.Trim);\n\tbox(put, [-12, -6], [3, 9], [55.25, 56], Material.Awning);\n\tfor (const [x, y] of [\n\t\t[-11, 7.5],\n\t\t[-9, 6],\n\t\t[-8, 8],\n\t\t[-10.5, 4.5],\n\t\t[-7.5, 4.8]\n\t])\n\t\tbox(put, [x, x + 1.5], [y, y + 1.5], [54.75, 55.25], Material.Stone);\n};',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Arcade: a pad cabinet"
    args={showing(arcadeStructures, 'arcade-cabinet-pad')}
    argTypes={controlsOf(arcadeStructures, 'arcade-cabinet-pad')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/arcade/Structures.exhibits.ts` (id `arcade-cabinet-pad`).'
            },
            source: {
                type: 'code',
                code: 'import { arcadeBlocks } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { back } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { booth } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { cabinet } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { change } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { claw } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { counter } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { pinball } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { scores } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { shell } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { STYLES } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { structure } from \u0027#lib/visit/arcade/room/structure\u0027;\n\n/** The arcade\u0027s room, one structure at a time. */\n\nconst piece = (id: string, title: string, lay: (blocks: Blocks) => void) =>\n\tblocksExhibit(`arcade-${id}`, `Arcade: ${title}`, () => {\n\t\tconst blocks = new Blocks();\n\t\tlay(blocks);\n\t\treturn blocks.out;\n\t});\n\nexport const arcadeStructures: readonly Exhibit[] = [\n\tpiece(\u0027cabinet\u0027, \u0027a cabinet\u0027, (blocks) => cabinet(blocks, [0, 40], \u0027front\u0027, 0.4)),\n\tpiece(\u0027cabinet-dead\u0027, \u0027a dead cabinet\u0027, (blocks) =>\n\t\tcabinet(blocks, [0, 40], \u0027front\u0027, 0.9, true)\n\t),\n\t// each shape of cabinet on its own\n\t...STYLES.map((style, i) =>\n\t\tpiece(`cabinet-${style.shape}`, `a ${style.shape} cabinet`, (blocks) =>\n\t\t\tcabinet(blocks, [0, 40], \u0027front\u0027, 0.15 + i * 0.2, false, style)\n\t\t)\n\t),\n\t// each pinball table, and the architecture\n\t...[0, 1, 2].map((i) =>\n\t\tpiece(`pinball-${i}`, `pinball table ${i + 1}`, (blocks) =>\n\t\t\tpinball(blocks, [0, 40], \u0027left\u0027, 0.05 + i * 0.3, i)\n\t\t)\n\t),\n\tpiece(\u0027structure\u0027, \u0027vault, columns, bays, halo, gallery and spiral stair\u0027, structure),\n\tpiece(\u0027claw\u0027, \u0027claw machine\u0027, claw),\n\tpiece(\u0027booth\u0027, \u0027booth\u0027, booth),\n\tpiece(\u0027change\u0027, \u0027change machine\u0027, change),\n\tpiece(\u0027counter\u0027, \u0027counter\u0027, counter),\n\tpiece(\u0027scores\u0027, \u0027score board\u0027, scores),\n\tpiece(\u0027back\u0027, \u0027back wall\u0027, back),\n\tpiece(\u0027shell\u0027, \u0027the shell of the room\u0027, shell),\n\tblocksExhibit(\u0027arcade-room\u0027, \u0027Arcade: the whole room\u0027, arcadeBlocks)\n];\n\n// #lib/visit/arcade/room/interior\nexport const arcadeBlocks = (): Block[] => {\n\tconst blocks = new Blocks();\n\t// the row: four cabinets toward the door\n\tCABINETS.forEach((c, i) =>\n\t\tcabinet(\n\t\t\tblocks,\n\t\t\t[c.x, ROW_Z],\n\t\t\t\u0027front\u0027,\n\t\t\tc.hue,\n\t\t\t\u0027dead\u0027 in c,\n\t\t\tSTYLES[(i * 2 + 1) % STYLES.length]\n\t\t)\n\t);\n\tPINBALLS.forEach((p, i) => pinball(blocks, p.at, \u0027left\u0027, p.hue, i));\n\t// more along the right wall and the back, for the look of a busy room\n\tfor (let z = 36; z \u003c 50; z += 4)\n\t\tcabinet(\n\t\t\tblocks,\n\t\t\t[ROOM.right - 3, z],\n\t\t\t\u0027left\u0027,\n\t\t\t0.15 + z / 97,\n\t\t\tfalse,\n\t\t\tSTYLES[(z / 4) % STYLES.length]\n\t\t);\n\tfor (let z = 36; z \u003c 44; z += 4)\n\t\tcabinet(\n\t\t\tblocks,\n\t\t\t[ROOM.left + 3, z],\n\t\t\t\u0027right\u0027,\n\t\t\t0.7 + z / 101,\n\t\t\tfalse,\n\t\t\tSTYLES[(z / 4 + 2) % STYLES.length]\n\t\t);\n\tclaw(blocks);\n\tbooth(blocks);\n\tchange(blocks);\n\tcounter(blocks);\n\tscores(blocks);\n\tback(blocks);\n\thall(blocks);\n\twalls(blocks);\n\trigs(blocks);\n\tstructure(blocks);\n\tshell(blocks);\n\treturn blocks.out;\n};\n\n// #lib/visit/arcade/room/interior\nexport const back = (blocks: Blocks) => {\n\tconst put = putter(blocks, 0.66, 13);\n\tbox(put, [-18, -14], [0, 8], [55.25, 56], Material.Metal);\n\tbox(put, [-18.75, -13.25], [8, 8.75], [55.25, 56], Material.Trim);\n\tbox(put, [-12, -6], [3, 9], [55.25, 56], Material.Awning);\n\tfor (const [x, y] of [\n\t\t[-11, 7.5],\n\t\t[-9, 6],\n\t\t[-8, 8],\n\t\t[-10.5, 4.5],\n\t\t[-7.5, 4.8]\n\t])\n\t\tbox(put, [x, x + 1.5], [y, y + 1.5], [54.75, 55.25], Material.Stone);\n};',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Arcade: pinball table 1"
    args={showing(arcadeStructures, 'arcade-pinball-0')}
    argTypes={controlsOf(arcadeStructures, 'arcade-pinball-0')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/arcade/Structures.exhibits.ts` (id `arcade-pinball-0`).'
            },
            source: {
                type: 'code',
                code: 'import { arcadeBlocks } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { back } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { booth } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { cabinet } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { change } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { claw } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { counter } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { pinball } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { scores } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { shell } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { STYLES } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { structure } from \u0027#lib/visit/arcade/room/structure\u0027;\n\n/** The arcade\u0027s room, one structure at a time. */\n\nconst piece = (id: string, title: string, lay: (blocks: Blocks) => void) =>\n\tblocksExhibit(`arcade-${id}`, `Arcade: ${title}`, () => {\n\t\tconst blocks = new Blocks();\n\t\tlay(blocks);\n\t\treturn blocks.out;\n\t});\n\nexport const arcadeStructures: readonly Exhibit[] = [\n\tpiece(\u0027cabinet\u0027, \u0027a cabinet\u0027, (blocks) => cabinet(blocks, [0, 40], \u0027front\u0027, 0.4)),\n\tpiece(\u0027cabinet-dead\u0027, \u0027a dead cabinet\u0027, (blocks) =>\n\t\tcabinet(blocks, [0, 40], \u0027front\u0027, 0.9, true)\n\t),\n\t// each shape of cabinet on its own\n\t...STYLES.map((style, i) =>\n\t\tpiece(`cabinet-${style.shape}`, `a ${style.shape} cabinet`, (blocks) =>\n\t\t\tcabinet(blocks, [0, 40], \u0027front\u0027, 0.15 + i * 0.2, false, style)\n\t\t)\n\t),\n\t// each pinball table, and the architecture\n\t...[0, 1, 2].map((i) =>\n\t\tpiece(`pinball-${i}`, `pinball table ${i + 1}`, (blocks) =>\n\t\t\tpinball(blocks, [0, 40], \u0027left\u0027, 0.05 + i * 0.3, i)\n\t\t)\n\t),\n\tpiece(\u0027structure\u0027, \u0027vault, columns, bays, halo, gallery and spiral stair\u0027, structure),\n\tpiece(\u0027claw\u0027, \u0027claw machine\u0027, claw),\n\tpiece(\u0027booth\u0027, \u0027booth\u0027, booth),\n\tpiece(\u0027change\u0027, \u0027change machine\u0027, change),\n\tpiece(\u0027counter\u0027, \u0027counter\u0027, counter),\n\tpiece(\u0027scores\u0027, \u0027score board\u0027, scores),\n\tpiece(\u0027back\u0027, \u0027back wall\u0027, back),\n\tpiece(\u0027shell\u0027, \u0027the shell of the room\u0027, shell),\n\tblocksExhibit(\u0027arcade-room\u0027, \u0027Arcade: the whole room\u0027, arcadeBlocks)\n];\n\n// #lib/visit/arcade/room/interior\nexport const arcadeBlocks = (): Block[] => {\n\tconst blocks = new Blocks();\n\t// the row: four cabinets toward the door\n\tCABINETS.forEach((c, i) =>\n\t\tcabinet(\n\t\t\tblocks,\n\t\t\t[c.x, ROW_Z],\n\t\t\t\u0027front\u0027,\n\t\t\tc.hue,\n\t\t\t\u0027dead\u0027 in c,\n\t\t\tSTYLES[(i * 2 + 1) % STYLES.length]\n\t\t)\n\t);\n\tPINBALLS.forEach((p, i) => pinball(blocks, p.at, \u0027left\u0027, p.hue, i));\n\t// more along the right wall and the back, for the look of a busy room\n\tfor (let z = 36; z \u003c 50; z += 4)\n\t\tcabinet(\n\t\t\tblocks,\n\t\t\t[ROOM.right - 3, z],\n\t\t\t\u0027left\u0027,\n\t\t\t0.15 + z / 97,\n\t\t\tfalse,\n\t\t\tSTYLES[(z / 4) % STYLES.length]\n\t\t);\n\tfor (let z = 36; z \u003c 44; z += 4)\n\t\tcabinet(\n\t\t\tblocks,\n\t\t\t[ROOM.left + 3, z],\n\t\t\t\u0027right\u0027,\n\t\t\t0.7 + z / 101,\n\t\t\tfalse,\n\t\t\tSTYLES[(z / 4 + 2) % STYLES.length]\n\t\t);\n\tclaw(blocks);\n\tbooth(blocks);\n\tchange(blocks);\n\tcounter(blocks);\n\tscores(blocks);\n\tback(blocks);\n\thall(blocks);\n\twalls(blocks);\n\trigs(blocks);\n\tstructure(blocks);\n\tshell(blocks);\n\treturn blocks.out;\n};\n\n// #lib/visit/arcade/room/interior\nexport const back = (blocks: Blocks) => {\n\tconst put = putter(blocks, 0.66, 13);\n\tbox(put, [-18, -14], [0, 8], [55.25, 56], Material.Metal);\n\tbox(put, [-18.75, -13.25], [8, 8.75], [55.25, 56], Material.Trim);\n\tbox(put, [-12, -6], [3, 9], [55.25, 56], Material.Awning);\n\tfor (const [x, y] of [\n\t\t[-11, 7.5],\n\t\t[-9, 6],\n\t\t[-8, 8],\n\t\t[-10.5, 4.5],\n\t\t[-7.5, 4.8]\n\t])\n\t\tbox(put, [x, x + 1.5], [y, y + 1.5], [54.75, 55.25], Material.Stone);\n};',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Arcade: pinball table 2"
    args={showing(arcadeStructures, 'arcade-pinball-1')}
    argTypes={controlsOf(arcadeStructures, 'arcade-pinball-1')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/arcade/Structures.exhibits.ts` (id `arcade-pinball-1`).'
            },
            source: {
                type: 'code',
                code: 'import { arcadeBlocks } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { back } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { booth } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { cabinet } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { change } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { claw } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { counter } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { pinball } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { scores } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { shell } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { STYLES } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { structure } from \u0027#lib/visit/arcade/room/structure\u0027;\n\n/** The arcade\u0027s room, one structure at a time. */\n\nconst piece = (id: string, title: string, lay: (blocks: Blocks) => void) =>\n\tblocksExhibit(`arcade-${id}`, `Arcade: ${title}`, () => {\n\t\tconst blocks = new Blocks();\n\t\tlay(blocks);\n\t\treturn blocks.out;\n\t});\n\nexport const arcadeStructures: readonly Exhibit[] = [\n\tpiece(\u0027cabinet\u0027, \u0027a cabinet\u0027, (blocks) => cabinet(blocks, [0, 40], \u0027front\u0027, 0.4)),\n\tpiece(\u0027cabinet-dead\u0027, \u0027a dead cabinet\u0027, (blocks) =>\n\t\tcabinet(blocks, [0, 40], \u0027front\u0027, 0.9, true)\n\t),\n\t// each shape of cabinet on its own\n\t...STYLES.map((style, i) =>\n\t\tpiece(`cabinet-${style.shape}`, `a ${style.shape} cabinet`, (blocks) =>\n\t\t\tcabinet(blocks, [0, 40], \u0027front\u0027, 0.15 + i * 0.2, false, style)\n\t\t)\n\t),\n\t// each pinball table, and the architecture\n\t...[0, 1, 2].map((i) =>\n\t\tpiece(`pinball-${i}`, `pinball table ${i + 1}`, (blocks) =>\n\t\t\tpinball(blocks, [0, 40], \u0027left\u0027, 0.05 + i * 0.3, i)\n\t\t)\n\t),\n\tpiece(\u0027structure\u0027, \u0027vault, columns, bays, halo, gallery and spiral stair\u0027, structure),\n\tpiece(\u0027claw\u0027, \u0027claw machine\u0027, claw),\n\tpiece(\u0027booth\u0027, \u0027booth\u0027, booth),\n\tpiece(\u0027change\u0027, \u0027change machine\u0027, change),\n\tpiece(\u0027counter\u0027, \u0027counter\u0027, counter),\n\tpiece(\u0027scores\u0027, \u0027score board\u0027, scores),\n\tpiece(\u0027back\u0027, \u0027back wall\u0027, back),\n\tpiece(\u0027shell\u0027, \u0027the shell of the room\u0027, shell),\n\tblocksExhibit(\u0027arcade-room\u0027, \u0027Arcade: the whole room\u0027, arcadeBlocks)\n];\n\n// #lib/visit/arcade/room/interior\nexport const arcadeBlocks = (): Block[] => {\n\tconst blocks = new Blocks();\n\t// the row: four cabinets toward the door\n\tCABINETS.forEach((c, i) =>\n\t\tcabinet(\n\t\t\tblocks,\n\t\t\t[c.x, ROW_Z],\n\t\t\t\u0027front\u0027,\n\t\t\tc.hue,\n\t\t\t\u0027dead\u0027 in c,\n\t\t\tSTYLES[(i * 2 + 1) % STYLES.length]\n\t\t)\n\t);\n\tPINBALLS.forEach((p, i) => pinball(blocks, p.at, \u0027left\u0027, p.hue, i));\n\t// more along the right wall and the back, for the look of a busy room\n\tfor (let z = 36; z \u003c 50; z += 4)\n\t\tcabinet(\n\t\t\tblocks,\n\t\t\t[ROOM.right - 3, z],\n\t\t\t\u0027left\u0027,\n\t\t\t0.15 + z / 97,\n\t\t\tfalse,\n\t\t\tSTYLES[(z / 4) % STYLES.length]\n\t\t);\n\tfor (let z = 36; z \u003c 44; z += 4)\n\t\tcabinet(\n\t\t\tblocks,\n\t\t\t[ROOM.left + 3, z],\n\t\t\t\u0027right\u0027,\n\t\t\t0.7 + z / 101,\n\t\t\tfalse,\n\t\t\tSTYLES[(z / 4 + 2) % STYLES.length]\n\t\t);\n\tclaw(blocks);\n\tbooth(blocks);\n\tchange(blocks);\n\tcounter(blocks);\n\tscores(blocks);\n\tback(blocks);\n\thall(blocks);\n\twalls(blocks);\n\trigs(blocks);\n\tstructure(blocks);\n\tshell(blocks);\n\treturn blocks.out;\n};\n\n// #lib/visit/arcade/room/interior\nexport const back = (blocks: Blocks) => {\n\tconst put = putter(blocks, 0.66, 13);\n\tbox(put, [-18, -14], [0, 8], [55.25, 56], Material.Metal);\n\tbox(put, [-18.75, -13.25], [8, 8.75], [55.25, 56], Material.Trim);\n\tbox(put, [-12, -6], [3, 9], [55.25, 56], Material.Awning);\n\tfor (const [x, y] of [\n\t\t[-11, 7.5],\n\t\t[-9, 6],\n\t\t[-8, 8],\n\t\t[-10.5, 4.5],\n\t\t[-7.5, 4.8]\n\t])\n\t\tbox(put, [x, x + 1.5], [y, y + 1.5], [54.75, 55.25], Material.Stone);\n};',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Arcade: pinball table 3"
    args={showing(arcadeStructures, 'arcade-pinball-2')}
    argTypes={controlsOf(arcadeStructures, 'arcade-pinball-2')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/arcade/Structures.exhibits.ts` (id `arcade-pinball-2`).'
            },
            source: {
                type: 'code',
                code: 'import { arcadeBlocks } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { back } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { booth } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { cabinet } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { change } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { claw } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { counter } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { pinball } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { scores } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { shell } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { STYLES } from \u0027#lib/visit/arcade/room/interior\u0027;\nimport { structure } from \u0027#lib/visit/arcade/room/structure\u0027;\n\n/** The arcade\u0027s room, one structure at a time. */\n\nconst piece = (id: string, title: string, lay: (blocks: Blocks) => void) =>\n\tblocksExhibit(`arcade-${id}`, `Arcade: ${title}`, () => {\n\t\tconst blocks = new Blocks();\n\t\tlay(blocks);\n\t\treturn blocks.out;\n\t});\n\nexport const arcadeStructures: readonly Exhibit[] = [\n\tpiece(\u0027cabinet\u0027, \u0027a cabinet\u0027, (blocks) => cabinet(blocks, [0, 40], \u0027front\u0027, 0.4)),\n\tpiece(\u0027cabinet-dead\u0027, \u0027a dead cabinet\u0027, (blocks) =>\n\t\tcabinet(blocks, [0, 40], \u0027front\u0027, 0.9, true)\n\t),\n\t// each shape of cabinet on its own\n\t...STYLES.map((style, i) =>\n\t\tpiece(`cabinet-${style.shape}`, `a ${style.shape} cabinet`, (blocks) =>\n\t\t\tcabinet(blocks, [0, 40], \u0027front\u0027, 0.15 + i * 0.2, false, style)\n\t\t)\n\t),\n\t// each pinball table, and the architecture\n\t...[0, 1, 2].map((i) =>\n\t\tpiece(`pinball-${i}`, `pinball table ${i + 1}`, (blocks) =>\n\t\t\tpinball(blocks, [0, 40], \u0027left\u0027, 0.05 + i * 0.3, i)\n\t\t)\n\t),\n\tpiece(\u0027structure\u0027, \u0027vault, columns, bays, halo, gallery and spiral stair\u0027, structure),\n\tpiece(\u0027claw\u0027, \u0027claw machine\u0027, claw),\n\tpiece(\u0027booth\u0027, \u0027booth\u0027, booth),\n\tpiece(\u0027change\u0027, \u0027change machine\u0027, change),\n\tpiece(\u0027counter\u0027, \u0027counter\u0027, counter),\n\tpiece(\u0027scores\u0027, \u0027score board\u0027, scores),\n\tpiece(\u0027back\u0027, \u0027back wall\u0027, back),\n\tpiece(\u0027shell\u0027, \u0027the shell of the room\u0027, shell),\n\tblocksExhibit(\u0027arcade-room\u0027, \u0027Arcade: the whole room\u0027, arcadeBlocks)\n];\n\n// #lib/visit/arcade/room/interior\nexport const arcadeBlocks = (): Block[] => {\n\tconst blocks = new Blocks();\n\t// the row: four cabinets toward the door\n\tCABINETS.forEach((c, i) =>\n\t\tcabinet(\n\t\t\tblocks,\n\t\t\t[c.x, ROW_Z],\n\t\t\t\u0027front\u0027,\n\t\t\tc.hue,\n\t\t\t\u0027dead\u0027 in c,\n\t\t\tSTYLES[(i * 2 + 1) % STYLES.length]\n\t\t)\n\t);\n\tPINBALLS.forEach((p, i) => pinball(blocks, p.at, \u0027left\u0027, p.hue, i));\n\t// more along the right wall and the back, for the look of a busy room\n\tfor (let z = 36; z \u003c 50; z += 4)\n\t\tcabinet(\n\t\t\tblocks,\n\t\t\t[ROOM.right - 3, z],\n\t\t\t\u0027left\u0027,\n\t\t\t0.15 + z / 97,\n\t\t\tfalse,\n\t\t\tSTYLES[(z / 4) % STYLES.length]\n\t\t);\n\tfor (let z = 36; z \u003c 44; z += 4)\n\t\tcabinet(\n\t\t\tblocks,\n\t\t\t[ROOM.left + 3, z],\n\t\t\t\u0027right\u0027,\n\t\t\t0.7 + z / 101,\n\t\t\tfalse,\n\t\t\tSTYLES[(z / 4 + 2) % STYLES.length]\n\t\t);\n\tclaw(blocks);\n\tbooth(blocks);\n\tchange(blocks);\n\tcounter(blocks);\n\tscores(blocks);\n\tback(blocks);\n\thall(blocks);\n\twalls(blocks);\n\trigs(blocks);\n\tstructure(blocks);\n\tshell(blocks);\n\treturn blocks.out;\n};\n\n// #lib/visit/arcade/room/interior\nexport const back = (blocks: Blocks) => {\n\tconst put = putter(blocks, 0.66, 13);\n\tbox(put, [-18, -14], [0, 8], [55.25, 56], Material.Metal);\n\tbox(put, [-18.75, -13.25], [8, 8.75], [55.25, 56], Material.Trim);\n\tbox(put, [-12, -6], [3, 9], [55.25, 56], Material.Awning);\n\tfor (const [x, y] of [\n\t\t[-11, 7.5],\n\t\t[-9, 6],\n\t\t[-8, 8],\n\t\t[-10.5, 4.5],\n\t\t[-7.5, 4.8]\n\t])\n\t\tbox(put, [x, x + 1.5], [y, y + 1.5], [54.75, 55.25], Material.Stone);\n};',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Arcade: vault, columns, bays, halo, gallery and spiral stair"
    args={showing(arcadeStructures, 'arcade-structure')}
    argTypes={controlsOf(arcadeStructures, 'arcade-structure')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/arcade/Structures.exhibits.ts` (id `arcade-structure`).\n\n**`structure`**: The arcade\u0027s architecture, so that the room is not one box (owner, 2026-12-14): vault ribs arching across the ceiling, round columns ringed in neon, half-round bays in the left wall, a halo hung over the middle, and an upstairs we can\u0027t go up to: a gallery over the back wall, a lounge lit behind it, and a spiral stair chained off at its foot. All inside the room\u0027s own rectangle, so the street\u0027s carve and the measures stay as they are. Pure: cubes out.\n\n- Where: `src/lib/visit/arcade/room/structure.ts:213`\n- Used by: `src/lib/visit/arcade/room/interior.ts`'
            },
            source: {
                type: 'code',
                code: 'import { structure } from \u0027#lib/visit/arcade/room/structure\u0027;\n\npiece(\u0027structure\u0027, \u0027vault, columns, bays, halo, gallery and spiral stair\u0027, structure),\n\n// #lib/visit/arcade/room/structure\nexport const structure = (blocks: Blocks) => {\n\tvault(blocks);\n\tcolumns(blocks);\n\tbays(blocks);\n\thalo(blocks);\n\tconst put = putter(blocks, 0.67);\n\tfor (const s of GALLERY.sides) side(blocks, put, s);\n\tspiral(blocks, put);\n};',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Arcade: claw machine"
    args={showing(arcadeStructures, 'arcade-claw')}
    argTypes={controlsOf(arcadeStructures, 'arcade-claw')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/arcade/Structures.exhibits.ts` (id `arcade-claw`).\n\n**`claw`**: GRAB.EXE: a glass case full of prizes on a lit base, the claw hanging inside.\n\n- Where: `src/lib/visit/arcade/room/interior.ts:692`\n- Used by: only this story'
            },
            source: {
                type: 'code',
                code: 'import { claw } from \u0027#lib/visit/arcade/room/interior\u0027;\n\npiece(\u0027claw\u0027, \u0027claw machine\u0027, claw),\n\n// #lib/visit/arcade/room/interior\nexport const claw = (blocks: Blocks) => {\n\tconst put = putter(blocks, 0.27, 10);\n\tconst [x0, x1, z0, z1] = [17, 22, 25.5, 30.5];\n\tbox(put, [x0, x1], [0, 3], [z0, z1], Material.Metal);\n\tbox(put, [x0, x1], [2.25, 3], [z0, z1], Material.Neon);\n\t// the case: glass you see straight through, so only its frame is drawn, edged in light\n\tfor (const x of [x0 + FINE / 2, x1 - FINE / 2])\n\t\tfor (const z of [z0 + FINE / 2, z1 - FINE / 2])\n\t\t\tfor (let y = 3 + FINE / 2; y \u003c 9; y += FINE) put(x, y, z, Material.Neon);\n\tbox(put, [x0, x1], [9, 10.5], [z0, z1], Material.Neon);\n\t// prizes heaped in the bottom of the case\n\tfor (let x = x0 + 1; x \u003c x1 - 0.5; x += FINE)\n\t\tfor (let z = z0 + 1; z \u003c z1 - 0.5; z += FINE)\n\t\t\tif (Math.round(x * 4 + z * 7) % 3 !== 0)\n\t\t\t\tput(\n\t\t\t\t\tx,\n\t\t\t\t\t3.4 + ((Math.round(x * 5 + z) % 3) * FINE) / 2,\n\t\t\t\t\tz,\n\t\t\t\t\tMath.round(x + z) % 2 ? Material.Awning : Material.Warm,\n\t\t\t\t\tFINE\n\t\t\t\t);\n};',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Arcade: booth"
    args={showing(arcadeStructures, 'arcade-booth')}
    argTypes={controlsOf(arcadeStructures, 'arcade-booth')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/arcade/Structures.exhibits.ts` (id `arcade-booth`).\n\n**`booth`**: The photo booth, its curtain, and the jukebox beside it.\n\n- Where: `src/lib/visit/arcade/room/interior.ts:716`\n- Used by: only this story'
            },
            source: {
                type: 'code',
                code: 'import { booth } from \u0027#lib/visit/arcade/room/interior\u0027;\n\npiece(\u0027booth\u0027, \u0027booth\u0027, booth),\n\n// #lib/visit/arcade/room/interior\nexport const booth = (blocks: Blocks) => {\n\tconst put = putter(blocks, 0.58, 10);\n\tbox(put, [7, 13], [0, 10], [50, 55.5], Material.Concrete, FINE, true);\n\tbox(put, [7.5, 12.5], [9, 10], [49.25, 50], Material.Neon);\n\t// the curtain, half drawn, and light inside\n\tfor (let x = 7.5; x \u003c 10.5; x += FINE)\n\t\tfor (let y = 1; y \u003c 8.5; y += FINE) put(x, y, 49.6, Material.Awning);\n\tbox(put, [10.5, 12.5], [1, 8.5], [50.75, 51.5], Material.Warm);\n\t// the jukebox: an arch of neon over a lit face\n\tconst juke = putter(blocks, 0.33, 7);\n\tbox(juke, [-0.5, 3.5], [0, 5.25], [53, 55.5], Material.Metal);\n\tbox(juke, [0, 3], [1.5, 4.5], [52.25, 53], Material.Warm);\n\tfor (let a = 0; a \u003c= Math.PI; a += 0.2)\n\t\tjuke(1.5 + Math.cos(a) * 2, 5.25 + Math.sin(a) * 1.6, 53.5, Material.Neon);\n};',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Arcade: change machine"
    args={showing(arcadeStructures, 'arcade-change')}
    argTypes={controlsOf(arcadeStructures, 'arcade-change')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/arcade/Structures.exhibits.ts` (id `arcade-change`).\n\n**`change`**: The change machine and the bench by the window.\n\n- Where: `src/lib/visit/arcade/room/interior.ts:733`\n- Used by: only this story'
            },
            source: {
                type: 'code',
                code: 'import { change } from \u0027#lib/visit/arcade/room/interior\u0027;\n\npiece(\u0027change\u0027, \u0027change machine\u0027, change),\n\n// #lib/visit/arcade/room/interior\nexport const change = (blocks: Blocks) => {\n\tconst put = putter(blocks, 0.75, 7);\n\tbox(put, [-19, -16], [0, 6.75], [0.75, 2.25], Material.Metal);\n\tbox(put, [-18.5, -16.5], [3.75, 5.25], [2.25, 3], Material.Screen);\n\tbox(put, [-18, -17], [1.5, 2.25], [2.25, 3], Material.Neon);\n\tbox(put, [-15, -8], [0, 1.5], [0.75, 2.25], Material.Stone);\n};',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Arcade: counter"
    args={showing(arcadeStructures, 'arcade-counter')}
    argTypes={controlsOf(arcadeStructures, 'arcade-counter')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/arcade/Structures.exhibits.ts` (id `arcade-counter`).\n\n**`counter`**: The prize counter along the front, shelves of prizes behind it, a bell.\n\n- Where: `src/lib/visit/arcade/room/interior.ts:742`\n- Used by: only this story'
            },
            source: {
                type: 'code',
                code: 'import { counter } from \u0027#lib/visit/arcade/room/interior\u0027;\n\npiece(\u0027counter\u0027, \u0027counter\u0027, counter),\n\n// #lib/visit/arcade/room/interior\nexport const counter = (blocks: Blocks) => {\n\tconst put = putter(blocks, 0.19, 9);\n\tbox(put, [11, 22.5], [0, 3], [3.75, 5.25], Material.Trim);\n\tbox(put, [11, 22.5], [0.75, 1.5], [5.25, 6], Material.Neon);\n\tbox(put, [11, 22.5], [3, 3.75], [3.75, 5.25], Material.Stone);\n\t// glass on top of the counter, prizes under it\n\tbox(put, [11, 22.5], [3.75, 5.25], [4.5, 5.25], Material.Glass);\n\t// shelves on the wall behind\n\tfor (let y = 2; y \u003c 10; y += 2.5) {\n\t\tbox(put, [11, 22.5], [y, y + FINE], [0, 1.5], Material.Metal);\n\t\tfor (let x = 11.5; x \u003c 22; x += 1.5)\n\t\t\tput(x, y + FINE * 1.5, 0.75, Math.round(x + y) % 3 ? Material.Awning : Material.Warm);\n\t}\n\t// the rack of power gloves: dark plates, fingers, a lit lens in the palm\n\tfor (const x of [18.4, 19.5, 20.6]) {\n\t\tfor (const [dx, dy] of [\n\t\t\t[0, 0],\n\t\t\t[0, 1],\n\t\t\t[-1, 1],\n\t\t\t[1, 1],\n\t\t\t[-1, 2],\n\t\t\t[0, 2],\n\t\t\t[1, 2]\n\t\t])\n\t\t\tput(x + (dx * FINE) / 2, 5.4 + (dy * FINE) / 2, 4.9, Material.Metal, FINE / 2);\n\t\tput(x, 5.4 + FINE / 2, 5.3, Material.Cool, FINE / 2);\n\t}\n\t// the bell\n\tput(13, 4.1, 4.5, Material.Metal, FINE / 2);\n\tput(13, 4.4, 4.5, Material.Metal, FINE / 2);\n};',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Arcade: score board"
    args={showing(arcadeStructures, 'arcade-scores')}
    argTypes={controlsOf(arcadeStructures, 'arcade-scores')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/arcade/Structures.exhibits.ts` (id `arcade-scores`).\n\n**`scores`**: The high score wall on the left, lit from behind.\n\n- Where: `src/lib/visit/arcade/room/interior.ts:775`\n- Used by: only this story'
            },
            source: {
                type: 'code',
                code: 'import { scores } from \u0027#lib/visit/arcade/room/interior\u0027;\n\npiece(\u0027scores\u0027, \u0027score board\u0027, scores),\n\n// #lib/visit/arcade/room/interior\nexport const scores = (blocks: Blocks) => {\n\tconst put = putter(blocks, 0.44, 13);\n\tconst x = ROOM.left + FINE / 2;\n\t// the wall: a lit frame, a dark glass ground, and ten ranked rows (rank, a name, a score)\n\tfor (let z = 20; z \u003c 34; z += FINE)\n\t\tfor (let y = 2; y \u003c 12; y += FINE) {\n\t\t\tconst edge = z \u003c 20.8 || z > 33.2 || y \u003c 2.8 || y > 11.2;\n\t\t\tput(x, y, z, edge ? Material.Neon : Material.Glass);\n\t\t}\n\tfor (let row = 0; row \u003c 10; row++) {\n\t\tconst y = 10.4 - row * 0.78;\n\t\tconst rows = putter(blocks, row / 10, 13);\n\t\t// the rank\n\t\trows(x + FINE, y, 21.6, Material.Cool);\n\t\t// the name: three letters of lit cubes, each a little different\n\t\tfor (let k = 0; k \u003c 3; k++)\n\t\t\tif ((row * 3 + k) % 4 !== 3) rows(x + FINE, y, 22.8 + k * 1.1, Material.Neon);\n\t\t// the score: a bar that shortens down the board\n\t\tfor (let z = 27; z \u003c 32.6 - row * 0.45; z += FINE)\n\t\t\trows(x + FINE, y, z, row === 0 ? Material.Cool : Material.Neon);\n\t}\n};',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Arcade: back wall"
    args={showing(arcadeStructures, 'arcade-back')}
    argTypes={controlsOf(arcadeStructures, 'arcade-back')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/arcade/Structures.exhibits.ts` (id `arcade-back`).\n\n**`back`**: The back: a staff door with no handle, a corkboard of notices.\n\n- Where: `src/lib/visit/arcade/room/interior.ts:799`\n- Used by: only this story'
            },
            source: {
                type: 'code',
                code: 'import { back } from \u0027#lib/visit/arcade/room/interior\u0027;\n\npiece(\u0027back\u0027, \u0027back wall\u0027, back),\n\n// #lib/visit/arcade/room/interior\nexport const back = (blocks: Blocks) => {\n\tconst put = putter(blocks, 0.66, 13);\n\tbox(put, [-18, -14], [0, 8], [55.25, 56], Material.Metal);\n\tbox(put, [-18.75, -13.25], [8, 8.75], [55.25, 56], Material.Trim);\n\tbox(put, [-12, -6], [3, 9], [55.25, 56], Material.Awning);\n\tfor (const [x, y] of [\n\t\t[-11, 7.5],\n\t\t[-9, 6],\n\t\t[-8, 8],\n\t\t[-10.5, 4.5],\n\t\t[-7.5, 4.8]\n\t])\n\t\tbox(put, [x, x + 1.5], [y, y + 1.5], [54.75, 55.25], Material.Stone);\n};',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Arcade: the shell of the room"
    args={showing(arcadeStructures, 'arcade-shell')}
    argTypes={controlsOf(arcadeStructures, 'arcade-shell')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/arcade/Structures.exhibits.ts` (id `arcade-shell`).\n\n**`shell`**: The shell: carpet, walls, ceiling, the doors and the window onto the street.\n\n- Where: `src/lib/visit/arcade/room/interior.ts:28`\n- Used by: only this story'
            },
            source: {
                type: 'code',
                code: 'import { shell } from \u0027#lib/visit/arcade/room/interior\u0027;\n\npiece(\u0027shell\u0027, \u0027the shell of the room\u0027, shell),\n\n// #lib/visit/arcade/room/interior\nexport const shell = (blocks: Blocks) => {\n\tconst put = putter(blocks, 0.11);\n\tconst { left, right, front, back, ceiling } = ROOM;\n\t// the carpet: dark, with a pattern that glows under the black light\n\tfor (let x = left + FINE / 2; x \u003c right; x += FINE)\n\t\tfor (let z = front + FINE / 2; z \u003c HALL.z; z += FINE) {\n\t\t\tconst [i, j] = [Math.round(x / FINE), Math.round(z / FINE)];\n\t\t\tconst ring = (i * i + j * j * 3) % 61 === 0 || (i + 2 * j) % 43 === 0;\n\t\t\tblocks.add(\n\t\t\t\tx,\n\t\t\t\t-FINE / 2,\n\t\t\t\tz,\n\t\t\t\tFINE,\n\t\t\t\tring ? Material.Neon : Material.Trim,\n\t\t\t\tring ? ((i + j) % 3) / 3 + 0.05 : 0.11,\n\t\t\t\t0\n\t\t\t);\n\t\t}\n\t// the walls, with a band of neon at the skirting and under the ceiling\n\tconst wall = (x: number, z: number, y: number, dark: boolean) =>\n\t\tput(\n\t\t\tx,\n\t\t\ty,\n\t\t\tz,\n\t\t\ty \u003c 0.5\n\t\t\t\t? Material.Neon\n\t\t\t\t: // dark panelling, a paler rail every fourth row\n\t\t\t\t\tdark || Math.round(y / FINE) % 4\n\t\t\t\t\t? Material.Trim\n\t\t\t\t\t: Material.Concrete,\n\t\t\tFINE\n\t\t);\n\tfor (let y = FINE / 2; y \u003c ceiling; y += FINE) {\n\t\tfor (let z = front + FINE / 2; z \u003c back; z += FINE) {\n\t\t\t// the hall behind is wider than the room\n\t\t\tconst half = z > HALL.z ? HALL.half : right;\n\t\t\twall(-half - FINE / 2, z, y, false);\n\t\t\twall(half + FINE / 2, z, y, false);\n\t\t}\n\t\tfor (let x = -HALL.half + FINE / 2; x \u003c HALL.half; x += FINE) {\n\t\t\twall(x, back + FINE / 2, y, false);\n\t\t\tif (x \u003c left || x > right) continue;\n\t\t\t// the front: the doorway and a window, both open to the street itself, wall between\n\t\t\tconst inDoor = Math.abs(x - DOORS.x) \u003c DOORS.half && y \u003c DOORS.high;\n\t\t\tconst window = x > WINDOW.from && x \u003c WINDOW.to && y > WINDOW.low && y \u003c WINDOW.high;\n\t\t\tconst frame =\n\t\t\t\t(Math.abs(Math.abs(x - DOORS.x) - DOORS.half) \u003c FINE && y \u003c DOORS.high + FINE) ||\n\t\t\t\t(Math.abs(x - DOORS.x) \u003c DOORS.half && Math.abs(y - DOORS.high) \u003c FINE / 2);\n\t\t\tif (frame) put(x, y, front - FINE / 2, Material.Neon);\n\t\t\telse if (!inDoor && !window) wall(x, front - FINE / 2, y, false);\n\t\t}\n\t}\n\t// the ceiling: dark, with strips of light across it\n\tfor (let z = front + COARSE / 2; z \u003c back; z += COARSE)\n\t\tfor (let x = -HALL.half + COARSE / 2; x \u003c HALL.half; x += COARSE) {\n\t\t\tif (z \u003c HALL.z && (x \u003c left || x > right)) continue;\n\t\t\tconst strip =\n\t\t\t\tMath.round(z / COARSE) % 12 === 0 &&\n\t\t\t\tMath.round(x / COARSE) % 4 === 0 &&\n\t\t\t\tMath.abs(x) \u003c right - 4;\n\t\t\tput(x, ceiling + COARSE / 2, z, strip ? Material.Cool : Material.Trim, COARSE);\n\t\t}\n};',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Arcade: the whole room"
    args={showing(arcadeStructures, 'arcade-room')}
    argTypes={controlsOf(arcadeStructures, 'arcade-room')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/arcade/Structures.exhibits.ts` (id `arcade-room`).\n\n**`arcadeBlocks`**: Every cube of the room (not its people, who are drawn on joints).\n\n- Where: `src/lib/visit/arcade/room/interior.ts:879`\n- Used by: `src/lib/visit/arcade/arcade-set.ts`, `src/lib/visit/arcade/room/walkways.ts`'
            },
            source: {
                type: 'code',
                code: 'import { arcadeBlocks } from \u0027#lib/visit/arcade/room/interior\u0027;\n\nblocksExhibit(\u0027arcade-room\u0027, \u0027Arcade: the whole room\u0027, arcadeBlocks)\n\n// #lib/visit/arcade/room/interior\nexport const arcadeBlocks = (): Block[] => {\n\tconst blocks = new Blocks();\n\t// the row: four cabinets toward the door\n\tCABINETS.forEach((c, i) =>\n\t\tcabinet(\n\t\t\tblocks,\n\t\t\t[c.x, ROW_Z],\n\t\t\t\u0027front\u0027,\n\t\t\tc.hue,\n\t\t\t\u0027dead\u0027 in c,\n\t\t\tSTYLES[(i * 2 + 1) % STYLES.length]\n\t\t)\n\t);\n\tPINBALLS.forEach((p, i) => pinball(blocks, p.at, \u0027left\u0027, p.hue, i));\n\t// more along the right wall and the back, for the look of a busy room\n\tfor (let z = 36; z \u003c 50; z += 4)\n\t\tcabinet(\n\t\t\tblocks,\n\t\t\t[ROOM.right - 3, z],\n\t\t\t\u0027left\u0027,\n\t\t\t0.15 + z / 97,\n\t\t\tfalse,\n\t\t\tSTYLES[(z / 4) % STYLES.length]\n\t\t);\n\tfor (let z = 36; z \u003c 44; z += 4)\n\t\tcabinet(\n\t\t\tblocks,\n\t\t\t[ROOM.left + 3, z],\n\t\t\t\u0027right\u0027,\n\t\t\t0.7 + z / 101,\n\t\t\tfalse,\n\t\t\tSTYLES[(z / 4 + 2) % STYLES.length]\n\t\t);\n\tclaw(blocks);\n\tbooth(blocks);\n\tchange(blocks);\n\tcounter(blocks);\n\tscores(blocks);\n\tback(blocks);\n\thall(blocks);\n\twalls(blocks);\n\trigs(blocks);\n\tstructure(blocks);\n\tshell(blocks);\n\treturn blocks.out;\n};',
                transform: keep
            }
        }
    }}
/>
