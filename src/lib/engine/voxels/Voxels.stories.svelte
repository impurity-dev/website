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
                        'Voxel creatures alone: the lattice\u0027s spires, drifts, tendrils and eyes, and people.\n\n14 stories, each one thing alone. Open a story\u0027s Docs for where its code is and how the game uses it; the Source tab shows the code that builds it.\n\nIn `src/lib/engine/voxels`: `Spire`, `Floating mass`, `Tendril`, `Lattice eye`, `People: what they wear`, `People: heads`, `People: what they carry`, `People: stand`, `People: umbrella`, `People: sit`, `People: work`, `People: play`, `People: strap`, `People: phone`.'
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
                story: 'Made in `src/lib/engine/voxels/Voxels.exhibits.ts` (id `spire`).\n\n**`spire`**: A woven spire: a hollow tower that narrows as it climbs but never closes, woven from ribs that wind round it, swelling and wandering in a slow S. Taller than the camera can see.\n\n- Where: `src/lib/engine/voxels/lattice.ts:103`\n- Used by: `src/lib/engine/voxels/surroundings.ts`, `src/lib/visit/city/metropolis/skyline/spires.ts`'
            },
            source: {
                type: 'code',
                code: 'import { spire } from \u0027#lib/engine/voxels/lattice\u0027;\n\nlattice(\n\t\u0027spire\u0027,\n\t\u0027Spire\u0027,\n\t(v) =>\n\t\tspire({\n\t\t\tx: 0,\n\t\t\tz: 0,\n\t\t\theight: num(v, \u0027height\u0027),\n\t\t\tradius: num(v, \u0027radius\u0027),\n\t\t\tribs: num(v, \u0027ribs\u0027),\n\t\t\ttwist: num(v, \u0027twist\u0027),\n\t\t\tbend: num(v, \u0027bend\u0027),\n\t\t\tlean: [num(v, \u0027leanX\u0027), num(v, \u0027leanZ\u0027)],\n\t\t\tbulges: { count: num(v, \u0027bulges\u0027), amount: num(v, \u0027bulge\u0027) },\n\t\t\tcore: num(v, \u0027core\u0027) || undefined,\n\t\t\tseed: num(v, \u0027seed\u0027)\n\t\t}),\n\tspireControls,\n\t36,\n\t\u0027spire\u0027\n),\n\n// #lib/engine/voxels/lattice\nexport const spire = (shape: SpireShape): Cell[] => {\n\tconst { x, z, height, radius, seed } = shape;\n\tconst y0 = shape.y0 ?? 0;\n\tconst [leanX, leanZ] = shape.lean ?? [0, 0];\n\tconst bend = shape.bend ?? 0;\n\tconst bulges = shape.bulges ?? { count: 0, amount: 0 };\n\tconst ribs = shape.ribs ?? 5;\n\tconst twist = shape.twist ?? 0.045;\n\tconst core = shape.core ?? CELL * 2.4;\n\tconst cells = new Cells();\n\tconst levels = Math.ceil(height / CELL);\n\tfor (let level = 0; level \u003c= levels; level++) {\n\t\tconst along = level / levels;\n\t\t// narrows quickly at first, then holds a thin core: it never comes to a point\n\t\tconst swell = 1 + bulges.amount * Math.sin(along * bulges.count * Math.PI * 2 + seed * 6);\n\t\tconst r = Math.max(core, radius * (1 - 0.8 * Math.sqrt(along)) * swell);\n\t\tconst cx = x + leanX * along * along + bend * Math.sin(along * Math.PI * 2 + seed * 9);\n\t\tconst cz = z + leanZ * along * along + bend * Math.cos(along * Math.PI * 1.6 + seed * 5);\n\t\tconst reach = Math.ceil(r / CELL) + 1;\n\t\tfor (let i = -reach; i \u003c= reach; i++) {\n\t\t\tfor (let j = -reach; j \u003c= reach; j++) {\n\t\t\t\tconst d = Math.hypot(i, j) * CELL;\n\t\t\t\tif (d > r || d \u003c r - CELL * 1.05) continue;\n\t\t\t\t// the weave: a rib is solid, between ribs the wall is open; the ribs braid\n\t\t\t\tconst turn = Math.atan2(j, i) / (2 * Math.PI) + 0.5;\n\t\t\t\tconst braid = 0.12 * Math.sin(level * 0.07 + seed * 9);\n\t\t\t\tconst phase =\n\t\t\t\t\t(((turn * ribs + level * twist * ribs + braid + seed * 7) % 1) + 1) % 1;\n\t\t\t\tconst solid = phase \u003c 0.58;\n\t\t\t\tif (!solid && level % 12 !== 0) continue;\n\t\t\t\tcells.add(\n\t\t\t\t\tcx + i * CELL,\n\t\t\t\t\ty0 + level * CELL,\n\t\t\t\t\tcz + j * CELL,\n\t\t\t\t\talong,\n\t\t\t\t\tseed,\n\t\t\t\t\tsolid ? Kind.Rib : Kind.Body\n\t\t\t\t);\n\t\t\t}\n\t\t}\n\t}\n\treturn cells.out;\n};',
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
                story: 'Made in `src/lib/engine/voxels/Voxels.exhibits.ts` (id `drift`).\n\n**`floating`**: A mass adrift above nothing: a flattened hollow shell that tapers to a drip below, with a gap under it. Held up by nothing, as in a space that need not be real.\n\n- Where: `src/lib/engine/voxels/lattice.ts:159`\n- Used by: `src/lib/engine/voxels/surroundings.ts`, `src/lib/visit/city/metropolis/skyline/spires.ts`'
            },
            source: {
                type: 'code',
                code: 'import { floating } from \u0027#lib/engine/voxels/lattice\u0027;\n\nlattice(\n\t\u0027drift\u0027,\n\t\u0027Floating mass\u0027,\n\t(v) =>\n\t\tfloating({\n\t\t\tx: 0,\n\t\t\ty: num(v, \u0027y\u0027),\n\t\t\tz: 0,\n\t\t\tradius: num(v, \u0027radius\u0027),\n\t\t\tseed: num(v, \u0027seed\u0027)\n\t\t}),\n\tdriftControls,\n\t18,\n\t\u0027floating\u0027\n),\n\n// #lib/engine/voxels/lattice\nexport const floating = (shape: FloatShape): Cell[] => {\n\tconst { x, y, z, radius, seed } = shape;\n\tconst cells = new Cells();\n\tconst reach = Math.ceil(radius / CELL) + 1;\n\tconst depth = radius * 0.7;\n\tfor (let i = -reach; i \u003c= reach; i++)\n\t\tfor (let j = -reach; j \u003c= reach; j++)\n\t\t\tfor (\n\t\t\t\tlet k = -Math.ceil(depth / CELL) - 6;\n\t\t\t\tk \u003c= Math.ceil((radius * 0.35) / CELL);\n\t\t\t\tk++\n\t\t\t) {\n\t\t\t\tconst [px, py, pz] = [i * CELL, k * CELL, j * CELL];\n\t\t\t\t// wider above, drawn in to a point below\n\t\t\t\tconst below = Math.max(0, -py) / depth;\n\t\t\t\tconst flat = Math.hypot(px, pz) / (radius * (1 - below * 0.92));\n\t\t\t\tconst dome = Math.abs(py) / (py >= 0 ? radius * 0.35 : depth);\n\t\t\t\tconst d = Math.hypot(flat, dome * 0.8);\n\t\t\t\tif (d > 1 || d \u003c 1 - 1.6 * (CELL / radius)) continue;\n\t\t\t\tcells.add(x + px, y + py, z + pz, 0.5 + py / (4 * radius), seed, Kind.Float);\n\t\t\t}\n\treturn cells.out;\n};',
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
                story: 'Made in `src/lib/engine/voxels/Voxels.exhibits.ts` (id `tendril`).\n\n**`tendril`**: A strand that leaves one structure and reaches for another, thinning to its tip.\n\n- Where: `src/lib/engine/voxels/lattice.ts:214`\n- Used by: `src/lib/engine/voxels/surroundings.ts`, `src/lib/visit/city/metropolis/skyline/spires.ts`, `src/lib/visit/street/buildings/side-alleys.ts`, `src/lib/visit/street/buildings/furniture.ts`, `src/lib/visit/street/fx/lash.ts`'
            },
            source: {
                type: 'code',
                code: 'import { tendril } from \u0027#lib/engine/voxels/lattice\u0027;\n\nlattice(\n\t\u0027tendril\u0027,\n\t\u0027Tendril\u0027,\n\t(v) =>\n\t\ttendril({\n\t\t\tfrom: [0, 0, 0],\n\t\t\tto: [num(v, \u0027toX\u0027), num(v, \u0027toY\u0027), 0],\n\t\t\tsag: num(v, \u0027sag\u0027),\n\t\t\tthickness: num(v, \u0027thickness\u0027),\n\t\t\tseed: num(v, \u0027seed\u0027),\n\t\t\tdetail: {\n\t\t\t\troot: num(v, \u0027root\u0027),\n\t\t\t\tsinew: num(v, \u0027sinew\u0027),\n\t\t\t\tbarbs: num(v, \u0027barbs\u0027),\n\t\t\t\tpits: num(v, \u0027pits\u0027),\n\t\t\t\thook: Boolean(v.hook)\n\t\t\t}\n\t\t}),\n\ttendrilControls,\n\t12,\n\t\u0027tendril\u0027\n),\n\n// #lib/engine/voxels/lattice\nexport const tendril = (shape: TendrilShape): Cell[] => {\n\tconst { from, to, seed } = shape;\n\tconst sag = shape.sag ?? 0;\n\tconst detail = shape.detail ?? {};\n\tconst cells = new Cells();\n\tconst length = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);\n\tconst steps = Math.ceil(length / (CELL * 0.7));\n\tconst dx = to[2] - from[2];\n\tconst dz = from[0] - to[0];\n\tconst norm = Math.hypot(dx, dz) || 1;\n\t// the unit sideways, and the unit along the ground\n\tconst [sx, sz] = [dx / norm, dz / norm];\n\tconst [fx, fz] = [-sz, sx];\n\tconst pitEvery = detail.pits ?? 0;\n\tconst barbEvery = detail.barbs ? Math.max(2, Math.floor(steps / detail.barbs)) : 0;\n\tconst strands = Math.min(2, detail.sinew ?? 0);\n\tfor (let i = 0; i \u003c= steps; i++) {\n\t\tconst t = i / steps;\n\t\tlet x = from[0] + (to[0] - from[0]) * t;\n\t\tlet z = from[2] + (to[2] - from[2]) * t;\n\t\t// a slow sideways meander, so it reads as grown rather than drawn\n\t\tconst meander =\n\t\t\tMath.sin(t * Math.PI * 3 + seed * 6.28) * CELL * 1.6 * Math.sin(t * Math.PI);\n\t\tlet y = from[1] + (to[1] - from[1]) * t - sag * Math.sin(t * Math.PI);\n\t\tif (detail.hook && t > HOOK_FROM) {\n\t\t\tconst u = (t - HOOK_FROM) / (1 - HOOK_FROM);\n\t\t\ty -= CELL * HOOK_DROP * u * u;\n\t\t\tx -= fx * CELL * HOOK_BACK * Math.sin(u * Math.PI * 0.5) * u;\n\t\t\tz -= fz * CELL * HOOK_BACK * Math.sin(u * Math.PI * 0.5) * u;\n\t\t}\n\t\tconst wide = Math.round(\n\t\t\t(shape.thickness ?? 0) * (1 - t) + (detail.root ?? 0) * Math.pow(1 - t, 3)\n\t\t);\n\t\tconst pit = pitEvery > 0 && i % pitEvery === 0 && wide > 0;\n\t\tconst cx = x + sx * meander;\n\t\tconst cz = z + sz * meander;\n\t\tfor (let a = -wide; a \u003c= wide; a++)\n\t\t\tfor (let b = -wide; b \u003c= wide; b++) {\n\t\t\t\t// a pit takes the skin on the top and flanks, not the core\n\t\t\t\tif (pit && Math.max(Math.abs(a), Math.abs(b)) === wide && b >= 0) continue;\n\t\t\t\tcells.add(\n\t\t\t\t\tcx + a * CELL * sx,\n\t\t\t\t\ty + b * CELL,\n\t\t\t\t\tcz + a * CELL * sz,\n\t\t\t\t\tt,\n\t\t\t\t\tseed,\n\t\t\t\t\tKind.Tendril\n\t\t\t\t);\n\t\t\t}\n\t\t// sinew: strands wind round the main one, and let go of it two fifths of the way along\n\t\tif (t \u003c 0.4)\n\t\t\tfor (let k = 0; k \u003c strands; k++) {\n\t\t\t\tconst turn = t * Math.PI * 7 + (k * Math.PI * 2) / strands + seed * 6.28;\n\t\t\t\tconst reach = (wide + 1.5) * CELL;\n\t\t\t\tcells.add(\n\t\t\t\t\tcx + Math.cos(turn) * reach * sx,\n\t\t\t\t\ty + Math.sin(turn) * reach,\n\t\t\t\t\tcz + Math.cos(turn) * reach * sz,\n\t\t\t\t\tt,\n\t\t\t\t\tseed,\n\t\t\t\t\tKind.Tendril\n\t\t\t\t);\n\t\t\t}\n\t\t// barbs: a spur down and back from the underside, longer near the root\n\t\tif (barbEvery > 0 && i > 0 && i \u003c steps && i % barbEvery === 0) {\n\t\t\tconst len = Math.max(1, Math.round((1 - t) * 3));\n\t\t\tconst side = (i / barbEvery) % 2 ? 1 : -1;\n\t\t\tfor (let k = 1; k \u003c= len; k++)\n\t\t\t\tcells.add(\n\t\t\t\t\tcx + (sx * side - fx) * k * CELL * 0.5,\n// ...',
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
                story: 'Made in `src/lib/engine/voxels/Voxels.exhibits.ts` (id `lattice-eye`).\n\n**`eye`**: An eye of the Watcher\u0027s, flat to the way it looks: a ring of iris round a black slit. The skin turns its slit toward whoever looks, so the angle it faces (as a part of a turn) rides in the cells\u0027 `seed`.\n\n- Where: `src/lib/engine/voxels/lattice.ts:310`\n- Used by: `src/lib/visit/city/metropolis/skyline/spires.ts`'
            },
            source: {
                type: 'code',
                code: 'import { eye } from \u0027#lib/engine/voxels/lattice\u0027;\n\nlattice(\n\t\u0027lattice-eye\u0027,\n\t\u0027Lattice eye\u0027,\n\t(v) => {\n\t\tconst turn = (num(v, \u0027toward\u0027) * Math.PI) / 180;\n\t\treturn eye({ at: [0, num(v, \u0027y\u0027), 0], toward: [Math.sin(turn), Math.cos(turn)] });\n\t},\n\teyeControls,\n\t12,\n\t\u0027eye\u0027\n),\n\n// #lib/engine/voxels/lattice\nexport const eye = ({ at, toward }: EyeShape): Cell[] => {\n\tconst cells = new Cells();\n\tconst length = Math.hypot(...toward) || 1;\n\tconst [nx, nz] = [toward[0] / length, toward[1] / length];\n\tconst facing = (Math.atan2(nz, nx) / (Math.PI * 2) + 0.5) % 1;\n\tconst [tx, tz] = [-nz, nx];\n\tfor (let i = -EYE.half; i \u003c= EYE.half; i++)\n\t\tfor (let j = -EYE.half; j \u003c= EYE.half; j++) {\n\t\t\tconst d = Math.hypot(i, j);\n\t\t\tconst slit = i === 0 && Math.abs(j) \u003c= EYE.slit;\n\t\t\tif (!slit && (d \u003c EYE.iris[0] || d > EYE.iris[1])) continue;\n\t\t\tcells.add(\n\t\t\t\tat[0] + tx * i * CELL,\n\t\t\t\tat[1] + j * CELL,\n\t\t\t\tat[2] + tz * i * CELL,\n\t\t\t\tslit ? 1 : 0,\n\t\t\t\tfacing,\n\t\t\t\tKind.Eye\n\t\t\t);\n\t\t}\n\treturn cells.out;\n};',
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
                story: 'Made in `src/lib/engine/voxels/Voxels.exhibits.ts` (id `people-wears`).'
            },
            source: {
                type: 'code',
                code: 'people(\u0027people-wears\u0027, \u0027People: what they wear\u0027, \u0027stand\u0027, WEARING),',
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
                story: 'Made in `src/lib/engine/voxels/Voxels.exhibits.ts` (id `people-heads`).'
            },
            source: {
                type: 'code',
                code: 'people(\u0027people-heads\u0027, \u0027People: heads\u0027, \u0027stand\u0027, HEADS),',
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
                story: 'Made in `src/lib/engine/voxels/Voxels.exhibits.ts` (id `people-carrying`).'
            },
            source: {
                type: 'code',
                code: 'people(\u0027people-carrying\u0027, \u0027People: what they carry\u0027, \u0027stand\u0027, CARRYING),',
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
            description: {
                story: 'Made in `src/lib/engine/voxels/Voxels.exhibits.ts` (id `people-stand`).'
            },
            source: {
                type: 'code',
                code: 'classOf.select(\n\t\u0027pose\u0027,\n\tpose,\n\t[\u0027stand\u0027, \u0027umbrella\u0027, \u0027sit\u0027, \u0027work\u0027, \u0027play\u0027, \u0027strap\u0027, \u0027phone\u0027],\n\t\u0027How each stands, sits or holds.\u0027,\n\t{\n\t\ton: \u0027Person.pose\u0027\n\t}\n),',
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
            description: {
                story: 'Made in `src/lib/engine/voxels/Voxels.exhibits.ts` (id `people-umbrella`).'
            },
            source: {
                type: 'code',
                code: 'classOf.select(\n\t\u0027pose\u0027,\n\tpose,\n\t[\u0027stand\u0027, \u0027umbrella\u0027, \u0027sit\u0027, \u0027work\u0027, \u0027play\u0027, \u0027strap\u0027, \u0027phone\u0027],\n\t\u0027How each stands, sits or holds.\u0027,\n\t{\n\t\ton: \u0027Person.pose\u0027\n\t}\n),',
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
            description: {
                story: 'Made in `src/lib/engine/voxels/Voxels.exhibits.ts` (id `people-sit`).'
            },
            source: {
                type: 'code',
                code: 'classOf.select(\n\t\u0027pose\u0027,\n\tpose,\n\t[\u0027stand\u0027, \u0027umbrella\u0027, \u0027sit\u0027, \u0027work\u0027, \u0027play\u0027, \u0027strap\u0027, \u0027phone\u0027],\n\t\u0027How each stands, sits or holds.\u0027,\n\t{\n\t\ton: \u0027Person.pose\u0027\n\t}\n),',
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
            description: {
                story: 'Made in `src/lib/engine/voxels/Voxels.exhibits.ts` (id `people-work`).'
            },
            source: {
                type: 'code',
                code: 'classOf.select(\n\t\u0027pose\u0027,\n\tpose,\n\t[\u0027stand\u0027, \u0027umbrella\u0027, \u0027sit\u0027, \u0027work\u0027, \u0027play\u0027, \u0027strap\u0027, \u0027phone\u0027],\n\t\u0027How each stands, sits or holds.\u0027,\n\t{\n\t\ton: \u0027Person.pose\u0027\n\t}\n),',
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
            description: {
                story: 'Made in `src/lib/engine/voxels/Voxels.exhibits.ts` (id `people-play`).'
            },
            source: {
                type: 'code',
                code: 'classOf.select(\n\t\u0027pose\u0027,\n\tpose,\n\t[\u0027stand\u0027, \u0027umbrella\u0027, \u0027sit\u0027, \u0027work\u0027, \u0027play\u0027, \u0027strap\u0027, \u0027phone\u0027],\n\t\u0027How each stands, sits or holds.\u0027,\n\t{\n\t\ton: \u0027Person.pose\u0027\n\t}\n),',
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
            description: {
                story: 'Made in `src/lib/engine/voxels/Voxels.exhibits.ts` (id `people-strap`).'
            },
            source: {
                type: 'code',
                code: 'classOf.select(\n\t\u0027pose\u0027,\n\tpose,\n\t[\u0027stand\u0027, \u0027umbrella\u0027, \u0027sit\u0027, \u0027work\u0027, \u0027play\u0027, \u0027strap\u0027, \u0027phone\u0027],\n\t\u0027How each stands, sits or holds.\u0027,\n\t{\n\t\ton: \u0027Person.pose\u0027\n\t}\n),',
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
            description: {
                story: 'Made in `src/lib/engine/voxels/Voxels.exhibits.ts` (id `people-phone`).'
            },
            source: {
                type: 'code',
                code: 'const CARRIES = [AS_SHOWN, \u0027nothing\u0027, \u0027bag\u0027, \u0027pack\u0027, \u0027box\u0027, \u0027phone\u0027, \u0027ladle\u0027] as const;',
                transform: keep
            }
        }
    }}
/>
