<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { controlsOf, showing } from '#lib/_storybook/stage/plinth';
    import StageView from '#lib/_storybook/stage/StageView.svelte';
    import { voxelExhibits } from './Voxels.exhibits';

    /** Show the code as written: Storybook's Svelte source step would otherwise blank it. */
    const keep = (code: string) => code;

    const { Story } = defineMeta({
        title: 'shaders/Voxels',
        component: StageView,
        tags: ['autodocs'],
        parameters: {
            docs: {
                description: {
                    component:
                        'Voxel creatures alone: the lattice\u0027s spires, drifts, tendrils and eyes, and people.\n\nEach shader of this part, seen through the class that draws with it. Open a story\u0027s Docs for where its code is and how the game uses it; the Source tab shows the code that builds it.\n\nIn `src/lib/engine/voxels/_stories`: `lattice`, `town`.'
                }
            }
        },
        args: { gameRig: false, whole: true }
    });
</script>

<Story
    name="lattice"
    args={showing(voxelExhibits, 'spire')}
    argTypes={controlsOf(voxelExhibits, 'spire')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/voxels/_stories/Voxels.exhibits.ts` (id `spire`).\n\n**`eye`**: An eye of the Watcher\u0027s, flat to the way it looks: a ring of iris round a black slit. The skin turns its slit toward whoever looks, so the angle it faces (as a part of a turn) rides in the cells\u0027 `seed`.\n\n- Where: `src/lib/engine/voxels/lattice/lattice.ts:276`\n- Used by: `src/lib/visit/city/metropolis/skyline/spires.ts`\n\n**`floating`**: A mass adrift above nothing: a flattened hollow shell that tapers to a drip below, with a gap under it. Held up by nothing, as in a space that need not be real.\n\n- Where: `src/lib/engine/voxels/lattice/lattice.ts:154`\n- Used by: `src/lib/environment/complex/district/surroundings.ts`, `src/lib/visit/city/metropolis/skyline/spires.ts`\n\n**`spire`**: A woven spire: a hollow tower that narrows as it climbs but never closes, woven from ribs that wind round it, swelling and wandering in a slow S. Taller than the camera can see.\n\n- Where: `src/lib/engine/voxels/lattice/lattice.ts:106`\n- Used by: `src/lib/environment/complex/district/surroundings.ts`, `src/lib/visit/city/metropolis/skyline/spires.ts`\n\n**`tendril`**: A strand that leaves one structure and reaches for another, thinning to its tip.\n\n- Where: `src/lib/engine/voxels/lattice/lattice.ts:205`\n- Used by: `src/lib/environment/complex/district/surroundings.ts`, `src/lib/visit/city/metropolis/skyline/spires.ts`, `src/lib/visit/street/buildings/furniture.ts`, `src/lib/visit/street/buildings/side-alleys.ts`, `src/lib/visit/street/fx/lash.ts`, `src/lib/visit/street/plunge/duck.ts`'
            },
            source: {
                type: 'code',
                code: 'import { eye } from \u0027#lib/engine/voxels/lattice/lattice\u0027;\nimport { floating } from \u0027#lib/engine/voxels/lattice/lattice\u0027;\nimport { spire } from \u0027#lib/engine/voxels/lattice/lattice\u0027;\nimport { tendril } from \u0027#lib/engine/voxels/lattice/lattice\u0027;\nimport { dressed } from \u0027#lib/engine/voxels/figures/person\u0027;\n\n        \u0027spire\u0027,\n        \u0027Spire\u0027,\n        (v) =>\n            spire({\n                x: 0,\n                z: 0,\n                height: num(v, \u0027height\u0027),\n                radius: num(v, \u0027radius\u0027),\n                ribs: num(v, \u0027ribs\u0027),\n                twist: num(v, \u0027twist\u0027),\n                bend: num(v, \u0027bend\u0027),\n                lean: [num(v, \u0027leanX\u0027), num(v, \u0027leanZ\u0027)],\n                bulges: { count: num(v, \u0027bulges\u0027), amount: num(v, \u0027bulge\u0027) },\n                core: num(v, \u0027core\u0027) || undefined,\n                seed: num(v, \u0027seed\u0027)\n            }),\n        spireControls,\n        36,\n        \u0027spire\u0027\n    ),\n    lattice(\n        \u0027drift\u0027,\n        \u0027Floating mass\u0027,\n        (v) =>\n            floating({\n                x: 0,\n                y: num(v, \u0027y\u0027),\n                z: 0,\n                radius: num(v, \u0027radius\u0027),\n                seed: num(v, \u0027seed\u0027)\n            }),\n        driftControls,\n        18,\n        \u0027floating\u0027\n    ),\n    lattice(\n        \u0027tendril\u0027,\n        \u0027Tendril\u0027,\n        (v) =>\n            tendril({\n                from: [0, 0, 0],\n                to: [num(v, \u0027toX\u0027), num(v, \u0027toY\u0027), 0],\n                sag: num(v, \u0027sag\u0027),\n                thickness: num(v, \u0027thickness\u0027),\n                seed: num(v, \u0027seed\u0027),\n                detail: {\n                    root: num(v, \u0027root\u0027),\n                    sinew: num(v, \u0027sinew\u0027),\n                    barbs: num(v, \u0027barbs\u0027),\n                    pits: num(v, \u0027pits\u0027),\n                    hook: Boolean(v.hook)\n                }\n            }),\n        tendrilControls,\n        12,\n        \u0027tendril\u0027\n    ),\n    lattice(\n        \u0027lattice-eye\u0027,\n        \u0027Lattice eye\u0027,\n        (v) => {\n            const turn = (num(v, \u0027toward\u0027) * Math.PI) / 180;\n            return eye({ at: [0, num(v, \u0027y\u0027), 0], toward: [Math.sin(turn), Math.cos(turn)] });\n        },\n        eyeControls,\n        12,\n        \u0027eye\u0027\n    ),\n    people(\u0027people-wears\u0027, \u0027People: what they wear\u0027, \u0027stand\u0027, WEARING),\n    people(\u0027people-heads\u0027, \u0027People: heads\u0027, \u0027stand\u0027, HEADS),\n    people(\u0027people-carrying\u0027, \u0027People: what they carry\u0027, \u0027stand\u0027, CARRYING),\n    ...POSES.map((pose) => people(`people-${pose}`, `People: ${pose}`, pose, [dressed(2), dressed(9, { head: \u0027hood\u0027 })]))\n];\n\n// #lib/engine/voxels/lattice/lattice\nexport const eye = ({ at, toward }: EyeShape): Cell[] => {\n    const cells = new Cells();\n    const length = Math.hypot(...toward) || 1;\n    const [nx, nz] = [toward[0] / length, toward[1] / length];\n    const facing = (Math.atan2(nz, nx) / (Math.PI * 2) + 0.5) % 1;\n    const [tx, tz] = [-nz, nx];\n    for (let i = -EYE.half; i \u003c= EYE.half; i++)\n        for (let j = -EYE.half; j \u003c= EYE.half; j++) {\n            const d = Math.hypot(i, j);\n            const slit = i === 0 && Math.abs(j) \u003c= EYE.slit;\n            if (!slit && (d \u003c EYE.iris[0] || d > EYE.iris[1])) continue;\n            cells.add(at[0] + tx * i * CELL, at[1] + j * CELL, at[2] + tz * i * CELL, slit ? 1 : 0, facing, Kind.Eye);\n        }\n    return cells.out;\n};\n\n// #lib/engine/voxels/lattice/lattice\nexport const floating = (shape: FloatShape): Cell[] => {\n    const { x, y, z, radius, seed } = shape;\n    const cells = new Cells();\n    const reach = Math.ceil(radius / CELL) + 1;\n    const depth = radius * 0.7;\n    for (let i = -reach; i \u003c= reach; i++)\n        for (let j = -reach; j \u003c= reach; j++)\n            for (let k = -Math.ceil(depth / CELL) - 6; k \u003c= Math.ceil((radius * 0.35) / CELL); k++) {\n                const [px, py, pz] = [i * CELL, k * CELL, j * CELL];\n                // wider above, drawn in to a point below\n                const below = Math.max(0, -py) / depth;\n                const flat = Math.hypot(px, pz) / (radius * (1 - below * 0.92));\n                const dome = Math.abs(py) / (py >= 0 ? radius * 0.35 : depth);\n                const d = Math.hypot(flat, dome * 0.8);\n                if (d > 1 || d \u003c 1 - 1.6 * (CELL / radius)) continue;\n                cells.add(x + px, y + py, z + pz, 0.5 + py / (4 * radius), seed, Kind.Float);\n            }\n    return cells.out;\n};',
                transform: keep
            }
        }
    }}
/>
<Story
    name="town"
    args={showing(voxelExhibits, 'people-stand')}
    argTypes={controlsOf(voxelExhibits, 'people-stand')}
    parameters={{
        docs: {
            description: { story: 'Made in `src/lib/engine/voxels/_stories/Voxels.exhibits.ts` (id `people-stand`).' },
            source: {
                type: 'code',
                code: '    classOf.select(\u0027pose\u0027, pose, [\u0027stand\u0027, \u0027umbrella\u0027, \u0027sit\u0027, \u0027work\u0027, \u0027play\u0027, \u0027strap\u0027, \u0027phone\u0027], \u0027How each stands, sits or holds.\u0027, {\n        on: \u0027Person.pose\u0027\n    }),\n    classOf.number(\u0027seat\u0027, 8, [2, 14, 1], \u0027For sitting: how many cubes high their hips are on the seat.\u0027, {\n        on: \u0027Person.seat\u0027\n    }),\n    classOf.number(\u0027height\u0027, 1, [0.6, 1.5], \u0027How tall, against the shown (times Look.height).\u0027, {\n        on: \u0027Look.height\u0027\n    }),\n    classOf.select(\u0027head\u0027, AS_SHOWN, [AS_SHOWN, ...HEAD_OF], \u0027Hair, hood or cap.\u0027, {\n        on: \u0027Look.head\u0027\n    }),\n    classOf.select(\u0027carries\u0027, AS_SHOWN, CARRIES, \u0027What they carry.\u0027, { on: \u0027Look.carries\u0027 }),\n    classOf.select(\u0027umbrella\u0027, AS_SHOWN, YES_NO, \u0027Under an umbrella.\u0027, { on: \u0027Look.umbrella\u0027 }),\n    classOf.select(\u0027lit\u0027, AS_SHOWN, YES_NO, \u0027A strip of light down the front of the coat.\u0027, {\n        on: \u0027Look.lit\u0027\n    }),\n    showcase.number(\u0027spacing\u0027, 3, [1, 8], \u0027How far apart the row of people stands (not on the class).\u0027, {})\n];',
                transform: keep
            }
        }
    }}
/>
