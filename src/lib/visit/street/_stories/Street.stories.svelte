<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { controlsOf, showing } from '#lib/_storybook/stage/plinth';
    import StageView from '#lib/_storybook/stage/StageView.svelte';
    import { streetExhibits } from './Street.exhibits';

    /** Show the code as written: Storybook's Svelte source step would otherwise blank it. */
    const keep = (code: string) => code;

    const { Story } = defineMeta({
        title: 'exhibits/Street',
        component: StageView,
        tags: ['autodocs'],
        parameters: {
            docs: {
                description: {
                    component:
                        'Street pieces alone: the portal\u0027s rift, the great mouth\u0027s throat, the mouth that gnashes after you, the tentacle people and the critters.\n\n5 stories, each one thing alone. Open a story\u0027s Docs for where its code is and how the game uses it; the Source tab shows the code that builds it.\n\nIn `src/lib/visit/street/_stories`: `Portal rift`, `Great mouth throat`, `Street critters`, `Tentacle people`, `Mouth, gnashing`.'
                }
            }
        },
        args: { gameRig: false, whole: true }
    });
</script>

<Story
    name="Portal rift"
    args={showing(streetExhibits, 'rift')}
    argTypes={controlsOf(streetExhibits, 'rift')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/street/_stories/Street.exhibits.ts` (id `rift`).\n\n**`RIFT`**: The portal: how long it takes to open, and when (into the beat `through`) you reach it.\n\n- Where: `src/lib/visit/street/fx/fall.ts:66`\n- Used by: `src/lib/visit/street/buildings/stands.ts`, `src/lib/visit/street/fx/rift.ts`\n\n**`RiftDisc`**: The inside of the green portal under you in the fall: not voxels but light, a disc drawn by the `rift` shader, lying in the ring of voxels the street\u0027s own cubes make round it. It opens out from its middle as the ring locks together.\n\n- Where: `src/lib/visit/street/fx/rift.ts:31`\n- Used by: `src/lib/visit/street/street-parts.ts`'
            },
            source: {
                type: 'code',
                code: 'import { RIFT } from \u0027#lib/visit/street/fx/fall\u0027;\nimport { RiftDisc } from \u0027#lib/visit/street/fx/rift\u0027;\n\n    \u0027rift\u0027,\n    \u0027Portal rift\u0027,\n    ({ scene, shaders }, v) => {\n        const disc = new RiftDisc({\n            scene,\n            shaders,\n            at: [Number(v.atX), Number(v.atY), Number(v.atZ)]\n        });\n        let time = 0;\n        return {\n            update: (dt) => {\n                time += dt;\n                // the seconds since it began to open, so it opens, holds and starts over\n                disc.update(dt, v.replay ? time % Number(v.every) : Number(v.opened));\n            },\n            setActive: disc.setActive,\n            dispose: disc.dispose\n        };\n    },\n    { position: [0, RIFT.radius * 1.2, -RIFT.radius * 1.6], target: [0, 0, 0] },\n    { thing: \u0027RiftDisc\u0027, controls: riftControls }\n);\n\n// #lib/visit/street/fx/fall\nexport const RIFT = { forms: 1.4, reached: 2.6, radius: 9, below: 9 } as const;',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Great mouth throat"
    args={showing(streetExhibits, 'throat')}
    argTypes={controlsOf(streetExhibits, 'throat')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/street/_stories/Street.exhibits.ts` (id `throat`).\n\n**`Throat`**: The inside of the great mouth (`mouth.ts`): a disc behind its teeth, drawn by the `throat` shader.\n\n- Where: `src/lib/visit/street/plunge/throat.ts:17`\n- Used by: `src/lib/visit/street/street-parts.ts`'
            },
            source: {
                type: 'code',
                code: 'import { Throat } from \u0027#lib/visit/street/plunge/throat\u0027;\n\n    \u0027throat\u0027,\n    \u0027Great mouth throat\u0027,\n    ({ scene, shaders }, v) => {\n        const mouth = new Throat({ scene, shaders });\n        let time = 0;\n        return {\n            update: (dt) => {\n                time += dt;\n                mouth.update(dt, v.replay ? time % Number(v.every) : Number(v.since));\n            },\n            setActive: mouth.setActive,\n            dispose: mouth.dispose\n        };\n    },\n    THROAT_POSE,\n    { thing: \u0027Throat\u0027, controls: throatControls }\n);',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Street critters"
    args={showing(streetExhibits, 'critters')}
    argTypes={controlsOf(streetExhibits, 'critters')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/street/_stories/Street.exhibits.ts` (id `critters`).\n\n**`MoverSwarm`**: A set of movers drawn as one skin of the town\u0027s kind.\n\n- Where: `src/lib/engine/voxels/figures/movers.ts:117`\n- Used by: `src/lib/visit/city/metropolis/build/city-parts.ts`, `src/lib/visit/street/street-parts.ts`\n\n**`critters`**: The small life at ground level besides the crowd: cats up on the vending machines with their tails going, and wet paper turning over along the road. Pure and seeded.\n\n- Where: `src/lib/visit/street/folk/critters.ts:48`\n- Used by: `src/lib/visit/street/street-parts.ts`'
            },
            source: {
                type: 'code',
                code: 'import { MoverSwarm } from \u0027#lib/engine/voxels/figures/movers\u0027;\nimport { critters } from \u0027#lib/visit/street/folk/critters\u0027;\n\n    \u0027critters\u0027,\n    \u0027Street critters\u0027,\n    ({ scene, shaders, voxels }, v) => {\n        const swarm = new MoverSwarm({\n            scene,\n            shaders,\n            voxels,\n            name: \u0027exhibit-critters\u0027,\n            movers,\n            accent: rgbOf(v.accent),\n            calm: rgbOf(v.calm)\n        });\n        return { update: swarm.update, dispose: swarm.dispose };\n    },\n    { position: [cx, cy + 4, cz - 9], target: [cx, cy + 1, cz] },\n    { thing: \u0027MoverSwarm\u0027, controls: critterControls }\n);\n\n// #lib/visit/street/folk/critters\nexport const critters = (): Mover[] => {\n    const random = rng(79);\n    const paper: Mover[] = Array.from({ length: 10 }, (_, i) => {\n        const side = i % 2 ? 1 : -1;\n        const u = side * (4.5 + random() * 6);\n        const s = 40 + random() * 140;\n        return {\n            way: there(s, s + 18, u, u + side * 2, ROAD + 0.15),\n            speed: 1.5 + random() * 2.5,\n            from: random() * 36,\n            seed: random(),\n            gait: 3,\n            parts: [\n                {\n                    at: [0, 0.2, 0],\n                    size: [0.6, 0.08, 0.45],\n                    material: Material.Marble,\n                    swing: { axis: \u0027up\u0027, reach: 0.2, phase: 0 }\n                }\n            ]\n        };\n    });\n    return [cat(3, 0.2), cat(2, 0.7), ...paper];\n};',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Tentacle people"
    args={showing(streetExhibits, 'tentacle-people')}
    argTypes={controlsOf(streetExhibits, 'tentacle-people')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/street/_stories/Street.exhibits.ts` (id `tentacle-people`).\n\n**`FigureSwarm`**: A set of figures drawn as one skin of the town\u0027s kind.\n\n- Where: `src/lib/engine/voxels/figures/jointed-figures.ts:184`\n- Used by: `src/lib/visit/arcade/look/arcade-set.ts`, `src/lib/visit/street/street-parts.ts`\n\n**`personFigure`**: A person: `[ahead, up, right]` in cubes, scaled to their height. `shin` is how many cubes run from the knee to the sole: four to stand on, as many as the seat is high to sit.\n\n- Where: `src/lib/engine/voxels/figures/person.ts:64`\n- Used by: `src/lib/visit/street/folk/crowd.ts`, `src/lib/visit/street/street-parts.ts`, `src/lib/visit/street/street-people.ts`\n\n**`personStance`**: How the crowd\u0027s people hold themselves as they walk, stand and look about, and what its dogs look like: cubes on joints (`engine/voxels/figures.ts`; a person is `voxels/person.ts`). Pure.\n\n- Where: `src/lib/visit/street/folk/folk.ts:35`\n- Used by: `src/lib/visit/street/folk/crowd.ts`, `src/lib/visit/street/street-people.ts`\n\n**`turnedFigure`**: `figure` with what it will become built in, none of it showing until its stance turns.\n\n- Where: `src/lib/visit/street/folk/turned.ts:112`\n- Used by: `src/lib/visit/street/folk/crowd.ts`, `src/lib/visit/street/street-people.ts`'
            },
            source: {
                type: 'code',
                code: 'import { FigureSwarm } from \u0027#lib/engine/voxels/figures/jointed-figures\u0027;\nimport { personFigure } from \u0027#lib/engine/voxels/figures/person\u0027;\nimport { personStance } from \u0027#lib/visit/street/folk/folk\u0027;\nimport { turnedFigure } from \u0027#lib/visit/street/folk/turned\u0027;\nimport { writhe } from \u0027#lib/visit/street/folk/turned\u0027;\n\n    \u0027tentacle-people\u0027,\n    \u0027Tentacle people\u0027,\n    ({ scene, shaders, voxels }, v) => {\n        const figures = PEOPLE_LOOKS.map((look) => turnedFigure(personFigure(look), look));\n        const spacing = Number(v.spacing);\n        const at = (i: number): [number, number, number] => [(i - (PEOPLE_LOOKS.length - 1) / 2) * spacing, 0, 0];\n        let time = 0;\n        let walked = 0;\n        const stances = (): Stance[] =>\n            PEOPLE_LOOKS.map((look, i) => {\n                const { angles, lift } = personStance(look, { walked, speed: Number(v.speed), time, glance: 0 });\n                const whip = Number(v.whip);\n                return {\n                    at: at(i),\n                    facing: [0, -1],\n                    lift,\n                    angles: writhe(figures[i], angles, time, look.seed, 1 + whip * 1.4 * (0.5 + 0.5 * Math.sin(time * 11 + look.seed * 9))),\n                    turn: 1,\n                    glitch: 0\n                };\n            });\n        const swarm = new FigureSwarm({ scene, shaders, voxels, name: \u0027exhibit-tentacle-people\u0027, figures, stances: stances() });\n        return {\n            update: (dt) => {\n                time += dt;\n                walked += dt * Number(v.speed);\n                swarm.update(dt, stances());\n            },\n            dispose: swarm.dispose\n        };\n    },\n    { position: [0, 7, -26], target: [0, 4, 0] },\n    { thing: \u0027writhe\u0027, controls: peopleControls }\n);\n\n// #lib/engine/voxels/figures/person\nexport const personFigure = (look: Look, shin = 4): Figure => {\n    const size = C * look.height;\n    const parts: FigurePart[] = [];\n    const cube = (a: number, u: number, r: number, material: MaterialId, joint?: number) => {\n        const side = size * BLOCK_FILL;\n        parts.push({\n            at: [a * size, u * size, r * size],\n            size: [side, side, side],\n            material,\n            joint\n        });\n    };\n    const block = (as: readonly number[], [u0, u1]: [number, number], rs: readonly number[], material: MaterialId, joint?: number) => {\n        for (const a of as) for (let u = u0; u \u003c= u1; u++) for (const r of rs) cube(a, u + 0.5, r, material, joint);\n    };\n    const depth = [-0.5, 0.5];\n    const sole = 4 - shin;\n    for (const [r, hip, knee] of [\n        [-1.1, J.hipL, J.kneeL],\n        [1.1, J.hipR, J.kneeR]\n    ] as const) {\n        block(depth, [4, 6], [r], Material.Trim, hip);\n        block(depth, [sole + 1, 3], [r], Material.Trim, knee);\n        block([-0.5, 0.5, 1.5], [sole, sole], [r], Material.Metal, knee);\n    }\n    block(depth, [7, 12], [-1.5, -0.5, 0.5, 1.5], Material.Cloth);\n    // what makes a figure a person up close: eyes, a collar, a belt, and the coat\u0027s skirt\n    const tile = (at: Vec3Tuple, [a, u, r]: Vec3Tuple, material: MaterialId, joint?: number) =>\n        parts.push({\n            at: [at[0] * size, at[1] * size, at[2] * size],\n            size: [a * size, u * size, r * size],\n            material,\n            joint\n        });\n    for (const r of [-0.65, 0.65]) tile([1.5, 14.6, r], [0.15, 0.4, 0.5], Material.Metal, J.neck);\n    tile([1.02, 12.8, 0], [0.2, 0.45, 2.6], Material.Trim);\n    tile([1.02, 7.6, 0], [0.2, 0.5, 3.9], Material.Metal);\n    for (const r of [-1.5, 1.5]) tile([0, 6.6, r], [1.9, 1.1, 0.8], Material.Cloth);\n    if (look.lit) for (let u = 8; u \u003c= 11; u++) cube(1.05, u + 0.5, 0, Material.Neon);\n    // the coat open down the front over a shirt, buttons or a zip on it\n    tile([1.04, 10.4, 0], [0.12, 3.6, 0.7], Material.Metal);\n    for (const r of [-0.55, 0.55]) tile([1.08, 11.6, r], [0.14, 1.8, 0.4], Material.Trim);\n    // a nose and a mouth\n    tile([1.58, 13.95, 0], [0.3, 0.6, 0.4], Material.Skin, J.neck);\n    tile([1.52, 13.35, 0], [0.08, 0.22, 1.1], Material.Trim, J.neck);\n    const wear = wearOf(look.seed);\n    // a lit band over the eyes, or a breather over the mouth with a light on it\n    if (wear === \u0027visor\u0027) {\n        tile([1.68, 14.6, 0], [0.18, 0.7, 2.9], Material.Cool, J.neck);\n        for (const r of [-1.55, 1.55]) tile([0.6, 14.6, r], [1.9, 0.5, 0.2], Material.Metal, J.neck);\n    }\n    if (wear === \u0027mask\u0027) {\n        tile([1.72, 13.5, 0], [0.3, 1.1, 2.2], Material.Metal, J.neck);\n        tile([1.9, 13.5, 0.6], [0.12, 0.35, 0.35], Material.Neon, J.neck);\n    }\n    if (wear === \u0027scarf\u0027) {\n        tile([0.1, 13, 0], [2.7, 0.9, 3.4], Material.Awning);\n        tile([1.35, 11.3, -0.9], [0.3, 2.8, 0.8], Material.Awning);\n    }\n    if (wear === \u0027pads\u0027) for (const r of [-2.2, 2.2]) tile([0, 13.05, r], [2.3, 0.5, 1.7], Material.Metal);\n    for (const [r, arm, elbow] of [\n        [-2.55, J.armL, J.elbowL],\n        [2.55, J.armR, J.elbowR]\n    ] as const) {\n        block([0], [10, 12], [r], Material.Cloth, arm);\n        block([0], [8, 9], [r], Material.Cloth, elbow);\n        cube(0, 7.5, r, Material.Skin, elbow);\n    }\n    // a long coat\u0027s tails, swinging with each thigh (never on one sitting on them)\n    if (wearOf(look.seed) === \u0027longcoat\u0027 && shin === 4)\n// ...\n\n// #lib/visit/street/folk/folk\nexport const personStance = (look: Look, { walked, speed, time, glance }: Motion) => {\n    const going = Math.min(1, speed / 2.5);\n    const phase = (walked / (STRIDE * look.height)) * Math.PI * 2 + look.seed * 6.3;\n    const swing = 0.5 * going;\n    const breath = Math.sin(time * 1.7 + look.seed * 40);\n    const leg = (side: number) => {\n        const p = phase + side;\n        return [swing * Math.sin(p), -going * 0.85 * Math.max(0, Math.cos(p))];\n    };\n    const arm = (side: number, holds: boolean) => {\n        // an arm holding an umbrella stays up; the others swing against the legs\n        if (holds) return [0.5, 1.5];\n        const rest = 0.04 * breath * (1 - going);\n        return [-0.7 * swing * Math.sin(phase + side) + rest, 0.18 + 0.2 * going];\n    };\n    const lift = -(1 - Math.cos(swing * Math.sin(phase))) * LEG * look.height;\n    let left = arm(0, false);\n    let right = arm(Math.PI, look.umbrella);\n    // walking and reading: the left forearm held up before them\n    if ((look.seed * 13.3) % 1 \u003c READING) left = [0.35, 1.45];\n    // standing about, the free hand finds something to do\n    if (!look.umbrella) {\n        const gesture = gestureAt(look.seed, time);\n        const k = gesture.into * (1 - Math.min(1, going * 3));\n        right = right.map((v, i) => v + (gesture.arm[i] - v) * k);\n    }\n    return {\n        angles: [...leg(0), ...leg(Math.PI), ...left, ...right, glance],\n        lift: lift + breath * 0.025 * (1 - going)\n    };\n};',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Mouth, gnashing"
    args={showing(streetExhibits, 'mouth-gnash')}
    argTypes={controlsOf(streetExhibits, 'mouth-gnash')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/visit/street/_stories/Street.exhibits.ts` (id `mouth-gnash`).\n\n**`LatticeSkin`**: Every cell that wears one skin, drawn as a single thin-instanced mesh: however many spires and tendrils there are, they are one draw call. The shader moves them (see `lattice.vertex.wgsl`); this only holds the cells and the few knobs the skin has.\n\n- Where: `src/lib/engine/voxels/lattice/lattice-skin.ts:59`\n- Used by: `src/lib/_storybook/stage/structures.ts`, `src/lib/engine/voxels/figures/jointed-figures.ts`, `src/lib/engine/voxels/figures/movers.ts`, `src/lib/engine/voxels/lattice/place-skin.ts`, `src/lib/visit/arcade/look/arcade-set.ts`, `src/lib/visit/city/metropolis/build/city-parts.ts`\n\n**`packBlocks`**: Thin-instance matrices: the columns are the frame\u0027s axes times the cube\u0027s size, and `w` of the first three carries its data (along, seed, material).\n\n- Where: `src/lib/engine/voxels/town.ts:201`\n- Used by: `src/lib/_storybook/stage/structures.ts`, `src/lib/visit/arcade/look/arcade-set.ts`, `src/lib/visit/city/metropolis/build/circuits.ts`, `src/lib/visit/city/metropolis/build/quay.ts`, `src/lib/visit/city/metropolis/skyline/rampart.ts`, `src/lib/visit/city/metropolis/skyline/waterfront.ts`\n\n**`FLOOR`**: The top of the sea\u0027s floor while it is calm: what the street\u0027s feet stand on.\n\n- Where: `src/lib/visit/street/layout.ts:14`\n- Used by: `src/lib/visit/street/buildings/buildings.ts`, `src/lib/visit/street/buildings/cafe.ts`, `src/lib/visit/street/buildings/chase-alley.ts`, `src/lib/visit/street/buildings/furniture.ts`, `src/lib/visit/street/buildings/lanes.ts`, `src/lib/visit/street/buildings/roofs.ts`\n\n**`STREET_FRAME`**: The street\u0027s own grid: cubes are laid out in `[u, y, s]` and carried into the world here. The cube\u0027s x axis is turned the other way from `u` (a cube is the same either way round), so that it keeps the world\u0027s handedness and its faces stay outward.\n\n- Where: `src/lib/visit/street/layout.ts:84`\n- Used by: `src/lib/visit/street/fx/street-glass.ts`, `src/lib/visit/street/signage/ads.ts`, `src/lib/visit/street/signage/street-holograms.ts`, `src/lib/visit/street/signage/street-neon.ts`, `src/lib/visit/street/street-parts.ts`, `src/lib/visit/street/street-people.ts`'
            },
            source: {
                type: 'code',
                code: 'import { LatticeSkin } from \u0027#lib/engine/voxels/lattice/lattice-skin\u0027;\nimport { packBlocks } from \u0027#lib/engine/voxels/town\u0027;\nimport { FLOOR } from \u0027#lib/visit/street/layout\u0027;\nimport { STREET_FRAME } from \u0027#lib/visit/street/layout\u0027;\nimport { mouthBlocks } from \u0027#lib/visit/street/plunge/mouth\u0027;\n\n    \u0027mouth-gnash\u0027,\n    \u0027Mouth, gnashing\u0027,\n    ({ scene, shaders, voxels }, v) => {\n        const blocks = new Blocks({ origin: [0, FLOOR, 0] });\n        mouthBlocks(blocks, 1);\n        const skin = new LatticeSkin({\n            scene,\n            shaders,\n            voxelManager: voxels,\n            cells: packBlocks(blocks.out, STREET_FRAME),\n            accent: [1, 0.04, 0.07],\n            name: \u0027exhibit-mouth-gnash\u0027,\n            shader: \u0027town\u0027\n        });\n        // burst out already, and held where it hangs over the arcade\n        skin.setBurst(1, 1000);\n        if (!v.gnash) skin.holdStill();\n        return skin;\n    },\n    { position: mawOut, target: mawEye },\n    { thing: \u0027LatticeSkin\u0027, controls: mawControls }\n);\n\n// #lib/engine/voxels/town\nexport const packBlocks = (blocks: readonly Block[], frame: Frame = WORLD_FRAME) => {\n    const matrices = new Float32Array(blocks.length * 16);\n    blocks.forEach((b, i) => {\n        const o = i * 16;\n        const size = b.size * BLOCK_FILL;\n        const at = frame.at(b.at);\n        let [x, z] = [frame.x, frame.z];\n        if (b.turn) {\n            const [c, s] = [Math.cos(b.turn), Math.sin(b.turn)];\n            [x, z] = [\n                [x[0] * c + z[0] * s, 0, x[2] * c + z[2] * s],\n                [z[0] * c - x[0] * s, 0, z[2] * c - x[2] * s]\n            ];\n        }\n        matrices.set([x[0] * size, x[1] * size, x[2] * size, b.along], o);\n        matrices.set([0, size, 0, b.seed], o + 4);\n        matrices.set([z[0] * size, z[1] * size, z[2] * size, b.material + (b.aboard ? ABOARD : 0)], o + 8);\n        matrices.set([at[0], at[1], at[2], 1], o + 12);\n    });\n    return { matrices, count: blocks.length };\n};\n\n// #lib/visit/street/layout\nexport const FLOOR = 0.5;',
                transform: keep
            }
        }
    }}
/>
