<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { controlsOf, showing } from '#lib/_storybook/stage/plinth';
    import StageView from '#lib/_storybook/stage/StageView.svelte';
    import { laterStructures } from './LaterStructures.exhibits';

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
                        'The safehouse and the way to it, one structure at a time.\n\n8 stories, each one thing alone. Open a story\u0027s Docs for where its code is and how the game uses it; the Source tab shows the code that builds it.\n\nIn `src/lib/visit/later/_stories`: `Safehouse: the room`, `Shore: the ground`, `Shore: the harbour`, `Shore: the wrecks`, `Shore: the buoy`, `Shore: wreck ahead of station 2`, `Shore: wreck ahead of station 3`, `Shore: wreck ahead of station 4`.'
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
                story: 'Made in `src/lib/visit/later/_stories/LaterStructures.exhibits.ts` (id `safehouse-room`).\n\n**`rng`**: A small seeded generator (mulberry32): the same numbers for the same seed, every visit.\n\n- Where: `src/lib/core/data/rng.ts:2`\n- Used by: `src/lib/engine/effects/light/lightning.ts`, `src/lib/engine/effects/particles/shot-dissolve.ts`, `src/lib/engine/voxels/figures/maw.ts`, `src/lib/engine/voxels/wormhole-cells.ts`, `src/lib/environment/complex/building/building.ts`, `src/lib/kit/face/gaze.ts`\n\n**`buoyCells`**: The buoy as cells of the same lattice.\n\n- Where: `src/lib/visit/later/approach.ts:170`\n- Used by: only this story\n\n**`coverVoxels`**: Something broken just ahead of station `i`, standing out of the sea: what you run past on the causeway.\n\n- Where: `src/lib/visit/later/approach.ts:111`\n- Used by: only this story\n\n**`groundCells`**: What we made to stand on: the causeway (you arrive on the street\u0027s own road).\n\n- Where: `src/lib/visit/later/approach.ts:188`\n- Used by: only this story'
            },
            source: {
                type: 'code',
                code: 'import { rng } from \u0027#lib/core/data/rng\u0027;\nimport { buoyCells } from \u0027#lib/visit/later/approach\u0027;\nimport { coverVoxels } from \u0027#lib/visit/later/approach\u0027;\nimport { groundCells } from \u0027#lib/visit/later/approach\u0027;\nimport { STATIONS } from \u0027#lib/visit/later/approach\u0027;\nimport { wreckCells } from \u0027#lib/visit/later/approach\u0027;\nimport { buildSafehouseVoxels } from \u0027#lib/visit/later/safehouse\u0027;\nimport { SAFEHOUSE_SCALE } from \u0027#lib/visit/later/safehouse\u0027;\nimport { shoreCells } from \u0027#lib/visit/later/shore\u0027;\n\n    voxelsExhibit(\u0027safehouse-room\u0027, \u0027Safehouse: the room\u0027, () => buildSafehouseVoxels(rng(3)), {\n        scale: SAFEHOUSE_SCALE\n    }),\n    cellsExhibit(\u0027shore-ground\u0027, \u0027Shore: the ground\u0027, groundCells),\n    cellsExhibit(\u0027shore-cells\u0027, \u0027Shore: the harbour\u0027, shoreCells),\n    cellsExhibit(\u0027shore-wrecks\u0027, \u0027Shore: the wrecks\u0027, () => wreckCells(rng(5))),\n    cellsExhibit(\u0027shore-buoy\u0027, \u0027Shore: the buoy\u0027, buoyCells),\n    // station 0 has the buoy; the others have a wreck ahead of them\n    ...STATIONS.map((_, i) => i)\n        .filter((i) => i > 0)\n        .map((i) => voxelsExhibit(`shore-cover-${i}`, `Shore: wreck ahead of station ${i + 1}`, () => coverVoxels(i, rng(7))))\n];\n\n// #lib/core/data/rng\nexport const rng = (seed: number) => {\n    let a = seed >>> 0;\n    return () => {\n        a = (a + 0x6d2b79f5) >>> 0;\n        let t = a;\n        t = Math.imul(t ^ (t >>> 15), t | 1);\n        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);\n        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;\n    };\n};\n\n// #lib/visit/later/approach\nexport const buoyCells = (): Cell[] => {\n    const cells = new Cells();\n    for (const v of buoyVoxels())\n        cells.add(\n            v.p[0],\n            v.p[1],\n            v.p[2],\n            0.2,\n            0.9, // the lamp burns amber, as the ways do\n            (v.e ?? 0) > 1 ? Kind.Road : Kind.Rib\n        );\n    return cells.out;\n};',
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
                story: 'Made in `src/lib/visit/later/_stories/LaterStructures.exhibits.ts` (id `shore-ground`).\n\n**`rng`**: A small seeded generator (mulberry32): the same numbers for the same seed, every visit.\n\n- Where: `src/lib/core/data/rng.ts:2`\n- Used by: `src/lib/engine/effects/light/lightning.ts`, `src/lib/engine/effects/particles/shot-dissolve.ts`, `src/lib/engine/voxels/figures/maw.ts`, `src/lib/engine/voxels/wormhole-cells.ts`, `src/lib/environment/complex/building/building.ts`, `src/lib/kit/face/gaze.ts`\n\n**`buoyCells`**: The buoy as cells of the same lattice.\n\n- Where: `src/lib/visit/later/approach.ts:170`\n- Used by: only this story\n\n**`coverVoxels`**: Something broken just ahead of station `i`, standing out of the sea: what you run past on the causeway.\n\n- Where: `src/lib/visit/later/approach.ts:111`\n- Used by: only this story\n\n**`groundCells`**: What we made to stand on: the causeway (you arrive on the street\u0027s own road).\n\n- Where: `src/lib/visit/later/approach.ts:188`\n- Used by: only this story'
            },
            source: {
                type: 'code',
                code: 'import { rng } from \u0027#lib/core/data/rng\u0027;\nimport { buoyCells } from \u0027#lib/visit/later/approach\u0027;\nimport { coverVoxels } from \u0027#lib/visit/later/approach\u0027;\nimport { groundCells } from \u0027#lib/visit/later/approach\u0027;\nimport { STATIONS } from \u0027#lib/visit/later/approach\u0027;\nimport { wreckCells } from \u0027#lib/visit/later/approach\u0027;\nimport { shoreCells } from \u0027#lib/visit/later/shore\u0027;\n\n    cellsExhibit(\u0027shore-ground\u0027, \u0027Shore: the ground\u0027, groundCells),\n    cellsExhibit(\u0027shore-cells\u0027, \u0027Shore: the harbour\u0027, shoreCells),\n    cellsExhibit(\u0027shore-wrecks\u0027, \u0027Shore: the wrecks\u0027, () => wreckCells(rng(5))),\n    cellsExhibit(\u0027shore-buoy\u0027, \u0027Shore: the buoy\u0027, buoyCells),\n    // station 0 has the buoy; the others have a wreck ahead of them\n    ...STATIONS.map((_, i) => i)\n        .filter((i) => i > 0)\n        .map((i) => voxelsExhibit(`shore-cover-${i}`, `Shore: wreck ahead of station ${i + 1}`, () => coverVoxels(i, rng(7))))\n];\n\n// #lib/core/data/rng\nexport const rng = (seed: number) => {\n    let a = seed >>> 0;\n    return () => {\n        a = (a + 0x6d2b79f5) >>> 0;\n        let t = a;\n        t = Math.imul(t ^ (t >>> 15), t | 1);\n        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);\n        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;\n    };\n};\n\n// #lib/visit/later/approach\nexport const buoyCells = (): Cell[] => {\n    const cells = new Cells();\n    for (const v of buoyVoxels())\n        cells.add(\n            v.p[0],\n            v.p[1],\n            v.p[2],\n            0.2,\n            0.9, // the lamp burns amber, as the ways do\n            (v.e ?? 0) > 1 ? Kind.Road : Kind.Rib\n        );\n    return cells.out;\n};',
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
                story: 'Made in `src/lib/visit/later/_stories/LaterStructures.exhibits.ts` (id `shore-cells`).\n\n**`rng`**: A small seeded generator (mulberry32): the same numbers for the same seed, every visit.\n\n- Where: `src/lib/core/data/rng.ts:2`\n- Used by: `src/lib/engine/effects/light/lightning.ts`, `src/lib/engine/effects/particles/shot-dissolve.ts`, `src/lib/engine/voxels/figures/maw.ts`, `src/lib/engine/voxels/wormhole-cells.ts`, `src/lib/environment/complex/building/building.ts`, `src/lib/kit/face/gaze.ts`\n\n**`buoyCells`**: The buoy as cells of the same lattice.\n\n- Where: `src/lib/visit/later/approach.ts:170`\n- Used by: only this story\n\n**`coverVoxels`**: Something broken just ahead of station `i`, standing out of the sea: what you run past on the causeway.\n\n- Where: `src/lib/visit/later/approach.ts:111`\n- Used by: only this story\n\n**`STATIONS`**: The way in to the city: where you stand on the water west of the harbour, nearest last. The first (by the buoy) is in the open; the rest each have broken cover to hide behind. Low down, looking in along the road the city is built on.\n\n- Where: `src/lib/visit/later/approach.ts:19`\n- Used by: only this story'
            },
            source: {
                type: 'code',
                code: 'import { rng } from \u0027#lib/core/data/rng\u0027;\nimport { buoyCells } from \u0027#lib/visit/later/approach\u0027;\nimport { coverVoxels } from \u0027#lib/visit/later/approach\u0027;\nimport { STATIONS } from \u0027#lib/visit/later/approach\u0027;\nimport { wreckCells } from \u0027#lib/visit/later/approach\u0027;\nimport { shoreCells } from \u0027#lib/visit/later/shore\u0027;\n\n    cellsExhibit(\u0027shore-cells\u0027, \u0027Shore: the harbour\u0027, shoreCells),\n    cellsExhibit(\u0027shore-wrecks\u0027, \u0027Shore: the wrecks\u0027, () => wreckCells(rng(5))),\n    cellsExhibit(\u0027shore-buoy\u0027, \u0027Shore: the buoy\u0027, buoyCells),\n    // station 0 has the buoy; the others have a wreck ahead of them\n    ...STATIONS.map((_, i) => i)\n        .filter((i) => i > 0)\n        .map((i) => voxelsExhibit(`shore-cover-${i}`, `Shore: wreck ahead of station ${i + 1}`, () => coverVoxels(i, rng(7))))\n];\n\n// #lib/core/data/rng\nexport const rng = (seed: number) => {\n    let a = seed >>> 0;\n    return () => {\n        a = (a + 0x6d2b79f5) >>> 0;\n        let t = a;\n        t = Math.imul(t ^ (t >>> 15), t | 1);\n        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);\n        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;\n    };\n};\n\n// #lib/visit/later/approach\nexport const buoyCells = (): Cell[] => {\n    const cells = new Cells();\n    for (const v of buoyVoxels())\n        cells.add(\n            v.p[0],\n            v.p[1],\n            v.p[2],\n            0.2,\n            0.9, // the lamp burns amber, as the ways do\n            (v.e ?? 0) > 1 ? Kind.Road : Kind.Rib\n        );\n    return cells.out;\n};',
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
                story: 'Made in `src/lib/visit/later/_stories/LaterStructures.exhibits.ts` (id `shore-wrecks`).\n\n**`rng`**: A small seeded generator (mulberry32): the same numbers for the same seed, every visit.\n\n- Where: `src/lib/core/data/rng.ts:2`\n- Used by: `src/lib/engine/effects/light/lightning.ts`, `src/lib/engine/effects/particles/shot-dissolve.ts`, `src/lib/engine/voxels/figures/maw.ts`, `src/lib/engine/voxels/wormhole-cells.ts`, `src/lib/environment/complex/building/building.ts`, `src/lib/kit/face/gaze.ts`\n\n**`buoyCells`**: The buoy as cells of the same lattice.\n\n- Where: `src/lib/visit/later/approach.ts:170`\n- Used by: only this story\n\n**`coverVoxels`**: Something broken just ahead of station `i`, standing out of the sea: what you run past on the causeway.\n\n- Where: `src/lib/visit/later/approach.ts:111`\n- Used by: only this story\n\n**`STATIONS`**: The way in to the city: where you stand on the water west of the harbour, nearest last. The first (by the buoy) is in the open; the rest each have broken cover to hide behind. Low down, looking in along the road the city is built on.\n\n- Where: `src/lib/visit/later/approach.ts:19`\n- Used by: only this story'
            },
            source: {
                type: 'code',
                code: 'import { rng } from \u0027#lib/core/data/rng\u0027;\nimport { buoyCells } from \u0027#lib/visit/later/approach\u0027;\nimport { coverVoxels } from \u0027#lib/visit/later/approach\u0027;\nimport { STATIONS } from \u0027#lib/visit/later/approach\u0027;\nimport { wreckCells } from \u0027#lib/visit/later/approach\u0027;\n\n    cellsExhibit(\u0027shore-wrecks\u0027, \u0027Shore: the wrecks\u0027, () => wreckCells(rng(5))),\n    cellsExhibit(\u0027shore-buoy\u0027, \u0027Shore: the buoy\u0027, buoyCells),\n    // station 0 has the buoy; the others have a wreck ahead of them\n    ...STATIONS.map((_, i) => i)\n        .filter((i) => i > 0)\n        .map((i) => voxelsExhibit(`shore-cover-${i}`, `Shore: wreck ahead of station ${i + 1}`, () => coverVoxels(i, rng(7))))\n];\n\n// #lib/core/data/rng\nexport const rng = (seed: number) => {\n    let a = seed >>> 0;\n    return () => {\n        a = (a + 0x6d2b79f5) >>> 0;\n        let t = a;\n        t = Math.imul(t ^ (t >>> 15), t | 1);\n        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);\n        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;\n    };\n};\n\n// #lib/visit/later/approach\nexport const buoyCells = (): Cell[] => {\n    const cells = new Cells();\n    for (const v of buoyVoxels())\n        cells.add(\n            v.p[0],\n            v.p[1],\n            v.p[2],\n            0.2,\n            0.9, // the lamp burns amber, as the ways do\n            (v.e ?? 0) > 1 ? Kind.Road : Kind.Rib\n        );\n    return cells.out;\n};',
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
                story: 'Made in `src/lib/visit/later/_stories/LaterStructures.exhibits.ts` (id `shore-buoy`).\n\n**`rng`**: A small seeded generator (mulberry32): the same numbers for the same seed, every visit.\n\n- Where: `src/lib/core/data/rng.ts:2`\n- Used by: `src/lib/engine/effects/light/lightning.ts`, `src/lib/engine/effects/particles/shot-dissolve.ts`, `src/lib/engine/voxels/figures/maw.ts`, `src/lib/engine/voxels/wormhole-cells.ts`, `src/lib/environment/complex/building/building.ts`, `src/lib/kit/face/gaze.ts`\n\n**`buoyCells`**: The buoy as cells of the same lattice.\n\n- Where: `src/lib/visit/later/approach.ts:170`\n- Used by: only this story\n\n**`coverVoxels`**: Something broken just ahead of station `i`, standing out of the sea: what you run past on the causeway.\n\n- Where: `src/lib/visit/later/approach.ts:111`\n- Used by: only this story\n\n**`STATIONS`**: The way in to the city: where you stand on the water west of the harbour, nearest last. The first (by the buoy) is in the open; the rest each have broken cover to hide behind. Low down, looking in along the road the city is built on.\n\n- Where: `src/lib/visit/later/approach.ts:19`\n- Used by: only this story'
            },
            source: {
                type: 'code',
                code: 'import { rng } from \u0027#lib/core/data/rng\u0027;\nimport { buoyCells } from \u0027#lib/visit/later/approach\u0027;\nimport { coverVoxels } from \u0027#lib/visit/later/approach\u0027;\nimport { STATIONS } from \u0027#lib/visit/later/approach\u0027;\n\n    cellsExhibit(\u0027shore-buoy\u0027, \u0027Shore: the buoy\u0027, buoyCells),\n    // station 0 has the buoy; the others have a wreck ahead of them\n    ...STATIONS.map((_, i) => i)\n        .filter((i) => i > 0)\n        .map((i) => voxelsExhibit(`shore-cover-${i}`, `Shore: wreck ahead of station ${i + 1}`, () => coverVoxels(i, rng(7))))\n];\n\n// #lib/core/data/rng\nexport const rng = (seed: number) => {\n    let a = seed >>> 0;\n    return () => {\n        a = (a + 0x6d2b79f5) >>> 0;\n        let t = a;\n        t = Math.imul(t ^ (t >>> 15), t | 1);\n        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);\n        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;\n    };\n};\n\n// #lib/visit/later/approach\nexport const buoyCells = (): Cell[] => {\n    const cells = new Cells();\n    for (const v of buoyVoxels())\n        cells.add(\n            v.p[0],\n            v.p[1],\n            v.p[2],\n            0.2,\n            0.9, // the lamp burns amber, as the ways do\n            (v.e ?? 0) > 1 ? Kind.Road : Kind.Rib\n        );\n    return cells.out;\n};',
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
            description: { story: 'Made in `src/lib/visit/later/_stories/LaterStructures.exhibits.ts` (id `shore-cover-1`).' },
            source: {
                type: 'code',
                code: 'import { rng } from \u0027#lib/core/data/rng\u0027;\nimport { buoyCells } from \u0027#lib/visit/later/approach\u0027;\nimport { coverVoxels } from \u0027#lib/visit/later/approach\u0027;\nimport { groundCells } from \u0027#lib/visit/later/approach\u0027;\nimport { STATIONS } from \u0027#lib/visit/later/approach\u0027;\nimport { wreckCells } from \u0027#lib/visit/later/approach\u0027;\nimport { buildSafehouseVoxels } from \u0027#lib/visit/later/safehouse\u0027;\nimport { SAFEHOUSE_SCALE } from \u0027#lib/visit/later/safehouse\u0027;\nimport { shoreCells } from \u0027#lib/visit/later/shore\u0027;\n\n/** The safehouse and the way to it, one structure at a time. */\n\nexport const laterStructures: readonly Exhibit[] = [\n    voxelsExhibit(\u0027safehouse-room\u0027, \u0027Safehouse: the room\u0027, () => buildSafehouseVoxels(rng(3)), {\n        scale: SAFEHOUSE_SCALE\n    }),\n    cellsExhibit(\u0027shore-ground\u0027, \u0027Shore: the ground\u0027, groundCells),\n    cellsExhibit(\u0027shore-cells\u0027, \u0027Shore: the harbour\u0027, shoreCells),\n    cellsExhibit(\u0027shore-wrecks\u0027, \u0027Shore: the wrecks\u0027, () => wreckCells(rng(5))),\n    cellsExhibit(\u0027shore-buoy\u0027, \u0027Shore: the buoy\u0027, buoyCells),\n    // station 0 has the buoy; the others have a wreck ahead of them\n    ...STATIONS.map((_, i) => i)\n        .filter((i) => i > 0)\n        .map((i) => voxelsExhibit(`shore-cover-${i}`, `Shore: wreck ahead of station ${i + 1}`, () => coverVoxels(i, rng(7))))\n];\n\n// #lib/core/data/rng\nexport const rng = (seed: number) => {\n    let a = seed >>> 0;\n    return () => {\n        a = (a + 0x6d2b79f5) >>> 0;\n        let t = a;\n        t = Math.imul(t ^ (t >>> 15), t | 1);\n        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);\n        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;\n    };\n};\n\n// #lib/visit/later/approach\nexport const buoyCells = (): Cell[] => {\n    const cells = new Cells();\n    for (const v of buoyVoxels())\n        cells.add(\n            v.p[0],\n            v.p[1],\n            v.p[2],\n            0.2,\n            0.9, // the lamp burns amber, as the ways do\n            (v.e ?? 0) > 1 ? Kind.Road : Kind.Rib\n        );\n    return cells.out;\n};',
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
            description: { story: 'Made in `src/lib/visit/later/_stories/LaterStructures.exhibits.ts` (id `shore-cover-2`).' },
            source: {
                type: 'code',
                code: 'import { rng } from \u0027#lib/core/data/rng\u0027;\nimport { buoyCells } from \u0027#lib/visit/later/approach\u0027;\nimport { coverVoxels } from \u0027#lib/visit/later/approach\u0027;\nimport { groundCells } from \u0027#lib/visit/later/approach\u0027;\nimport { STATIONS } from \u0027#lib/visit/later/approach\u0027;\nimport { wreckCells } from \u0027#lib/visit/later/approach\u0027;\nimport { buildSafehouseVoxels } from \u0027#lib/visit/later/safehouse\u0027;\nimport { SAFEHOUSE_SCALE } from \u0027#lib/visit/later/safehouse\u0027;\nimport { shoreCells } from \u0027#lib/visit/later/shore\u0027;\n\n/** The safehouse and the way to it, one structure at a time. */\n\nexport const laterStructures: readonly Exhibit[] = [\n    voxelsExhibit(\u0027safehouse-room\u0027, \u0027Safehouse: the room\u0027, () => buildSafehouseVoxels(rng(3)), {\n        scale: SAFEHOUSE_SCALE\n    }),\n    cellsExhibit(\u0027shore-ground\u0027, \u0027Shore: the ground\u0027, groundCells),\n    cellsExhibit(\u0027shore-cells\u0027, \u0027Shore: the harbour\u0027, shoreCells),\n    cellsExhibit(\u0027shore-wrecks\u0027, \u0027Shore: the wrecks\u0027, () => wreckCells(rng(5))),\n    cellsExhibit(\u0027shore-buoy\u0027, \u0027Shore: the buoy\u0027, buoyCells),\n    // station 0 has the buoy; the others have a wreck ahead of them\n    ...STATIONS.map((_, i) => i)\n        .filter((i) => i > 0)\n        .map((i) => voxelsExhibit(`shore-cover-${i}`, `Shore: wreck ahead of station ${i + 1}`, () => coverVoxels(i, rng(7))))\n];\n\n// #lib/core/data/rng\nexport const rng = (seed: number) => {\n    let a = seed >>> 0;\n    return () => {\n        a = (a + 0x6d2b79f5) >>> 0;\n        let t = a;\n        t = Math.imul(t ^ (t >>> 15), t | 1);\n        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);\n        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;\n    };\n};\n\n// #lib/visit/later/approach\nexport const buoyCells = (): Cell[] => {\n    const cells = new Cells();\n    for (const v of buoyVoxels())\n        cells.add(\n            v.p[0],\n            v.p[1],\n            v.p[2],\n            0.2,\n            0.9, // the lamp burns amber, as the ways do\n            (v.e ?? 0) > 1 ? Kind.Road : Kind.Rib\n        );\n    return cells.out;\n};',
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
            description: { story: 'Made in `src/lib/visit/later/_stories/LaterStructures.exhibits.ts` (id `shore-cover-3`).' },
            source: {
                type: 'code',
                code: 'import { rng } from \u0027#lib/core/data/rng\u0027;\nimport { buoyCells } from \u0027#lib/visit/later/approach\u0027;\nimport { coverVoxels } from \u0027#lib/visit/later/approach\u0027;\nimport { groundCells } from \u0027#lib/visit/later/approach\u0027;\nimport { STATIONS } from \u0027#lib/visit/later/approach\u0027;\nimport { wreckCells } from \u0027#lib/visit/later/approach\u0027;\nimport { buildSafehouseVoxels } from \u0027#lib/visit/later/safehouse\u0027;\nimport { SAFEHOUSE_SCALE } from \u0027#lib/visit/later/safehouse\u0027;\nimport { shoreCells } from \u0027#lib/visit/later/shore\u0027;\n\n/** The safehouse and the way to it, one structure at a time. */\n\nexport const laterStructures: readonly Exhibit[] = [\n    voxelsExhibit(\u0027safehouse-room\u0027, \u0027Safehouse: the room\u0027, () => buildSafehouseVoxels(rng(3)), {\n        scale: SAFEHOUSE_SCALE\n    }),\n    cellsExhibit(\u0027shore-ground\u0027, \u0027Shore: the ground\u0027, groundCells),\n    cellsExhibit(\u0027shore-cells\u0027, \u0027Shore: the harbour\u0027, shoreCells),\n    cellsExhibit(\u0027shore-wrecks\u0027, \u0027Shore: the wrecks\u0027, () => wreckCells(rng(5))),\n    cellsExhibit(\u0027shore-buoy\u0027, \u0027Shore: the buoy\u0027, buoyCells),\n    // station 0 has the buoy; the others have a wreck ahead of them\n    ...STATIONS.map((_, i) => i)\n        .filter((i) => i > 0)\n        .map((i) => voxelsExhibit(`shore-cover-${i}`, `Shore: wreck ahead of station ${i + 1}`, () => coverVoxels(i, rng(7))))\n];\n\n// #lib/core/data/rng\nexport const rng = (seed: number) => {\n    let a = seed >>> 0;\n    return () => {\n        a = (a + 0x6d2b79f5) >>> 0;\n        let t = a;\n        t = Math.imul(t ^ (t >>> 15), t | 1);\n        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);\n        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;\n    };\n};\n\n// #lib/visit/later/approach\nexport const buoyCells = (): Cell[] => {\n    const cells = new Cells();\n    for (const v of buoyVoxels())\n        cells.add(\n            v.p[0],\n            v.p[1],\n            v.p[2],\n            0.2,\n            0.9, // the lamp burns amber, as the ways do\n            (v.e ?? 0) > 1 ? Kind.Road : Kind.Rib\n        );\n    return cells.out;\n};',
                transform: keep
            }
        }
    }}
/>
