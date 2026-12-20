/**
 * The Watcher's mouths: rings of voxel teeth round a throat, set in a lip of gum, gnashing. The
 * great one lies under the end of the street, where the shutter and the city beyond it fall, and
 * what you are falling toward when the green portal catches you. Its throat is not voxels but a
 * disc drawn by the `throat` shader (`throat.ts`). The rest break out of the city, tentacles
 * round them: over the arcade's doors as you turn, then one in each later leg of the chase (the first has none, so the one over the arcade is the only one there), the head
 * brought round to it. The town shader moves them, by the numbers here (`MOUTHS` and `GNASH`,
 * mirrored in `town.vertex.wgsl` and tested equal). Pure.
 */
import type { Vec3Tuple } from '#lib/engine/math/math';
import { rng } from '#lib/core/data/rng';
import { MAW } from '#lib/engine/voxels/figures/maw';
import { inWay } from '#lib/visit/street/town/clearance';
import { PAVED } from '#lib/visit/street/layout';
import { Blocks, Material } from '#lib/engine/voxels/town';
import { smoothstep as smooth } from '#lib/engine/math/ease';

/** A mouth: its middle on the street's grid (`[u, y, s]`), the way it faces, and how wide. */
export type Mouth = {
    at: Vec3Tuple;
    facing: Vec3Tuple;
    radius: number;
    /** The beat it breaks out in, and how many seconds into it (none: the great one's own way). */
    breaks?: { beat: string; after: number };
};

/**
 * Every mouth there is, the great one first, then in the order they break out (a test keeps it):
 * a cube's seed says which it is part of (`seedOf`), so there can be sixteen. Each stands in open
 * air in sight of where its leg begins (the city's own twisting buildings swallow anything set
 * against them). Where they are is a draft for the owner.
 */
export const MOUTHS: readonly Mouth[] = [
    { at: [0, -300, -105], facing: [0, 1, 0], radius: 125 },
    // over the arcade’s doors, there when you turn round
    { at: [0, 22, 286], facing: [0, -0.4, -0.9], radius: 5, breaks: { beat: 'seen', after: 0.4 } },
    // over the street past the stall
    {
        at: [-3, 23, 60],
        facing: [-0.1, -0.6, 0.8],
        radius: 5.5,
        breaks: { beat: 'chase2', after: 0.15 }
    },
    // out from behind the left-hand row
    {
        at: [-12, 16, 41],
        facing: [0.4, -0.3, 0.9],
        radius: 5,
        breaks: { beat: 'chase3', after: 0.15 }
    },
    // high over the canyon, looking down at you climb
    {
        at: [-96, 45, 81],
        facing: [0, -0.7, -0.7],
        radius: 7.5,
        breaks: { beat: 'chase4', after: 0.15 }
    },
    // in the sky over the roofs
    {
        at: [-67, 55, 46],
        facing: [-0.9, -0.3, 0.4],
        radius: 6.5,
        breaks: { beat: 'chase5', after: 0.15 }
    },
    // over the arches, where the train comes
    {
        at: [-41, 48, 30],
        facing: [-0.9, -0.3, 0.2],
        radius: 7,
        breaks: { beat: 'chase6', after: 0.15 }
    },
    // over the end of the street
    {
        at: [-1, 34, -7],
        facing: [-0.3, -0.3, 0.9],
        radius: 6.5,
        breaks: { beat: 'chase7', after: 0.15 }
    }
];
export const GREAT = MOUTHS[0];

/**
 * How long a mouth takes to burst out, and how long the head is brought round to one. As it
 * does, it shoves the city out from in front of it, so it is seen: everything within `wide` of
 * its radius (narrowing toward you), as far out as `reach` of it.
 */
export const BURST = {
    out: 0.6,
    seen: 1.3,
    stared: 2.8,
    wide: 3,
    reach: 6,
    stagger: 0.5,
    pull: 0.3
} as const;

/**
 * Which mouth broke out last, and how many seconds ago, for the shader: `ago` says how long ago
 * a mouth's moment was (none: it has not come). With none out, mouth 0.
 */
export const burstAt = (ago: (breaks: NonNullable<Mouth['breaks']>) => number | undefined) => {
    let last: [mouth: number, seconds: number] = [0, 0];
    MOUTHS.forEach(({ breaks }, i) => {
        const seconds = breaks && ago(breaks);
        if (seconds !== undefined && seconds >= 0) last = [i, seconds];
    });
    return last;
};

/**
 * The mouth the head is brought round to, `seconds` into the beat `beat`: its middle on the
 * street's grid, how long that has left and has run. The arcade's is stared at for longer.
 */
export const mouthSeen = (beat: string | undefined, seconds: number) => {
    for (const { at, breaks } of MOUTHS) {
        if (!breaks || breaks.beat !== beat) continue;
        const long = beat === 'seen' ? BURST.stared : BURST.seen;
        const t = seconds - breaks.after;
        if (t >= 0 && t < long) return { at, left: long - t, t };
    }
    return undefined;
};

/**
 * How they bite. Each ring `rate` times a second, a third of a bite behind the one outside it:
 * open until `from` of the way round, shut by `shut`, open again from `part`. A tooth's tip comes
 * `close` of the radius inward and `lift` of it forward. The great one also takes the shutter:
 * every ring shut `chomp` seconds after it gives way, held for `held`.
 */
export const GNASH = {
    rate: 0.8,
    from: 0.55,
    shut: 0.82,
    part: 0.88,
    close: 0.2,
    lift: 0.12,
    chomp: 4.9,
    closing: 0.5,
    held: 1.1,
    /** Its tentacles whip from side to side by `writhe` of the radius, and grab forward by `grab`. */
    writhe: 0.16,
    grab: 0.14,
    /** Seconds the great mouth takes to open, as the shutter goes. */
    opens: 2.5
} as const;

/**
 * Its rings, outermost first: where the teeth are rooted, how deep, how long, how thick, how many.
 * The rings, their reach and their teeth are the Watcher's face (`MAW`), so the street's mouths and
 * the tower's read as one creature; only the depth and thickness are the street's own.
 */
export const RINGS = MAW.rings.map((ring, i) => ({
    out: ring.out,
    deep: [0, 0.14, 0.28][i],
    // a tooth comes in 0.85 of its length, to the ring's own inner edge when it is shut
    long: (ring.out - ring.in) / 0.85,
    thick: [0.14, 0.11, 0.08][i],
    teeth: ring.teeth
}));

/** The throat behind the teeth: how wide (past the gums, so nothing shows through), and how deep, as parts of the radius. */
export const THROAT = { radius: 1.15, deep: 0.4 } as const;

/** How shut ring `ring` is at `time`, 0 (gaping) to 1. */
export const gnashAt = (time: number, ring: number) => {
    const turn = time * GNASH.rate - ring / RINGS.length;
    const k = turn - Math.floor(turn);
    return smooth(GNASH.from, GNASH.shut, k) * (1 - smooth(GNASH.part, 1, k));
};

/** How shut the great mouth is on the shutter, `since` seconds after it gave way. */
export const chompAt = (since: number) =>
    smooth(GNASH.chomp - GNASH.closing, GNASH.chomp, since) * (1 - smooth(GNASH.chomp + GNASH.held, GNASH.chomp + GNASH.held + GNASH.closing, since));

/** How far open the great mouth is, `t` seconds after the shutter gave way (0 to 1; none: not yet). */
export const mouthOpen = (t: number | undefined) => (t === undefined ? 0 : Math.min(1, Math.max(0, t / GNASH.opens)));

/**
 * The eyes of a mouth: how many are set round its lip, how many cubes across each is (an odd
 * number, so it has a middle), and how far out the lip they sit (of the radius). A tentacle's
 * tip carries one too.
 */
export const EYES_OF = { lip: 5, across: 5, out: 1.16 } as const;

/** How far above the pavement a tentacle's cubes stay. */
const FEELER_FLOOR = 12;

/** The tentacles round a mouth that has broken out: how many, how long and how thick (of the radius). */
const FEELERS = { count: 6, long: 1.7, thick: 0.16 } as const;

/** The seed of a cube of mouth `mouth`'s ring `ring`: both can be read back from it. */
export const seedOf = (mouth: number, ring: number, chance: number) => (mouth + (ring + 0.005 + chance * 0.99) / RINGS.length) / 16;

const cross = ([ax, ay, az]: Vec3Tuple, [bx, by, bz]: Vec3Tuple): Vec3Tuple => [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];

const unit = (v: Vec3Tuple) => v.map((k) => k / Math.hypot(...v)) as Vec3Tuple;

/** Two ways across a mouth, at right angles to where it faces and to each other. */
const across = (facing: Vec3Tuple): [Vec3Tuple, Vec3Tuple] => {
    const n = unit(facing);
    const a = unit(cross(n, Math.abs(n[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0]));
    return [a, cross(n, a)];
};

/** The cubes of mouth `index`: each ring's gum and teeth, and the lip round it all. */
export const mouthBlocks = (blocks: Blocks, index: number) => {
    const { at, facing, radius } = MOUTHS[index];
    const n = unit(facing);
    const [a, b] = across(facing);
    const random = rng(91 + index);
    // cubes a twenty-eighth of the radius, kept to the grid's sizes
    const size = Math.max(0.75, Math.round(radius / 28 / 0.75) * 0.75);
    /** A cube `out` from the middle at bearing `turn`, `forward` along its facing. */
    const lay = (
        turn: number,
        out: number,
        forward: number,
        cube: number,
        material: typeof Material.Gum | typeof Material.Tooth | typeof Material.Feeler | typeof Material.Eye,
        ring: number,
        along: number,
        chance = random()
    ) => {
        const [c, s] = [Math.cos(turn) * out, Math.sin(turn) * out];
        const p = at.map((v, i) => v + a[i] * c + b[i] * s + n[i] * forward);
        // a tentacle's tip never droops down to where people walk or the ways run
        if (material === Material.Feeler && p[1] < PAVED + FEELER_FLOOR) return;
        blocks.add(p[0], p[1], p[2], cube, material, seedOf(index, ring, chance), along);
    };
    RINGS.forEach((ring, r) => {
        const root = ring.out * radius;
        const deep = -ring.deep * radius;
        // the gum it is rooted in: a thick band, lumpy, `along` how far out in it
        const round = Math.ceil((Math.PI * 2 * root) / size);
        for (let i = 0; i < round; i++)
            for (let k = 0; k < 4; k++) {
                const turn = ((i + random() * 0.6) / round) * Math.PI * 2;
                const swell = Math.sin(turn * 9 + r) * size * 0.7;
                lay(turn, root + k * size, deep - random() * size * 1.5 + swell, size, Material.Gum, r, k / 4);
            }
        // the teeth: solid fangs tapering from the gum in toward the middle and forward, gaps
        // between them, no two alike
        for (let i = 0; i < ring.teeth; i++) {
            // hard-edged and alike, as the face is: the rough is in the coarse cells, not in jitter
            const turn = ((i + 0.5 + r / 3) / ring.teeth) * Math.PI * 2;
            const long = ring.long * radius;
            const wide = ring.thick * radius;
            const steps = Math.ceil(long / (size * 0.7));
            for (let k = 0; k <= steps; k++) {
                const along = k / steps;
                const out = root - long * along * 0.85;
                const forward = deep + long * along * 0.5;
                const half = Math.round((wide * (1 - along)) / size);
                for (let w = -half; w <= half; w++)
                    for (const layer of [0, 1])
                        lay(
                            turn + (w * size * 0.85) / out,
                            out,
                            // ridged down its middle
                            forward + (layer + (Math.abs(w) < half / 2 ? 1 : 0)) * size * 0.8,
                            size,
                            Material.Tooth,
                            r,
                            along
                        );
            }
        }
    });
    // the lip: broken flesh out past the outer ring, thinning away
    const lumps = Math.round(radius * 5);
    for (let i = 0; i < lumps; i++) {
        const out = radius * (1.05 + random() * random() * 0.45);
        const forward = (random() - 0.5) * (out - radius) * 0.9;
        lay(random() * Math.PI * 2, out, forward, size * (random() < 0.2 ? 2 : 1), Material.Gum, 0, 1);
    }
    // eyes round the lip: each a ring of iris cubes round a slit, set flat on the mouth's face
    const watch = rng(311 + index);
    /** An eye of cubes at `centre`, `facing` out along `n`; `up` is the way its slit runs. */
    const eye = (turn: number, out: number, forward: number, unit: number, along: number) => {
        const [c, s] = [Math.cos(turn), Math.sin(turn)];
        const middle = at.map((v, i) => v + a[i] * c * out + b[i] * s * out + n[i] * forward);
        // its slit runs along the lip, its width across it
        const radial: Vec3Tuple = [0, 1, 2].map((i) => a[i] * c + b[i] * s) as Vec3Tuple;
        const tangent = cross(n, radial);
        const half = Math.floor(EYES_OF.across / 2);
        const cubes: { p: number[]; slit: boolean }[] = [];
        for (let i = -half; i <= half; i++)
            for (let j = -half; j <= half; j++) {
                const d = Math.hypot(i, j);
                if (d > half + 0.4) continue;
                const slit = i === 0 && Math.abs(j) <= half - 1;
                // the lid: the outer ring dark, the iris lit, the slit black
                if (!slit && d < half - 0.6) continue;
                cubes.push({
                    p: middle.map((v, k) => v + (tangent[k] * i + radial[k] * j) * unit),
                    slit
                });
            }
        // a tentacle's tip eye droops no lower than the tentacle does, and no eye is let into a way,
        // however its tentacle whips
        const sweep = along > 0 ? (GNASH.writhe + GNASH.grab) * radius : 0;
        const near = (x: number, y: number, z: number) =>
            [-sweep, 0, sweep].some((du) => [-sweep, 0, sweep].some((dy) => [-sweep, 0, sweep].some((ds) => inWay(x + du, y + dy, z + ds))));
        if (cubes.some(({ p }) => (along > 0 && p[1] < PAVED + FEELER_FLOOR) || near(p[0], p[1], p[2]))) return;
        for (const { p, slit } of cubes) {
            // which cube it is rides in the ring part of the seed: 0 the iris, 1 the slit; `along`
            // is how far out on a tentacle (0 on the lip: still)
            blocks.add(p[0], p[1], p[2], unit, Material.Eye, seedOf(index, slit ? 1 : 0, watch()), along);
        }
    };
    const phase = watch() * Math.PI * 2;
    for (let i = 0; i < EYES_OF.lip; i++) {
        const turn = phase + (i / EYES_OF.lip) * Math.PI * 2;
        eye(turn, radius * EYES_OF.out, size * 0.5, size * 1.1, 0);
    }
    if (index === 0) return;
    // what it has broken out of is behind it: dark flesh, closing it off
    for (let x = -radius; x <= radius; x += size * 1.4)
        for (let y = -radius; y <= radius; y += size * 1.4) {
            const out = Math.hypot(x, y);
            if (out > radius * 1.05) continue;
            lay(Math.atan2(y, x), out, -radius * 0.36, size * 1.5, Material.Gum, 2, 1);
        }
    // and tentacles out of its lip, curling forward and away; a whole one shares its chance, so it
    // moves as one. Their own draws, so changing the rings never moves them
    const feel = rng(222 + index);
    for (let i = 0; i < FEELERS.count; i++) {
        const turn = ((i + feel() * 0.5) / FEELERS.count) * Math.PI * 2;
        const [chance, bend] = [feel(), feel() - 0.5];
        const long = FEELERS.long * radius * (0.7 + feel() * 0.5);
        const steps = Math.ceil(long / (size * 0.6));
        for (let k = 0; k <= steps; k++) {
            const along = k / steps;
            const out = radius * 1.05 + long * 0.55 * along;
            const forward = long * 0.7 * Math.sin(along * 2.2);
            const sway = turn + bend * along + Math.sin(along * 7 + chance * 6.28) * 0.12;
            const half = Math.round((FEELERS.thick * radius * (1 - along)) / size);
            for (let w = -half; w <= half; w++)
                for (let d = -half; d <= half; d++)
                    if (w * w + d * d <= half * half + 0.5) lay(sway + (w * size) / out, out, forward + d * size, size, Material.Feeler, 0, along, chance);
        }
        // an eye at its tip, looking back at you
        const tip = turn + bend + Math.sin(7 + chance * 6.28) * 0.12;
        eye(tip, radius * 1.05 + long * 0.55, long * 0.7 * Math.sin(2.2), size * 1.2, 1);
    }
};
