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
                        'Voxel creatures alone: the lattice\u0027s spires, drifts, tendrils and eyes, and people.\n\nEach shader of this part, seen through the class that draws with it. Open a story\u0027s Docs for where its code is and how the game uses it; the Source tab shows the code that builds it.\n\nIn `src/lib/engine/voxels`: `lattice`, `town`.'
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
    name="town"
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
