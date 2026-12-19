<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { controlsOf, showing } from '#lib/_storybook/stage/plinth';
    import StageView from '#lib/_storybook/stage/StageView.svelte';
    import { laterStructures } from './Structures.exhibits';

    /** Show the code as written: Storybook's Svelte source step would otherwise blank it. */
    const keep = (code: string) => code;

    const { Story } = defineMeta({
        title: 'structures/Later',
        component: StageView,
        tags: ['autodocs'],
        parameters: {
            docs: {
                description: {
                    component:
                        'The safehouse and the way to it, one structure at a time.\n\n8 stories, each one thing alone. Open a story\u0027s Docs for where its code is and how the game uses it; the Source tab shows the code that builds it.\n\nIn `src/lib/visit/later`: `Safehouse: the room`, `Shore: the ground`, `Shore: the harbour`, `Shore: the wrecks`, `Shore: the buoy`, `Shore: wreck ahead of station 2`, `Shore: wreck ahead of station 3`, `Shore: wreck ahead of station 4`.'
                }
            }
        },
        args: { gameRig: false, whole: true }
    });
</script>

<Story
    name="Safehouse: the room"
    args={showing(laterStructures, 'safehouse-room')}
    argTypes={controlsOf(laterStructures, 'safehouse-room')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/later/Structures.exhibits.ts` (id `safehouse-room`).\n\n**`rng`**: A small seeded generator (mulberry32): the same numbers for the same seed, every visit.\n\n- Where: `src/lib/engine/shared/rng.ts:2`\n- Used by: `src/lib/engine/effects/lightning.ts`, `src/lib/engine/voxels/facade.ts`, `src/lib/engine/voxels/maw.ts`, `src/lib/engine/voxels/wormhole.ts`, `src/lib/kit/hexfield/ripples.ts`, `src/lib/kit/watcher/flock.ts`\n\n**`buildSafehouseVoxels`**: The leak: an island of memory the Watcher allocated once and lost the pointer to, so it cannot see in. Its floor is the blocks themselves, row on row, each with its header lit in our green; under it, a few more rows, ragged. Round it, at a distance, the live heap: blocks being allocated and freed, flickering, pointers strung between them, none of them to here. On the island the crew have their corner: crates, two racks, the table with the hub turning over it, and the jar.\n\n- Where: `src/lib/visit/later/safehouse.ts:64`\n- Used by: only this story\n\n**`SAFEHOUSE_SCALE`**: World units to one of the room\u0027s own: finer than a place, for the two who stand in it.\n\n- Where: `src/lib/visit/later/safehouse.ts:274`\n- Used by: only this story'
            },
            source: {
                type: 'code',
                code: 'import { rng } from \u0027#lib/engine/shared/rng\u0027;\nimport { buildSafehouseVoxels } from \u0027#lib/visit/later/safehouse\u0027;\nimport { SAFEHOUSE_SCALE } from \u0027#lib/visit/later/safehouse\u0027;\n\nvoxelsExhibit(\u0027safehouse-room\u0027, \u0027Safehouse: the room\u0027, () => buildSafehouseVoxels(rng(3)), {\n\tscale: SAFEHOUSE_SCALE\n}),\n\n// #lib/engine/shared/rng\nexport const rng = (seed: number) => {\n\tlet a = seed >>> 0;\n\treturn () => {\n\t\ta = (a + 0x6d2b79f5) >>> 0;\n\t\tlet t = a;\n\t\tt = Math.imul(t ^ (t >>> 15), t | 1);\n\t\tt ^= t + Math.imul(t ^ (t >>> 7), t | 61);\n\t\treturn ((t ^ (t >>> 14)) >>> 0) / 4294967296;\n\t};\n};\n\n// #lib/visit/later/safehouse\nexport const buildSafehouseVoxels = (random: Random = Math.random): Voxel[] => {\n\tconst voxels: Voxel[] = [];\n\tconst put = (v: Voxel) => voxels.push(v);\n\tconst ISLAND = { x: 17, z0: -21, z1: 17 };\n\tconst onIsland = (x: number, z: number, shrink = 0) =>\n\t\tMath.hypot(\n\t\t\tx / (ISLAND.x - shrink),\n\t\t\t(z - (ISLAND.z0 + ISLAND.z1) / 2) / ((ISLAND.z1 - ISLAND.z0) / 2 - shrink)\n\t\t) \u003c= 1;\n\t// the floor: rows of blocks of every length, a header cube lit in our green at each start;\n\t// under it, two more layers, each smaller, so it hangs in the dark like a torn-out piece\n\tfor (const [y, shrink] of [\n\t\t[-0.6, 0],\n\t\t[-1.6, 2.5],\n\t\t[-2.6, 6]\n\t] as const) {\n\t\tfor (let z = ISLAND.z0; z \u003c= ISLAND.z1; z += 2) {\n\t\t\tlet x = -ISLAND.x;\n\t\t\twhile (x \u003c= ISLAND.x) {\n\t\t\t\tconst length = 2 + Math.floor(random() * 5);\n\t\t\t\tfor (let k = 0; k \u003c length && x + k \u003c= ISLAND.x; k++) {\n\t\t\t\t\tif (!onIsland(x + k, z, shrink)) continue;\n\t\t\t\t\tconst header = k === 0;\n\t\t\t\t\tput(\n\t\t\t\t\t\theader\n\t\t\t\t\t\t\t? {\n\t\t\t\t\t\t\t\t\tp: [x + k - 0.25, y, z],\n\t\t\t\t\t\t\t\t\ts: [0.45, 0.92, 1.85],\n\t\t\t\t\t\t\t\t\tc: OURS,\n\t\t\t\t\t\t\t\t\te: y === -0.6 ? 0.32 : 0.15,\n\t\t\t\t\t\t\t\t\tm: Motion.Pulse,\n\t\t\t\t\t\t\t\t\tp1: 0.12,\n\t\t\t\t\t\t\t\t\tp2: x * 0.3 + z * 0.2\n\t\t\t\t\t\t\t\t}\n\t\t\t\t\t\t\t: {\n\t\t\t\t\t\t\t\t\tp: [x + k, y + (random() - 0.5) * 0.06, z],\n\t\t\t\t\t\t\t\t\ts: [0.98, 0.9, 1.85],\n\t\t\t\t\t\t\t\t\tc: y === -0.6 ? SLAB : DEEP\n\t\t\t\t\t\t\t\t}\n\t\t\t\t\t);\n\t\t\t\t}\n\t\t\t\tx += length;\n\t\t\t}\n\t\t}\n\t}\n\t// the live heap all round, at a distance: blocks allocated and freed, the live ones lit and\n\t// flickering as they churn\n\tconst heap: Vec3Tuple[] = [];\n\tfor (let i = 0; i \u003c 320; i++) {\n\t\tconst angle = random() * Math.PI * 2;\n\t\tconst far = 34 + random() * 46;\n\t\tconst p: Vec3Tuple = [\n\t\t\tMath.cos(angle) * far,\n\t\t\t-30 + random() * 75,\n\t\t\t-2 + Math.sin(angle) * far\n\t\t];\n\t\tconst length = 2 + random() * 7;\n\t\tconst live = random();\n\t\theap.push(p);\n\t\tput(\n\t\t\tlive \u003c 0.35\n\t\t\t\t? {\n\t\t\t\t\t\tp,\n\t\t\t\t\t\ts: [length, 0.9, 1.3],\n\t\t\t\t\t\tc: LIVE,\n\t\t\t\t\t\te: 0.7,\n\t\t\t\t\t\tm: Motion.Blink,\n\t\t\t\t\t\tp1: 1.2 + random() * 4\n\t\t\t\t\t}\n\t\t\t\t: live \u003c 0.45\n// ...',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Shore: the ground"
    args={showing(laterStructures, 'shore-ground')}
    argTypes={controlsOf(laterStructures, 'shore-ground')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/later/Structures.exhibits.ts` (id `shore-ground`).\n\n**`groundCells`**: What we made to stand on: the causeway (you arrive on the street\u0027s own road).\n\n- Where: `src/lib/visit/later/approach.ts:201`\n- Used by: only this story'
            },
            source: {
                type: 'code',
                code: 'import { groundCells } from \u0027#lib/visit/later/approach\u0027;\n\ncellsExhibit(\u0027shore-ground\u0027, \u0027Shore: the ground\u0027, groundCells),\n\n// #lib/visit/later/approach\nexport const groundCells = (): Cell[] => shoreCells();',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Shore: the harbour"
    args={showing(laterStructures, 'shore-cells')}
    argTypes={controlsOf(laterStructures, 'shore-cells')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/later/Structures.exhibits.ts` (id `shore-cells`).\n\n**`shoreCells`**: The causeway as cells: a deck just under the feet, lit along both edges, widening into a pad at each place. It runs from the landing and stops short of the harbour, whose own rock takes over.\n\n- Where: `src/lib/visit/later/shore.ts:79`\n- Used by: `src/lib/visit/later/approach.ts`'
            },
            source: {
                type: 'code',
                code: 'import { shoreCells } from \u0027#lib/visit/later/shore\u0027;\n\ncellsExhibit(\u0027shore-cells\u0027, \u0027Shore: the harbour\u0027, shoreCells),\n\n// #lib/visit/later/shore\nexport const shoreCells = (): Cell[] => {\n\tconst cells = new Cells();\n\tconst top = FEET - 1.1;\n\tconst end = SHORE_LENGTH - 30;\n\tfor (let s = 0; s \u003c= end; s += CELL * 0.6) {\n\t\tconst { at, heading } = CAUSEWAY.pointOn(s);\n\t\tconst [nx, nz] = [-heading[1], heading[0]];\n\t\tfor (let w = -HALF; w \u003c= HALF; w++) {\n\t\t\tconst edge = Math.abs(w) === HALF;\n\t\t\tcells.add(\n\t\t\t\tat[0] + nx * w * CELL,\n\t\t\t\ttop,\n\t\t\t\tat[2] + nz * w * CELL,\n\t\t\t\ts / SHORE_LENGTH,\n\t\t\t\t0.95,\n\t\t\t\tedge ? Kind.Road : Kind.Rib\n\t\t\t);\n\t\t}\n\t}\n\tfor (const id of SHORE_IDS.slice(0, -1)) {\n\t\tconst [x, , z] = SHORE[id];\n\t\tconst reach = Math.ceil(PAD / CELL);\n\t\tfor (let i = -reach; i \u003c= reach; i++)\n\t\t\tfor (let j = -reach; j \u003c= reach; j++) {\n\t\t\t\tconst r = Math.hypot(i, j) * CELL;\n\t\t\t\tif (r > PAD) continue;\n\t\t\t\tcells.add(\n\t\t\t\t\tsnap(x) + i * CELL,\n\t\t\t\t\ttop,\n\t\t\t\t\tsnap(z) + j * CELL,\n\t\t\t\t\t0.5,\n\t\t\t\t\t0.95,\n\t\t\t\t\tr > PAD - CELL ? Kind.Road : Kind.Rib\n\t\t\t\t);\n\t\t\t}\n\t}\n\treturn cells.out;\n};',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Shore: the wrecks"
    args={showing(laterStructures, 'shore-wrecks')}
    argTypes={controlsOf(laterStructures, 'shore-wrecks')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/later/Structures.exhibits.ts` (id `shore-wrecks`).\n\n**`rng`**: A small seeded generator (mulberry32): the same numbers for the same seed, every visit.\n\n- Where: `src/lib/engine/shared/rng.ts:2`\n- Used by: `src/lib/engine/effects/lightning.ts`, `src/lib/engine/voxels/facade.ts`, `src/lib/engine/voxels/maw.ts`, `src/lib/engine/voxels/wormhole.ts`, `src/lib/kit/hexfield/ripples.ts`, `src/lib/kit/watcher/flock.ts`\n\n**`wreckCells`**: What was out on the water before us: the wrecks and the buoy.\n\n- Where: `src/lib/visit/later/approach.ts:195`\n- Used by: only this story'
            },
            source: {
                type: 'code',
                code: 'import { rng } from \u0027#lib/engine/shared/rng\u0027;\nimport { wreckCells } from \u0027#lib/visit/later/approach\u0027;\n\ncellsExhibit(\u0027shore-wrecks\u0027, \u0027Shore: the wrecks\u0027, () => wreckCells(rng(5))),\n\n// #lib/engine/shared/rng\nexport const rng = (seed: number) => {\n\tlet a = seed >>> 0;\n\treturn () => {\n\t\ta = (a + 0x6d2b79f5) >>> 0;\n\t\tlet t = a;\n\t\tt = Math.imul(t ^ (t >>> 15), t | 1);\n\t\tt ^= t + Math.imul(t ^ (t >>> 7), t | 61);\n\t\treturn ((t ^ (t >>> 14)) >>> 0) / 4294967296;\n\t};\n};\n\n// #lib/visit/later/approach\nexport const wreckCells = (random: Random = Math.random): Cell[] => [\n\t...STATIONS.flatMap((_, i) => (i === 0 ? [] : coverCells(i, random))),\n\t...buoyCells()\n];',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Shore: the buoy"
    args={showing(laterStructures, 'shore-buoy')}
    argTypes={controlsOf(laterStructures, 'shore-buoy')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/later/Structures.exhibits.ts` (id `shore-buoy`).\n\n**`buoyCells`**: The buoy as cells of the same lattice.\n\n- Where: `src/lib/visit/later/approach.ts:180`\n- Used by: only this story'
            },
            source: {
                type: 'code',
                code: 'import { buoyCells } from \u0027#lib/visit/later/approach\u0027;\n\ncellsExhibit(\u0027shore-buoy\u0027, \u0027Shore: the buoy\u0027, buoyCells),\n\n// #lib/visit/later/approach\nexport const buoyCells = (): Cell[] => {\n\tconst cells = new Cells();\n\tfor (const v of buoyVoxels())\n\t\tcells.add(\n\t\t\tv.p[0],\n\t\t\tv.p[1],\n\t\t\tv.p[2],\n\t\t\t0.2,\n\t\t\t0.9, // the lamp burns amber, as the ways do\n\t\t\t(v.e ?? 0) > 1 ? Kind.Road : Kind.Rib\n\t\t);\n\treturn cells.out;\n};',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Shore: wreck ahead of station 2"
    args={showing(laterStructures, 'shore-cover-1')}
    argTypes={controlsOf(laterStructures, 'shore-cover-1')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/later/Structures.exhibits.ts` (id `shore-cover-1`).'
            },
            source: {
                type: 'code',
                code: 'import { rng } from \u0027#lib/engine/shared/rng\u0027;\nimport { buoyCells } from \u0027#lib/visit/later/approach\u0027;\nimport { coverVoxels } from \u0027#lib/visit/later/approach\u0027;\nimport { groundCells } from \u0027#lib/visit/later/approach\u0027;\nimport { STATIONS } from \u0027#lib/visit/later/approach\u0027;\nimport { wreckCells } from \u0027#lib/visit/later/approach\u0027;\nimport { buildSafehouseVoxels } from \u0027#lib/visit/later/safehouse\u0027;\nimport { SAFEHOUSE_SCALE } from \u0027#lib/visit/later/safehouse\u0027;\nimport { shoreCells } from \u0027#lib/visit/later/shore\u0027;\n\n/** The safehouse and the way to it, one structure at a time. */\n\nexport const laterStructures: readonly Exhibit[] = [\n\tvoxelsExhibit(\u0027safehouse-room\u0027, \u0027Safehouse: the room\u0027, () => buildSafehouseVoxels(rng(3)), {\n\t\tscale: SAFEHOUSE_SCALE\n\t}),\n\tcellsExhibit(\u0027shore-ground\u0027, \u0027Shore: the ground\u0027, groundCells),\n\tcellsExhibit(\u0027shore-cells\u0027, \u0027Shore: the harbour\u0027, shoreCells),\n\tcellsExhibit(\u0027shore-wrecks\u0027, \u0027Shore: the wrecks\u0027, () => wreckCells(rng(5))),\n\tcellsExhibit(\u0027shore-buoy\u0027, \u0027Shore: the buoy\u0027, buoyCells),\n\t// station 0 has the buoy; the others have a wreck ahead of them\n\t...STATIONS.map((_, i) => i)\n\t\t.filter((i) => i > 0)\n\t\t.map((i) =>\n\t\t\tvoxelsExhibit(`shore-cover-${i}`, `Shore: wreck ahead of station ${i + 1}`, () =>\n\t\t\t\tcoverVoxels(i, rng(7))\n\t\t\t)\n\t\t)\n];\n\n// #lib/engine/shared/rng\nexport const rng = (seed: number) => {\n\tlet a = seed >>> 0;\n\treturn () => {\n\t\ta = (a + 0x6d2b79f5) >>> 0;\n\t\tlet t = a;\n\t\tt = Math.imul(t ^ (t >>> 15), t | 1);\n\t\tt ^= t + Math.imul(t ^ (t >>> 7), t | 61);\n\t\treturn ((t ^ (t >>> 14)) >>> 0) / 4294967296;\n\t};\n};\n\n// #lib/visit/later/approach\nexport const buoyCells = (): Cell[] => {\n\tconst cells = new Cells();\n\tfor (const v of buoyVoxels())\n\t\tcells.add(\n\t\t\tv.p[0],\n\t\t\tv.p[1],\n\t\t\tv.p[2],\n\t\t\t0.2,\n\t\t\t0.9, // the lamp burns amber, as the ways do\n\t\t\t(v.e ?? 0) > 1 ? Kind.Road : Kind.Rib\n\t\t);\n\treturn cells.out;\n};',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Shore: wreck ahead of station 3"
    args={showing(laterStructures, 'shore-cover-2')}
    argTypes={controlsOf(laterStructures, 'shore-cover-2')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/later/Structures.exhibits.ts` (id `shore-cover-2`).'
            },
            source: {
                type: 'code',
                code: 'import { rng } from \u0027#lib/engine/shared/rng\u0027;\nimport { buoyCells } from \u0027#lib/visit/later/approach\u0027;\nimport { coverVoxels } from \u0027#lib/visit/later/approach\u0027;\nimport { groundCells } from \u0027#lib/visit/later/approach\u0027;\nimport { STATIONS } from \u0027#lib/visit/later/approach\u0027;\nimport { wreckCells } from \u0027#lib/visit/later/approach\u0027;\nimport { buildSafehouseVoxels } from \u0027#lib/visit/later/safehouse\u0027;\nimport { SAFEHOUSE_SCALE } from \u0027#lib/visit/later/safehouse\u0027;\nimport { shoreCells } from \u0027#lib/visit/later/shore\u0027;\n\n/** The safehouse and the way to it, one structure at a time. */\n\nexport const laterStructures: readonly Exhibit[] = [\n\tvoxelsExhibit(\u0027safehouse-room\u0027, \u0027Safehouse: the room\u0027, () => buildSafehouseVoxels(rng(3)), {\n\t\tscale: SAFEHOUSE_SCALE\n\t}),\n\tcellsExhibit(\u0027shore-ground\u0027, \u0027Shore: the ground\u0027, groundCells),\n\tcellsExhibit(\u0027shore-cells\u0027, \u0027Shore: the harbour\u0027, shoreCells),\n\tcellsExhibit(\u0027shore-wrecks\u0027, \u0027Shore: the wrecks\u0027, () => wreckCells(rng(5))),\n\tcellsExhibit(\u0027shore-buoy\u0027, \u0027Shore: the buoy\u0027, buoyCells),\n\t// station 0 has the buoy; the others have a wreck ahead of them\n\t...STATIONS.map((_, i) => i)\n\t\t.filter((i) => i > 0)\n\t\t.map((i) =>\n\t\t\tvoxelsExhibit(`shore-cover-${i}`, `Shore: wreck ahead of station ${i + 1}`, () =>\n\t\t\t\tcoverVoxels(i, rng(7))\n\t\t\t)\n\t\t)\n];\n\n// #lib/engine/shared/rng\nexport const rng = (seed: number) => {\n\tlet a = seed >>> 0;\n\treturn () => {\n\t\ta = (a + 0x6d2b79f5) >>> 0;\n\t\tlet t = a;\n\t\tt = Math.imul(t ^ (t >>> 15), t | 1);\n\t\tt ^= t + Math.imul(t ^ (t >>> 7), t | 61);\n\t\treturn ((t ^ (t >>> 14)) >>> 0) / 4294967296;\n\t};\n};\n\n// #lib/visit/later/approach\nexport const buoyCells = (): Cell[] => {\n\tconst cells = new Cells();\n\tfor (const v of buoyVoxels())\n\t\tcells.add(\n\t\t\tv.p[0],\n\t\t\tv.p[1],\n\t\t\tv.p[2],\n\t\t\t0.2,\n\t\t\t0.9, // the lamp burns amber, as the ways do\n\t\t\t(v.e ?? 0) > 1 ? Kind.Road : Kind.Rib\n\t\t);\n\treturn cells.out;\n};',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Shore: wreck ahead of station 4"
    args={showing(laterStructures, 'shore-cover-3')}
    argTypes={controlsOf(laterStructures, 'shore-cover-3')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/later/Structures.exhibits.ts` (id `shore-cover-3`).'
            },
            source: {
                type: 'code',
                code: 'import { rng } from \u0027#lib/engine/shared/rng\u0027;\nimport { buoyCells } from \u0027#lib/visit/later/approach\u0027;\nimport { coverVoxels } from \u0027#lib/visit/later/approach\u0027;\nimport { groundCells } from \u0027#lib/visit/later/approach\u0027;\nimport { STATIONS } from \u0027#lib/visit/later/approach\u0027;\nimport { wreckCells } from \u0027#lib/visit/later/approach\u0027;\nimport { buildSafehouseVoxels } from \u0027#lib/visit/later/safehouse\u0027;\nimport { SAFEHOUSE_SCALE } from \u0027#lib/visit/later/safehouse\u0027;\nimport { shoreCells } from \u0027#lib/visit/later/shore\u0027;\n\n/** The safehouse and the way to it, one structure at a time. */\n\nexport const laterStructures: readonly Exhibit[] = [\n\tvoxelsExhibit(\u0027safehouse-room\u0027, \u0027Safehouse: the room\u0027, () => buildSafehouseVoxels(rng(3)), {\n\t\tscale: SAFEHOUSE_SCALE\n\t}),\n\tcellsExhibit(\u0027shore-ground\u0027, \u0027Shore: the ground\u0027, groundCells),\n\tcellsExhibit(\u0027shore-cells\u0027, \u0027Shore: the harbour\u0027, shoreCells),\n\tcellsExhibit(\u0027shore-wrecks\u0027, \u0027Shore: the wrecks\u0027, () => wreckCells(rng(5))),\n\tcellsExhibit(\u0027shore-buoy\u0027, \u0027Shore: the buoy\u0027, buoyCells),\n\t// station 0 has the buoy; the others have a wreck ahead of them\n\t...STATIONS.map((_, i) => i)\n\t\t.filter((i) => i > 0)\n\t\t.map((i) =>\n\t\t\tvoxelsExhibit(`shore-cover-${i}`, `Shore: wreck ahead of station ${i + 1}`, () =>\n\t\t\t\tcoverVoxels(i, rng(7))\n\t\t\t)\n\t\t)\n];\n\n// #lib/engine/shared/rng\nexport const rng = (seed: number) => {\n\tlet a = seed >>> 0;\n\treturn () => {\n\t\ta = (a + 0x6d2b79f5) >>> 0;\n\t\tlet t = a;\n\t\tt = Math.imul(t ^ (t >>> 15), t | 1);\n\t\tt ^= t + Math.imul(t ^ (t >>> 7), t | 61);\n\t\treturn ((t ^ (t >>> 14)) >>> 0) / 4294967296;\n\t};\n};\n\n// #lib/visit/later/approach\nexport const buoyCells = (): Cell[] => {\n\tconst cells = new Cells();\n\tfor (const v of buoyVoxels())\n\t\tcells.add(\n\t\t\tv.p[0],\n\t\t\tv.p[1],\n\t\t\tv.p[2],\n\t\t\t0.2,\n\t\t\t0.9, // the lamp burns amber, as the ways do\n\t\t\t(v.e ?? 0) > 1 ? Kind.Road : Kind.Rib\n\t\t);\n\treturn cells.out;\n};',
                transform: keep
            }
        }
    }}
/>
