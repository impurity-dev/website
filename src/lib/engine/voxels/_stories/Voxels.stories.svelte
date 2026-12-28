<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { controlsOf, showing } from '#lib/_storybook/stage/plinth';
    import StageView from '#lib/_storybook/stage/StageView.svelte';
    import { voxelExhibits } from './Voxels.exhibits';

    /** Show the code as written: Storybook's Svelte source step would otherwise blank it. */
    const keep = (code: string) => code;

    const { Story } = defineMeta({
        title: 'exhibits/Voxels',
        component: StageView,
        tags: ['autodocs'],
        parameters: {
            docs: {
                description: {
                    component:
                        'Voxel creatures alone: the lattice\u0027s spires, drifts, tendrils and eyes, and people.\n\n14 stories, each one thing alone. Open a story\u0027s Docs for where its code is and how the game uses it; the Source tab shows the code that builds it.\n\nIn `src/lib/engine/voxels/_stories`: `Spire`, `Floating mass`, `Tendril`, `Lattice eye`, `People: what they wear`, `People: heads`, `People: what they carry`, `People: stand`, `People: umbrella`, `People: sit`, `People: work`, `People: play`, `People: strap`, `People: phone`.'
                }
            }
        },
        args: { gameRig: false, whole: true }
    });
</script>

<Story
    name="Spire"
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
    name="Floating mass"
    args={showing(voxelExhibits, 'drift')}
    argTypes={controlsOf(voxelExhibits, 'drift')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/voxels/_stories/Voxels.exhibits.ts` (id `drift`).\n\n**`eye`**: An eye of the Watcher\u0027s, flat to the way it looks: a ring of iris round a black slit. The skin turns its slit toward whoever looks, so the angle it faces (as a part of a turn) rides in the cells\u0027 `seed`.\n\n- Where: `src/lib/engine/voxels/lattice/lattice.ts:276`\n- Used by: `src/lib/visit/city/metropolis/skyline/spires.ts`\n\n**`floating`**: A mass adrift above nothing: a flattened hollow shell that tapers to a drip below, with a gap under it. Held up by nothing, as in a space that need not be real.\n\n- Where: `src/lib/engine/voxels/lattice/lattice.ts:154`\n- Used by: `src/lib/environment/complex/district/surroundings.ts`, `src/lib/visit/city/metropolis/skyline/spires.ts`\n\n**`tendril`**: A strand that leaves one structure and reaches for another, thinning to its tip.\n\n- Where: `src/lib/engine/voxels/lattice/lattice.ts:205`\n- Used by: `src/lib/environment/complex/district/surroundings.ts`, `src/lib/visit/city/metropolis/skyline/spires.ts`, `src/lib/visit/street/buildings/furniture.ts`, `src/lib/visit/street/buildings/side-alleys.ts`, `src/lib/visit/street/fx/lash.ts`, `src/lib/visit/street/plunge/duck.ts`\n\n**`dressed`**: A usual look, with whatever is said of it.\n\n- Where: `src/lib/engine/voxels/figures/person.ts:30`\n- Used by: `src/lib/visit/arcade/cabinets/karts.ts`, `src/lib/visit/arcade/room/interior-people.ts`, `src/lib/visit/street/crew/crew.ts`, `src/lib/visit/street/folk/passengers.ts`, `src/lib/visit/street/folk/people.ts`'
            },
            source: {
                type: 'code',
                code: 'import { eye } from \u0027#lib/engine/voxels/lattice/lattice\u0027;\nimport { floating } from \u0027#lib/engine/voxels/lattice/lattice\u0027;\nimport { tendril } from \u0027#lib/engine/voxels/lattice/lattice\u0027;\nimport { dressed } from \u0027#lib/engine/voxels/figures/person\u0027;\n\n        \u0027drift\u0027,\n        \u0027Floating mass\u0027,\n        (v) =>\n            floating({\n                x: 0,\n                y: num(v, \u0027y\u0027),\n                z: 0,\n                radius: num(v, \u0027radius\u0027),\n                seed: num(v, \u0027seed\u0027)\n            }),\n        driftControls,\n        18,\n        \u0027floating\u0027\n    ),\n    lattice(\n        \u0027tendril\u0027,\n        \u0027Tendril\u0027,\n        (v) =>\n            tendril({\n                from: [0, 0, 0],\n                to: [num(v, \u0027toX\u0027), num(v, \u0027toY\u0027), 0],\n                sag: num(v, \u0027sag\u0027),\n                thickness: num(v, \u0027thickness\u0027),\n                seed: num(v, \u0027seed\u0027),\n                detail: {\n                    root: num(v, \u0027root\u0027),\n                    sinew: num(v, \u0027sinew\u0027),\n                    barbs: num(v, \u0027barbs\u0027),\n                    pits: num(v, \u0027pits\u0027),\n                    hook: Boolean(v.hook)\n                }\n            }),\n        tendrilControls,\n        12,\n        \u0027tendril\u0027\n    ),\n    lattice(\n        \u0027lattice-eye\u0027,\n        \u0027Lattice eye\u0027,\n        (v) => {\n            const turn = (num(v, \u0027toward\u0027) * Math.PI) / 180;\n            return eye({ at: [0, num(v, \u0027y\u0027), 0], toward: [Math.sin(turn), Math.cos(turn)] });\n        },\n        eyeControls,\n        12,\n        \u0027eye\u0027\n    ),\n    people(\u0027people-wears\u0027, \u0027People: what they wear\u0027, \u0027stand\u0027, WEARING),\n    people(\u0027people-heads\u0027, \u0027People: heads\u0027, \u0027stand\u0027, HEADS),\n    people(\u0027people-carrying\u0027, \u0027People: what they carry\u0027, \u0027stand\u0027, CARRYING),\n    ...POSES.map((pose) => people(`people-${pose}`, `People: ${pose}`, pose, [dressed(2), dressed(9, { head: \u0027hood\u0027 })]))\n];\n\n// #lib/engine/voxels/lattice/lattice\nexport const eye = ({ at, toward }: EyeShape): Cell[] => {\n    const cells = new Cells();\n    const length = Math.hypot(...toward) || 1;\n    const [nx, nz] = [toward[0] / length, toward[1] / length];\n    const facing = (Math.atan2(nz, nx) / (Math.PI * 2) + 0.5) % 1;\n    const [tx, tz] = [-nz, nx];\n    for (let i = -EYE.half; i \u003c= EYE.half; i++)\n        for (let j = -EYE.half; j \u003c= EYE.half; j++) {\n            const d = Math.hypot(i, j);\n            const slit = i === 0 && Math.abs(j) \u003c= EYE.slit;\n            if (!slit && (d \u003c EYE.iris[0] || d > EYE.iris[1])) continue;\n            cells.add(at[0] + tx * i * CELL, at[1] + j * CELL, at[2] + tz * i * CELL, slit ? 1 : 0, facing, Kind.Eye);\n        }\n    return cells.out;\n};\n\n// #lib/engine/voxels/lattice/lattice\nexport const floating = (shape: FloatShape): Cell[] => {\n    const { x, y, z, radius, seed } = shape;\n    const cells = new Cells();\n    const reach = Math.ceil(radius / CELL) + 1;\n    const depth = radius * 0.7;\n    for (let i = -reach; i \u003c= reach; i++)\n        for (let j = -reach; j \u003c= reach; j++)\n            for (let k = -Math.ceil(depth / CELL) - 6; k \u003c= Math.ceil((radius * 0.35) / CELL); k++) {\n                const [px, py, pz] = [i * CELL, k * CELL, j * CELL];\n                // wider above, drawn in to a point below\n                const below = Math.max(0, -py) / depth;\n                const flat = Math.hypot(px, pz) / (radius * (1 - below * 0.92));\n                const dome = Math.abs(py) / (py >= 0 ? radius * 0.35 : depth);\n                const d = Math.hypot(flat, dome * 0.8);\n                if (d > 1 || d \u003c 1 - 1.6 * (CELL / radius)) continue;\n                cells.add(x + px, y + py, z + pz, 0.5 + py / (4 * radius), seed, Kind.Float);\n            }\n    return cells.out;\n};',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Tendril"
    args={showing(voxelExhibits, 'tendril')}
    argTypes={controlsOf(voxelExhibits, 'tendril')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/voxels/_stories/Voxels.exhibits.ts` (id `tendril`).\n\n**`eye`**: An eye of the Watcher\u0027s, flat to the way it looks: a ring of iris round a black slit. The skin turns its slit toward whoever looks, so the angle it faces (as a part of a turn) rides in the cells\u0027 `seed`.\n\n- Where: `src/lib/engine/voxels/lattice/lattice.ts:276`\n- Used by: `src/lib/visit/city/metropolis/skyline/spires.ts`\n\n**`tendril`**: A strand that leaves one structure and reaches for another, thinning to its tip.\n\n- Where: `src/lib/engine/voxels/lattice/lattice.ts:205`\n- Used by: `src/lib/environment/complex/district/surroundings.ts`, `src/lib/visit/city/metropolis/skyline/spires.ts`, `src/lib/visit/street/buildings/furniture.ts`, `src/lib/visit/street/buildings/side-alleys.ts`, `src/lib/visit/street/fx/lash.ts`, `src/lib/visit/street/plunge/duck.ts`\n\n**`dressed`**: A usual look, with whatever is said of it.\n\n- Where: `src/lib/engine/voxels/figures/person.ts:30`\n- Used by: `src/lib/visit/arcade/cabinets/karts.ts`, `src/lib/visit/arcade/room/interior-people.ts`, `src/lib/visit/street/crew/crew.ts`, `src/lib/visit/street/folk/passengers.ts`, `src/lib/visit/street/folk/people.ts`'
            },
            source: {
                type: 'code',
                code: 'import { eye } from \u0027#lib/engine/voxels/lattice/lattice\u0027;\nimport { tendril } from \u0027#lib/engine/voxels/lattice/lattice\u0027;\nimport { dressed } from \u0027#lib/engine/voxels/figures/person\u0027;\n\n        \u0027tendril\u0027,\n        \u0027Tendril\u0027,\n        (v) =>\n            tendril({\n                from: [0, 0, 0],\n                to: [num(v, \u0027toX\u0027), num(v, \u0027toY\u0027), 0],\n                sag: num(v, \u0027sag\u0027),\n                thickness: num(v, \u0027thickness\u0027),\n                seed: num(v, \u0027seed\u0027),\n                detail: {\n                    root: num(v, \u0027root\u0027),\n                    sinew: num(v, \u0027sinew\u0027),\n                    barbs: num(v, \u0027barbs\u0027),\n                    pits: num(v, \u0027pits\u0027),\n                    hook: Boolean(v.hook)\n                }\n            }),\n        tendrilControls,\n        12,\n        \u0027tendril\u0027\n    ),\n    lattice(\n        \u0027lattice-eye\u0027,\n        \u0027Lattice eye\u0027,\n        (v) => {\n            const turn = (num(v, \u0027toward\u0027) * Math.PI) / 180;\n            return eye({ at: [0, num(v, \u0027y\u0027), 0], toward: [Math.sin(turn), Math.cos(turn)] });\n        },\n        eyeControls,\n        12,\n        \u0027eye\u0027\n    ),\n    people(\u0027people-wears\u0027, \u0027People: what they wear\u0027, \u0027stand\u0027, WEARING),\n    people(\u0027people-heads\u0027, \u0027People: heads\u0027, \u0027stand\u0027, HEADS),\n    people(\u0027people-carrying\u0027, \u0027People: what they carry\u0027, \u0027stand\u0027, CARRYING),\n    ...POSES.map((pose) => people(`people-${pose}`, `People: ${pose}`, pose, [dressed(2), dressed(9, { head: \u0027hood\u0027 })]))\n];\n\n// #lib/engine/voxels/lattice/lattice\nexport const eye = ({ at, toward }: EyeShape): Cell[] => {\n    const cells = new Cells();\n    const length = Math.hypot(...toward) || 1;\n    const [nx, nz] = [toward[0] / length, toward[1] / length];\n    const facing = (Math.atan2(nz, nx) / (Math.PI * 2) + 0.5) % 1;\n    const [tx, tz] = [-nz, nx];\n    for (let i = -EYE.half; i \u003c= EYE.half; i++)\n        for (let j = -EYE.half; j \u003c= EYE.half; j++) {\n            const d = Math.hypot(i, j);\n            const slit = i === 0 && Math.abs(j) \u003c= EYE.slit;\n            if (!slit && (d \u003c EYE.iris[0] || d > EYE.iris[1])) continue;\n            cells.add(at[0] + tx * i * CELL, at[1] + j * CELL, at[2] + tz * i * CELL, slit ? 1 : 0, facing, Kind.Eye);\n        }\n    return cells.out;\n};\n\n// #lib/engine/voxels/lattice/lattice\nexport const tendril = (shape: TendrilShape): Cell[] => {\n    const { from, to, seed } = shape;\n    const sag = shape.sag ?? 0;\n    const detail = shape.detail ?? {};\n    const cells = new Cells();\n    const length = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);\n    const steps = Math.ceil(length / (CELL * 0.7));\n    const dx = to[2] - from[2];\n    const dz = from[0] - to[0];\n    const norm = Math.hypot(dx, dz) || 1;\n    // the unit sideways, and the unit along the ground\n    const [sx, sz] = [dx / norm, dz / norm];\n    const [fx, fz] = [-sz, sx];\n    const pitEvery = detail.pits ?? 0;\n    const barbEvery = detail.barbs ? Math.max(2, Math.floor(steps / detail.barbs)) : 0;\n    const strands = Math.min(2, detail.sinew ?? 0);\n    for (let i = 0; i \u003c= steps; i++) {\n        const t = i / steps;\n        let x = from[0] + (to[0] - from[0]) * t;\n        let z = from[2] + (to[2] - from[2]) * t;\n        // a slow sideways meander, so it reads as grown rather than drawn\n        const meander = Math.sin(t * Math.PI * 3 + seed * 6.28) * CELL * 1.6 * Math.sin(t * Math.PI);\n        let y = from[1] + (to[1] - from[1]) * t - sag * Math.sin(t * Math.PI);\n        if (detail.hook && t > HOOK_FROM) {\n            const u = (t - HOOK_FROM) / (1 - HOOK_FROM);\n            y -= CELL * HOOK_DROP * u * u;\n            x -= fx * CELL * HOOK_BACK * Math.sin(u * Math.PI * 0.5) * u;\n            z -= fz * CELL * HOOK_BACK * Math.sin(u * Math.PI * 0.5) * u;\n        }\n        const wide = Math.round((shape.thickness ?? 0) * (1 - t) + (detail.root ?? 0) * Math.pow(1 - t, 3));\n        const pit = pitEvery > 0 && i % pitEvery === 0 && wide > 0;\n        const cx = x + sx * meander;\n        const cz = z + sz * meander;\n        for (let a = -wide; a \u003c= wide; a++)\n            for (let b = -wide; b \u003c= wide; b++) {\n                // a pit takes the skin on the top and flanks, not the core\n                if (pit && Math.max(Math.abs(a), Math.abs(b)) === wide && b >= 0) continue;\n                cells.add(cx + a * CELL * sx, y + b * CELL, cz + a * CELL * sz, t, seed, Kind.Tendril);\n            }\n        // sinew: strands wind round the main one, and let go of it two fifths of the way along\n        if (t \u003c 0.4)\n            for (let k = 0; k \u003c strands; k++) {\n                const turn = t * Math.PI * 7 + (k * Math.PI * 2) / strands + seed * 6.28;\n                const reach = (wide + 1.5) * CELL;\n                cells.add(cx + Math.cos(turn) * reach * sx, y + Math.sin(turn) * reach, cz + Math.cos(turn) * reach * sz, t, seed, Kind.Tendril);\n            }\n        // barbs: a spur down and back from the underside, longer near the root\n        if (barbEvery > 0 && i > 0 && i \u003c steps && i % barbEvery === 0) {\n            const len = Math.max(1, Math.round((1 - t) * 3));\n            const side = (i / barbEvery) % 2 ? 1 : -1;\n            for (let k = 1; k \u003c= len; k++) cells.add(cx + (sx * side - fx) * k * CELL * 0.5, y - (wide + k) * CELL, cz + (sz * side - fz) * k * CELL * 0.5, t, seed, Kind.Tendril);\n        }\n    }\n    return cells.out;\n};',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Lattice eye"
    args={showing(voxelExhibits, 'lattice-eye')}
    argTypes={controlsOf(voxelExhibits, 'lattice-eye')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/voxels/_stories/Voxels.exhibits.ts` (id `lattice-eye`).\n\n**`eye`**: An eye of the Watcher\u0027s, flat to the way it looks: a ring of iris round a black slit. The skin turns its slit toward whoever looks, so the angle it faces (as a part of a turn) rides in the cells\u0027 `seed`.\n\n- Where: `src/lib/engine/voxels/lattice/lattice.ts:276`\n- Used by: `src/lib/visit/city/metropolis/skyline/spires.ts`\n\n**`dressed`**: A usual look, with whatever is said of it.\n\n- Where: `src/lib/engine/voxels/figures/person.ts:30`\n- Used by: `src/lib/visit/arcade/cabinets/karts.ts`, `src/lib/visit/arcade/room/interior-people.ts`, `src/lib/visit/street/crew/crew.ts`, `src/lib/visit/street/folk/passengers.ts`, `src/lib/visit/street/folk/people.ts`'
            },
            source: {
                type: 'code',
                code: 'import { eye } from \u0027#lib/engine/voxels/lattice/lattice\u0027;\nimport { dressed } from \u0027#lib/engine/voxels/figures/person\u0027;\n\n        \u0027lattice-eye\u0027,\n        \u0027Lattice eye\u0027,\n        (v) => {\n            const turn = (num(v, \u0027toward\u0027) * Math.PI) / 180;\n            return eye({ at: [0, num(v, \u0027y\u0027), 0], toward: [Math.sin(turn), Math.cos(turn)] });\n        },\n        eyeControls,\n        12,\n        \u0027eye\u0027\n    ),\n    people(\u0027people-wears\u0027, \u0027People: what they wear\u0027, \u0027stand\u0027, WEARING),\n    people(\u0027people-heads\u0027, \u0027People: heads\u0027, \u0027stand\u0027, HEADS),\n    people(\u0027people-carrying\u0027, \u0027People: what they carry\u0027, \u0027stand\u0027, CARRYING),\n    ...POSES.map((pose) => people(`people-${pose}`, `People: ${pose}`, pose, [dressed(2), dressed(9, { head: \u0027hood\u0027 })]))\n];\n\n// #lib/engine/voxels/lattice/lattice\nexport const eye = ({ at, toward }: EyeShape): Cell[] => {\n    const cells = new Cells();\n    const length = Math.hypot(...toward) || 1;\n    const [nx, nz] = [toward[0] / length, toward[1] / length];\n    const facing = (Math.atan2(nz, nx) / (Math.PI * 2) + 0.5) % 1;\n    const [tx, tz] = [-nz, nx];\n    for (let i = -EYE.half; i \u003c= EYE.half; i++)\n        for (let j = -EYE.half; j \u003c= EYE.half; j++) {\n            const d = Math.hypot(i, j);\n            const slit = i === 0 && Math.abs(j) \u003c= EYE.slit;\n            if (!slit && (d \u003c EYE.iris[0] || d > EYE.iris[1])) continue;\n            cells.add(at[0] + tx * i * CELL, at[1] + j * CELL, at[2] + tz * i * CELL, slit ? 1 : 0, facing, Kind.Eye);\n        }\n    return cells.out;\n};\n\n// #lib/engine/voxels/figures/person\nexport const dressed = (seed: number, dress: Partial\u003cOmit\u003cLook, \u0027seed\u0027>> = {}): Look => ({\n    seed,\n    height: 1,\n    head: \u0027hair\u0027,\n    umbrella: false,\n    lit: false,\n    ...dress\n});',
                transform: keep
            }
        }
    }}
/>
<Story
    name="People: what they wear"
    args={showing(voxelExhibits, 'people-wears')}
    argTypes={controlsOf(voxelExhibits, 'people-wears')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/voxels/_stories/Voxels.exhibits.ts` (id `people-wears`).\n\n**`dressed`**: A usual look, with whatever is said of it.\n\n- Where: `src/lib/engine/voxels/figures/person.ts:30`\n- Used by: `src/lib/visit/arcade/cabinets/karts.ts`, `src/lib/visit/arcade/room/interior-people.ts`, `src/lib/visit/street/crew/crew.ts`, `src/lib/visit/street/folk/passengers.ts`, `src/lib/visit/street/folk/people.ts`'
            },
            source: {
                type: 'code',
                code: 'import { dressed } from \u0027#lib/engine/voxels/figures/person\u0027;\n\n    people(\u0027people-wears\u0027, \u0027People: what they wear\u0027, \u0027stand\u0027, WEARING),\n    people(\u0027people-heads\u0027, \u0027People: heads\u0027, \u0027stand\u0027, HEADS),\n    people(\u0027people-carrying\u0027, \u0027People: what they carry\u0027, \u0027stand\u0027, CARRYING),\n    ...POSES.map((pose) => people(`people-${pose}`, `People: ${pose}`, pose, [dressed(2), dressed(9, { head: \u0027hood\u0027 })]))\n];\n\n// #lib/engine/voxels/figures/person\nexport const dressed = (seed: number, dress: Partial\u003cOmit\u003cLook, \u0027seed\u0027>> = {}): Look => ({\n    seed,\n    height: 1,\n    head: \u0027hair\u0027,\n    umbrella: false,\n    lit: false,\n    ...dress\n});',
                transform: keep
            }
        }
    }}
/>
<Story
    name="People: heads"
    args={showing(voxelExhibits, 'people-heads')}
    argTypes={controlsOf(voxelExhibits, 'people-heads')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/voxels/_stories/Voxels.exhibits.ts` (id `people-heads`).\n\n**`dressed`**: A usual look, with whatever is said of it.\n\n- Where: `src/lib/engine/voxels/figures/person.ts:30`\n- Used by: `src/lib/visit/arcade/cabinets/karts.ts`, `src/lib/visit/arcade/room/interior-people.ts`, `src/lib/visit/street/crew/crew.ts`, `src/lib/visit/street/folk/passengers.ts`, `src/lib/visit/street/folk/people.ts`'
            },
            source: {
                type: 'code',
                code: 'import { dressed } from \u0027#lib/engine/voxels/figures/person\u0027;\n\n    people(\u0027people-heads\u0027, \u0027People: heads\u0027, \u0027stand\u0027, HEADS),\n    people(\u0027people-carrying\u0027, \u0027People: what they carry\u0027, \u0027stand\u0027, CARRYING),\n    ...POSES.map((pose) => people(`people-${pose}`, `People: ${pose}`, pose, [dressed(2), dressed(9, { head: \u0027hood\u0027 })]))\n];\n\n// #lib/engine/voxels/figures/person\nexport const dressed = (seed: number, dress: Partial\u003cOmit\u003cLook, \u0027seed\u0027>> = {}): Look => ({\n    seed,\n    height: 1,\n    head: \u0027hair\u0027,\n    umbrella: false,\n    lit: false,\n    ...dress\n});',
                transform: keep
            }
        }
    }}
/>
<Story
    name="People: what they carry"
    args={showing(voxelExhibits, 'people-carrying')}
    argTypes={controlsOf(voxelExhibits, 'people-carrying')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/voxels/_stories/Voxels.exhibits.ts` (id `people-carrying`).\n\n**`dressed`**: A usual look, with whatever is said of it.\n\n- Where: `src/lib/engine/voxels/figures/person.ts:30`\n- Used by: `src/lib/visit/arcade/cabinets/karts.ts`, `src/lib/visit/arcade/room/interior-people.ts`, `src/lib/visit/street/crew/crew.ts`, `src/lib/visit/street/folk/passengers.ts`, `src/lib/visit/street/folk/people.ts`'
            },
            source: {
                type: 'code',
                code: 'import { dressed } from \u0027#lib/engine/voxels/figures/person\u0027;\n\n    people(\u0027people-carrying\u0027, \u0027People: what they carry\u0027, \u0027stand\u0027, CARRYING),\n    ...POSES.map((pose) => people(`people-${pose}`, `People: ${pose}`, pose, [dressed(2), dressed(9, { head: \u0027hood\u0027 })]))\n];\n\n// #lib/engine/voxels/figures/person\nexport const dressed = (seed: number, dress: Partial\u003cOmit\u003cLook, \u0027seed\u0027>> = {}): Look => ({\n    seed,\n    height: 1,\n    head: \u0027hair\u0027,\n    umbrella: false,\n    lit: false,\n    ...dress\n});',
                transform: keep
            }
        }
    }}
/>
<Story
    name="People: stand"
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
<Story
    name="People: umbrella"
    args={showing(voxelExhibits, 'people-umbrella')}
    argTypes={controlsOf(voxelExhibits, 'people-umbrella')}
    parameters={{
        docs: {
            description: { story: 'Made in `src/lib/engine/voxels/_stories/Voxels.exhibits.ts` (id `people-umbrella`).' },
            source: {
                type: 'code',
                code: '    classOf.select(\u0027pose\u0027, pose, [\u0027stand\u0027, \u0027umbrella\u0027, \u0027sit\u0027, \u0027work\u0027, \u0027play\u0027, \u0027strap\u0027, \u0027phone\u0027], \u0027How each stands, sits or holds.\u0027, {\n        on: \u0027Person.pose\u0027\n    }),\n    classOf.number(\u0027seat\u0027, 8, [2, 14, 1], \u0027For sitting: how many cubes high their hips are on the seat.\u0027, {\n        on: \u0027Person.seat\u0027\n    }),\n    classOf.number(\u0027height\u0027, 1, [0.6, 1.5], \u0027How tall, against the shown (times Look.height).\u0027, {\n        on: \u0027Look.height\u0027\n    }),\n    classOf.select(\u0027head\u0027, AS_SHOWN, [AS_SHOWN, ...HEAD_OF], \u0027Hair, hood or cap.\u0027, {\n        on: \u0027Look.head\u0027\n    }),\n    classOf.select(\u0027carries\u0027, AS_SHOWN, CARRIES, \u0027What they carry.\u0027, { on: \u0027Look.carries\u0027 }),\n    classOf.select(\u0027umbrella\u0027, AS_SHOWN, YES_NO, \u0027Under an umbrella.\u0027, { on: \u0027Look.umbrella\u0027 }),\n    classOf.select(\u0027lit\u0027, AS_SHOWN, YES_NO, \u0027A strip of light down the front of the coat.\u0027, {\n        on: \u0027Look.lit\u0027\n    }),\n    showcase.number(\u0027spacing\u0027, 3, [1, 8], \u0027How far apart the row of people stands (not on the class).\u0027, {})\n];',
                transform: keep
            }
        }
    }}
/>
<Story
    name="People: sit"
    args={showing(voxelExhibits, 'people-sit')}
    argTypes={controlsOf(voxelExhibits, 'people-sit')}
    parameters={{
        docs: {
            description: { story: 'Made in `src/lib/engine/voxels/_stories/Voxels.exhibits.ts` (id `people-sit`).' },
            source: {
                type: 'code',
                code: '    classOf.select(\u0027pose\u0027, pose, [\u0027stand\u0027, \u0027umbrella\u0027, \u0027sit\u0027, \u0027work\u0027, \u0027play\u0027, \u0027strap\u0027, \u0027phone\u0027], \u0027How each stands, sits or holds.\u0027, {\n        on: \u0027Person.pose\u0027\n    }),\n    classOf.number(\u0027seat\u0027, 8, [2, 14, 1], \u0027For sitting: how many cubes high their hips are on the seat.\u0027, {\n        on: \u0027Person.seat\u0027\n    }),\n    classOf.number(\u0027height\u0027, 1, [0.6, 1.5], \u0027How tall, against the shown (times Look.height).\u0027, {\n        on: \u0027Look.height\u0027\n    }),\n    classOf.select(\u0027head\u0027, AS_SHOWN, [AS_SHOWN, ...HEAD_OF], \u0027Hair, hood or cap.\u0027, {\n        on: \u0027Look.head\u0027\n    }),\n    classOf.select(\u0027carries\u0027, AS_SHOWN, CARRIES, \u0027What they carry.\u0027, { on: \u0027Look.carries\u0027 }),\n    classOf.select(\u0027umbrella\u0027, AS_SHOWN, YES_NO, \u0027Under an umbrella.\u0027, { on: \u0027Look.umbrella\u0027 }),\n    classOf.select(\u0027lit\u0027, AS_SHOWN, YES_NO, \u0027A strip of light down the front of the coat.\u0027, {\n        on: \u0027Look.lit\u0027\n    }),\n    showcase.number(\u0027spacing\u0027, 3, [1, 8], \u0027How far apart the row of people stands (not on the class).\u0027, {})\n];',
                transform: keep
            }
        }
    }}
/>
<Story
    name="People: work"
    args={showing(voxelExhibits, 'people-work')}
    argTypes={controlsOf(voxelExhibits, 'people-work')}
    parameters={{
        docs: {
            description: { story: 'Made in `src/lib/engine/voxels/_stories/Voxels.exhibits.ts` (id `people-work`).' },
            source: {
                type: 'code',
                code: '    classOf.select(\u0027pose\u0027, pose, [\u0027stand\u0027, \u0027umbrella\u0027, \u0027sit\u0027, \u0027work\u0027, \u0027play\u0027, \u0027strap\u0027, \u0027phone\u0027], \u0027How each stands, sits or holds.\u0027, {\n        on: \u0027Person.pose\u0027\n    }),\n    classOf.number(\u0027seat\u0027, 8, [2, 14, 1], \u0027For sitting: how many cubes high their hips are on the seat.\u0027, {\n        on: \u0027Person.seat\u0027\n    }),\n    classOf.number(\u0027height\u0027, 1, [0.6, 1.5], \u0027How tall, against the shown (times Look.height).\u0027, {\n        on: \u0027Look.height\u0027\n    }),\n    classOf.select(\u0027head\u0027, AS_SHOWN, [AS_SHOWN, ...HEAD_OF], \u0027Hair, hood or cap.\u0027, {\n        on: \u0027Look.head\u0027\n    }),\n    classOf.select(\u0027carries\u0027, AS_SHOWN, CARRIES, \u0027What they carry.\u0027, { on: \u0027Look.carries\u0027 }),\n    classOf.select(\u0027umbrella\u0027, AS_SHOWN, YES_NO, \u0027Under an umbrella.\u0027, { on: \u0027Look.umbrella\u0027 }),\n    classOf.select(\u0027lit\u0027, AS_SHOWN, YES_NO, \u0027A strip of light down the front of the coat.\u0027, {\n        on: \u0027Look.lit\u0027\n    }),\n    showcase.number(\u0027spacing\u0027, 3, [1, 8], \u0027How far apart the row of people stands (not on the class).\u0027, {})\n];',
                transform: keep
            }
        }
    }}
/>
<Story
    name="People: play"
    args={showing(voxelExhibits, 'people-play')}
    argTypes={controlsOf(voxelExhibits, 'people-play')}
    parameters={{
        docs: {
            description: { story: 'Made in `src/lib/engine/voxels/_stories/Voxels.exhibits.ts` (id `people-play`).' },
            source: {
                type: 'code',
                code: '    classOf.select(\u0027pose\u0027, pose, [\u0027stand\u0027, \u0027umbrella\u0027, \u0027sit\u0027, \u0027work\u0027, \u0027play\u0027, \u0027strap\u0027, \u0027phone\u0027], \u0027How each stands, sits or holds.\u0027, {\n        on: \u0027Person.pose\u0027\n    }),\n    classOf.number(\u0027seat\u0027, 8, [2, 14, 1], \u0027For sitting: how many cubes high their hips are on the seat.\u0027, {\n        on: \u0027Person.seat\u0027\n    }),\n    classOf.number(\u0027height\u0027, 1, [0.6, 1.5], \u0027How tall, against the shown (times Look.height).\u0027, {\n        on: \u0027Look.height\u0027\n    }),\n    classOf.select(\u0027head\u0027, AS_SHOWN, [AS_SHOWN, ...HEAD_OF], \u0027Hair, hood or cap.\u0027, {\n        on: \u0027Look.head\u0027\n    }),\n    classOf.select(\u0027carries\u0027, AS_SHOWN, CARRIES, \u0027What they carry.\u0027, { on: \u0027Look.carries\u0027 }),\n    classOf.select(\u0027umbrella\u0027, AS_SHOWN, YES_NO, \u0027Under an umbrella.\u0027, { on: \u0027Look.umbrella\u0027 }),\n    classOf.select(\u0027lit\u0027, AS_SHOWN, YES_NO, \u0027A strip of light down the front of the coat.\u0027, {\n        on: \u0027Look.lit\u0027\n    }),\n    showcase.number(\u0027spacing\u0027, 3, [1, 8], \u0027How far apart the row of people stands (not on the class).\u0027, {})\n];',
                transform: keep
            }
        }
    }}
/>
<Story
    name="People: strap"
    args={showing(voxelExhibits, 'people-strap')}
    argTypes={controlsOf(voxelExhibits, 'people-strap')}
    parameters={{
        docs: {
            description: { story: 'Made in `src/lib/engine/voxels/_stories/Voxels.exhibits.ts` (id `people-strap`).' },
            source: {
                type: 'code',
                code: '    classOf.select(\u0027pose\u0027, pose, [\u0027stand\u0027, \u0027umbrella\u0027, \u0027sit\u0027, \u0027work\u0027, \u0027play\u0027, \u0027strap\u0027, \u0027phone\u0027], \u0027How each stands, sits or holds.\u0027, {\n        on: \u0027Person.pose\u0027\n    }),\n    classOf.number(\u0027seat\u0027, 8, [2, 14, 1], \u0027For sitting: how many cubes high their hips are on the seat.\u0027, {\n        on: \u0027Person.seat\u0027\n    }),\n    classOf.number(\u0027height\u0027, 1, [0.6, 1.5], \u0027How tall, against the shown (times Look.height).\u0027, {\n        on: \u0027Look.height\u0027\n    }),\n    classOf.select(\u0027head\u0027, AS_SHOWN, [AS_SHOWN, ...HEAD_OF], \u0027Hair, hood or cap.\u0027, {\n        on: \u0027Look.head\u0027\n    }),\n    classOf.select(\u0027carries\u0027, AS_SHOWN, CARRIES, \u0027What they carry.\u0027, { on: \u0027Look.carries\u0027 }),\n    classOf.select(\u0027umbrella\u0027, AS_SHOWN, YES_NO, \u0027Under an umbrella.\u0027, { on: \u0027Look.umbrella\u0027 }),\n    classOf.select(\u0027lit\u0027, AS_SHOWN, YES_NO, \u0027A strip of light down the front of the coat.\u0027, {\n        on: \u0027Look.lit\u0027\n    }),\n    showcase.number(\u0027spacing\u0027, 3, [1, 8], \u0027How far apart the row of people stands (not on the class).\u0027, {})\n];',
                transform: keep
            }
        }
    }}
/>
<Story
    name="People: phone"
    args={showing(voxelExhibits, 'people-phone')}
    argTypes={controlsOf(voxelExhibits, 'people-phone')}
    parameters={{
        docs: {
            description: { story: 'Made in `src/lib/engine/voxels/_stories/Voxels.exhibits.ts` (id `people-phone`).' },
            source: {
                type: 'code',
                code: 'const CARRIES = [AS_SHOWN, \u0027nothing\u0027, \u0027bag\u0027, \u0027pack\u0027, \u0027box\u0027, \u0027phone\u0027, \u0027ladle\u0027] as const;',
                transform: keep
            }
        }
    }}
/>
