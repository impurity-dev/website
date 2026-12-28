/**
 * The Watcher's mouths: rings of voxel teeth round a throat, set in a lip of gum, gnashing. The
 * great one lies under the end of the street, where the shutter and the city beyond it fall, and
 * what you are falling toward when the green portal catches you. Its throat is not voxels but a
 * disc drawn by the `throat` shader (`throat.ts`). The rest break out of the city, tentacles
 * round them: over the arcade's doors as you turn, then one in each later leg of the chase (the street has no other: the one over the arcade follows you the whole length of it), the head
 * brought round to it. The town shader moves them, by the numbers here (`MOUTHS` and `GNASH`,
 * mirrored in `town.vertex.wgsl` and tested equal). Pure.
 */
import type { Vec3Tuple } from '#lib/engine/math/math';
import { rng } from '#lib/core/data/rng';
import { MAW } from '#lib/engine/voxels/figures/maw';
import { inWay } from '#lib/visit/street/town/clearance';
import { PAVED } from '#lib/visit/street/layout';
import { inBore } from '#lib/visit/street/rail/station';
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
    // over the arcade’s doors, there when you turn round; the one mouth of the street, it comes down off the arcade after you (`DESCENT` in fx/pursuit.ts)
    { at: [0, 22, 286], facing: [0, -0.2, -0.97], radius: 7, breaks: { beat: 'seen', after: 0.4 } },
    // high over the canyon, behind the roofs: the first of the two that wake with the second roof (nothing breaks out on the climb, plan 07); `after` is seconds from landing on it
    {
        at: [-96, 56, 82],
        facing: [0, -0.7, -0.7],
        radius: 7.5,
        breaks: { beat: 'chase5', after: 0.15 }
    },
    // in the sky over the roofs, the second of them
    {
        at: [-67, 55, 46],
        facing: [-0.9, -0.3, 0.4],
        radius: 6.5,
        breaks: { beat: 'chase5', after: 1.6 }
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
    thick: [0.12, 0.1, 0.08][i],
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
export const EYES_OF = { lip: 4, across: 7, out: 1.3, scale: 1.4 } as const;

/** How much finer the great mouth's cubes are than a street mouth's (of the same share of its radius). */
const GREAT_FINER = 1.25;

/**
 * The pursuing mouth comes down off the arcade into the street (owner, 2026-12-28: "too high up, it should be following us while we run in
 * the street"): the further it is moved from over the arcade's doors, the lower it hangs, `drop` lower by the time it is `along` along the
 * street. Mirrored in `town.vertex.wgsl` (`DESCENT_*`, tested); its tentacles are built that much higher, so they clear the ways once down.
 */
export const DESCENT = { drop: 6, along: 50 } as const;

/** How far above the pavement a tentacle's cubes stay (the pursuer's, once it has come down). */
const FEELER_FLOOR = 12;

/** The tentacles round a mouth that has broken out: how many, how long and how thick (of the radius). */
const FEELERS = { count: 9, street: 5, long: 2.3, streetLong: 1.7, thick: 0.13, streetThick: 0.14 } as const;

/** Where along a tentacle (of its length) its eyes open, besides the one at its tip. */
const FEELER_EYES = [0.5] as const;

/** Few, big teeth (owner, 2026-12-28: "way too many teeth, it is hard to tell they are even teeth"). A small mouth is drawn with fewer teeth, so each stands apart: one cube makes a tooth, and the gap is as wide again. */
const TOOTH_SPACE = 3.2;

/** A street mouth's fangs are of cubes this size (the grid's smallest), its gum and backing of larger ones. */
const TOOTH_CUBE = 0.75;

/** A street mouth's two rings of teeth (the great one's three are `RINGS`): where rooted (of the radius), how deep, how long, how many cubes across at the root, how many teeth. */
export const STREET_RINGS = [
    { out: 1, deep: 0, long: 0.62, wide: 4, teeth: 6 },
    { out: 0.66, deep: 0.12, long: 0.42, wide: 3, teeth: 4 }
] as const;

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
    // cubes a twenty-eighth of the radius, kept to the grid's sizes; the great one is the same
    // mouth drawn finer, so it has more of everything (`GREAT_FINER`)
    const great = index === 0;
    // the pursuer is built this much higher than it hangs once it has come down
    const pursuer = index === 1;
    const low = pursuer ? DESCENT.drop : 0;
    // a street mouth is drawn in few, large cubes so its teeth, lip and eyes read (owner, 2026-12-28: it was far too busy)
    const size = great ? Math.max(0.75, Math.round(radius / (28 * GREAT_FINER) / 0.75) * 0.75) : Math.max(1.5, Math.round(radius / 5 / 0.75) * 0.75);
    /** Whether a way runs within `sweep` of a point, in any direction (the pursuer is never where you walk: it is the gap behind you, so it is let over every way). */
    const nearWay = (x: number, y: number, z: number, sweep: number) =>
        !great && !pursuer && [-sweep, 0, sweep].some((du) => [-sweep, 0, sweep].some((dy) => [-sweep, 0, sweep].some((ds) => inWay(x + du, y + dy, z + ds))));
    /** A cube `out` from the middle at bearing `turn`, `forward` along its facing; whether it was laid. */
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
        // a tentacle's tip never droops down to where people walk or the ways run, however it whips
        if (material === Material.Feeler && !great && (p[1] < PAVED + FEELER_FLOOR + low || nearWay(p[0], p[1], p[2], (GNASH.writhe + GNASH.grab) * radius))) return false;
        blocks.add(p[0], p[1], p[2], cube, material, seedOf(index, ring, chance), along);
        return true;
    };
    /**
     * A street mouth is drawn plainly (owner, 2026-12-28: "terrible, defined teeth, match the tentacles"): one smooth band of gum, then a ring
     * of long separate fangs, each a straight spike tapering to one cube, and a smaller ring inside, offset between them. Fine cubes
     * (`TOOTH_CUBE`), few of them, a clear gap between every two teeth.
     */
    function streetJaws() {
        STREET_RINGS.forEach(({ out, deep, long, wide, teeth }, r) => {
            const root = out * radius;
            const down = -deep * radius;
            // the gum: a clean band two cubes thick and two deep, even, so the teeth are what stands out of it
            const round = Math.ceil((Math.PI * 2 * root) / size);
            for (let i = 0; i < round; i++)
                for (let k = 0; k < 2; k++) lay((i / round) * Math.PI * 2, root + (k - 0.5) * size, down - size * 0.5, size, Material.Gum, r, k / 2, k * 0.1);
            for (let i = 0; i < teeth; i++) {
                const turn = ((i + 0.5 + r / 2) / teeth) * Math.PI * 2;
                const length = long * radius;
                const steps = Math.ceil(length / (TOOTH_CUBE * 0.9));
                for (let k = 0; k <= steps; k++) {
                    const along = k / steps;
                    const at = root - length * along * 0.85;
                    const forward = down + length * along * 0.55;
                    // a spike: `wide` cubes across at the root, one at the point
                    const half = Math.round(((wide - 1) / 2) * (1 - along));
                    for (let w = -half; w <= half; w++)
                        for (const layer of [0, 1]) lay(turn + (w * TOOTH_CUBE) / at, at, forward + layer * TOOTH_CUBE, TOOTH_CUBE, Material.Tooth, r, along);
                }
            }
        });
    }
    if (!great) streetJaws();
    else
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
            // as many as stand apart: a gap of at least `TOOTH_SPACE` cubes between the middles of two
            const teeth = Math.min(ring.teeth, Math.max(6, Math.floor((Math.PI * 2 * root) / (size * TOOTH_SPACE))));
            for (let i = 0; i < teeth; i++) {
                // hard-edged and alike, as the face is: the rough is in the coarse cells, not in jitter
                const turn = ((i + 0.5 + r / 3) / teeth) * Math.PI * 2;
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
    const lumps = Math.round(radius * (great ? 5 : 2));
    for (let i = 0; i < lumps; i++) {
        const out = radius * (1.05 + random() * random() * 0.45);
        const forward = (random() - 0.5) * (out - radius) * 0.9;
        lay(random() * Math.PI * 2, out, forward, size * (random() < 0.2 ? 2 : 1), Material.Gum, 0, 1);
    }
    // eyes round the lip: each a ring of iris cubes round a slit, set flat on the mouth's face
    const watch = rng(311 + index);
    /** An eye of cubes at `centre`, `facing` out along `n`; `up` is the way its slit runs. */
    const eye = (turn: number, out: number, forward: number, unit: number, along: number, wide: number = EYES_OF.across) => {
        const [c, s] = [Math.cos(turn), Math.sin(turn)];
        const middle = at.map((v, i) => v + a[i] * c * out + b[i] * s * out + n[i] * forward);
        // its slit runs along the lip, its width across it
        const radial: Vec3Tuple = [0, 1, 2].map((i) => a[i] * c + b[i] * s) as Vec3Tuple;
        const tangent = cross(n, radial);
        const half = Math.floor(wide / 2);
        const cubes: { p: number[]; slit: boolean; lid: boolean }[] = [];
        for (let i = -half; i <= half; i++)
            for (let j = -half; j <= half; j++) {
                const d = Math.hypot(i, j);
                if (d > half + 0.4) continue;
                // the slit runs the eye's length, a cube wide (two on a great one); the lid is the outer ring, dark
                const slit = Math.abs(i) <= (half > 2 ? 0.5 : 0) && Math.abs(j) <= half - 1;
                const lid = !slit && d > half - 0.7;
                cubes.push({
                    p: middle.map((v, k) => v + (tangent[k] * i + radial[k] * j) * unit),
                    slit,
                    lid
                });
            }
        // a tentacle's tip eye droops no lower than the tentacle does, and no eye is let into a way,
        // however its tentacle whips
        const sweep = along > 0 ? (GNASH.writhe + GNASH.grab) * radius : 0;
        const near = (x: number, y: number, z: number) => nearWay(x, y, z, sweep);
        if (cubes.some(({ p }) => (along > 0 && !great && p[1] < PAVED + FEELER_FLOOR + low) || near(p[0], p[1], p[2]) || (!great && !pursuer && inBore(p[0], p[1], p[2])))) return;
        for (const { p, slit, lid } of cubes) {
            // which cube it is rides in the ring part of the seed: 0 the iris (filled, lit), 1 the slit, 2 the lid; `along`
            // is how far out on a tentacle (0 on the lip: still)
            blocks.add(p[0], p[1], p[2], unit, Material.Eye, seedOf(index, slit ? 1 : lid ? 2 : 0, watch()), along);
        }
    };
    const phase = watch() * Math.PI * 2;
    const lipEyes = great ? EYES_OF.lip * 3 : EYES_OF.lip;
    for (let i = 0; i < lipEyes; i++) {
        const turn = phase + (i / lipEyes) * Math.PI * 2;
        // a street mouth's eyes are finer than its gum and teeth, and not as wide as the mouth is
        eye(turn, radius * EYES_OF.out, size * 0.5, size * EYES_OF.scale * (great ? 1 : 0.45), 0);
    }
    // what a street mouth has broken out of is behind it: dark flesh, closing it off (the great one's throat is its own)
    if (!great)
        for (let x = -radius; x <= radius; x += size * 1.4)
            for (let y = -radius; y <= radius; y += size * 1.4) {
                const out = Math.hypot(x, y);
                if (out > radius * 1.05) continue;
                lay(Math.atan2(y, x), out, -radius * 0.36, size * 1.5, Material.Gum, 2, 1);
            }
    // and tentacles out of its lip, curling forward and away; a whole one shares its chance, so it
    // moves as one. Their own draws, so changing the rings never moves them
    const feel = rng(222 + index);
    const feelers = great ? FEELERS.count + 3 : FEELERS.street;
    for (let i = 0; i < feelers; i++) {
        const turn = ((i + feel() * 0.5) / feelers) * Math.PI * 2;
        const [chance, bend] = [feel(), feel() - 0.5];
        // the great one's reach less, or they leave the ground it stands in
        const long = (great ? FEELERS.long * 0.45 : FEELERS.streetLong) * radius * (0.7 + feel() * 0.5);
        // a street mouth's are of fine cubes, thick at the root and thinning to one, like the tentacles of the people it came from
        const fs = great ? size : TOOTH_CUBE;
        const steps = Math.ceil(long / (fs * (great ? 0.6 : 0.9)));
        // it grows no further than where it would reach into a way
        let reach = 1;
        for (let k = 0; k <= steps && reach === 1; k++) {
            const along = k / steps;
            const out = radius * 1.05 + long * 0.55 * along;
            const forward = long * 0.7 * Math.sin(along * 2.2);
            const sway = turn + bend * along + Math.sin(along * 7 + chance * 6.28) * 0.12;
            const half = Math.round(((great ? FEELERS.thick : FEELERS.streetThick) * radius * (1 - along)) / fs);
            for (let w = -half; w <= half; w++)
                for (let d = -half; d <= half; d++)
                    if (w * w + d * d <= half * half + 0.5 && !lay(sway + (w * fs) / out, out, forward + d * fs, fs, Material.Feeler, 0, along, chance))
                        reach = Math.min(reach, (k - 1) / steps);
        }
        // eyes down it and one at its tip, all looking back at you
        for (const f of [...FEELER_EYES, 1].filter((f) => f <= reach)) {
            const there = turn + bend * f + Math.sin(f * 7 + chance * 6.28) * 0.12;
            eye(there, radius * 1.05 + long * 0.55 * f, long * 0.7 * Math.sin(f * 2.2), size * (f === 1 ? 1.4 : 1) * (great ? 1 : 0.5), 1, 5);
        }
    }
};
