/**
 * The city's outer wall, round the side we walk (the east region): without it the wards stand
 * on open water with nothing behind them. Three tiers, each set back from the one under it: a
 * sea bastion of lit arches with a lamplit promenade, a lived-in storey of windows, hung rooms
 * and adverts, and a crest of merlons and masts. Buttresses divide it into bays, no two
 * neighbours the same height, with a bastion tower at every turn. Open at the harbour's end,
 * where you come in; boats and roads pass through gates. Pure: cubes in the world.
 */
import { box, putter, type Put } from '#lib/engine/voxels/facade';
import { rng, seedOf } from '#lib/core/data/rng';
import { Blocks, Material, packBlocks, type Block, type MaterialId } from '#lib/engine/voxels/town';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { lengthOf, along, STREETS } from '#lib/visit/city/metropolis/nav/plan';
import { deckPoint, SKYWAY } from '#lib/visit/city/metropolis/wards/streets';
import { LANES } from '#lib/visit/city/metropolis/life/city-traffic';

type Point = readonly [number, number];

export const RAMPART = {
    /**
     * The inner face's line (`x, z`), from the harbour's north shoulder round to its south one.
     * Outward is to the left of travel. It steps out round the tower, and round the canals and
     * the yards.
     */
    line: [
        [-680, 147],
        [-294, 147],
        [-294, 294],
        [-108, 294],
        [-108, 147],
        [480, 147],
        [480, -318],
        [76, -318],
        [76, -117],
        [-680, -117]
    ] as readonly Point[],
    foot: -9,
    /** Each tier: how far back it starts and ends from the line, and how high it may top out. */
    tiers: [
        { d0: 0, d1: 39, top: [15, 27] },
        { d0: 15, d1: 36, top: [36, 60] },
        { d0: 27, d1: 36, top: [66, 99] }
    ],
    /** About how long a bay is, between buttresses. */
    bay: 39,
    /** How far out the masts and roof houses of the crest stand. */
    spine: 31.5,
    /** The bastions' height, lowest to highest. */
    tower: [90, 129]
} as const;

/** The bulk's cube, and the cube of what stands off it. */
const B = 3;
const D = 1.5;

export type Bay = {
    run: number;
    s0: number;
    s1: number;
    /** The top of each tier. */
    tops: [number, number, number];
    seed: number;
};

const runs = RAMPART.line.slice(1).map((to, i) => {
    const from = RAMPART.line[i];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const dir: Point = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
    return { from, long, dir, out: [-dir[1], dir[0]] as Point };
});

/** Where `s` along a run and `d` out from its line is, in the world. */
const world = (run: number, s: number, d: number): Point => {
    const { from, dir, out } = runs[run];
    return [from[0] + dir[0] * s + out[0] * d, from[1] + dir[1] * s + out[1] * d];
};

export const BAYS: readonly Bay[] = (() => {
    const random = rng(71);
    const out: Bay[] = [];
    let last = [0, 0, 0];
    runs.forEach(({ long }, run) => {
        const count = Math.max(1, Math.round(long / RAMPART.bay));
        for (let i = 0; i < count; i++) {
            const tops = RAMPART.tiers.map(({ top: [low, high] }, k) => {
                const steps = (high - low) / B;
                let top = low + B * Math.floor(random() * (steps + 1));
                if (top === last[k]) top = top === high ? low : top + B;
                return top;
            }) as Bay['tops'];
            last = tops;
            out.push({
                run,
                s0: (long * i) / count,
                s1: (long * (i + 1)) / count,
                tops,
                seed: random()
            });
        }
    });
    return out;
})();

// ── what passes through ──────────────────────────────────────────────────────

type Gate = { at: Vec3Tuple; half: number; below: number; above: number };

/** How far from the line a lane or a road can be and still meet the wall. */
const MEETS = 60;

const nearLine = (x: number, z: number) =>
    runs.some(({ from, dir, out, long }) => {
        const [dx, dz] = [x - from[0], z - from[1]];
        const s = dx * dir[0] + dz * dir[1];
        const d = dx * out[0] + dz * out[1];
        return s > -MEETS && s < long + MEETS && d > -MEETS / 2 && d < MEETS;
    });

/** Points along every boat's lane and every road's deck where they cross the wall. */
export const GATES: readonly Gate[] = (() => {
    const out: Gate[] = [];
    const step = 3;
    for (const lane of LANES)
        for (let s = 0; s <= lengthOf(lane); s += step) {
            const [x, , z] = along(lane, s);
            if (nearLine(x, z)) out.push({ at: [x, 0, z], half: 13, below: 12, above: 18 });
        }
    for (const street of STREETS) {
        if (SKYWAY[street.kind] === SKYWAY.walk) continue;
        for (let s = 0; s <= lengthOf(street.path); s += step) {
            const { at } = deckPoint(street, s);
            if (nearLine(at[0], at[2])) out.push({ at, half: 12, below: 9, above: 15 });
        }
    }
    return out;
})();

/** Whether a cube there would be in the way of something passing through. */
export const inGate = (x: number, y: number, z: number) =>
    GATES.some(
        (g) =>
            y > g.at[1] - g.below &&
            y < g.at[1] + g.above &&
            // the arch narrows toward its crown
            Math.hypot(x - g.at[0], z - g.at[2]) < g.half * (1 - 0.35 * Math.max(0, (y - g.at[1]) / g.above) ** 2)
    );

// ── the building of it ───────────────────────────────────────────────────────

/** Lays on a run's own grid: `s` along, `y` up, `d` out. */
type Lay = (s: number, y: number, d: number, material: MaterialId, size?: number) => void;

const layOn =
    (put: Put, run: number): Lay =>
    (s, y, d, material, size = B) => {
        const [x, z] = world(run, s, d);
        put(x, y, z, material, size);
    };

/** The middles of cubes of side `size` from `a` to `b`. */
const span = (a: number, b: number, size = B) => Array.from({ length: Math.max(0, Math.round((b - a) / size)) }, (_, i) => a + size * (i + 0.5));

const lit = (r: number): MaterialId => (r < 0.22 ? Material.Warm : r < 0.32 ? Material.Cool : Material.Glass);

/** The shell of one tier of one bay: two faces, the ends, and the terrace on top. */
const shell = (lay: Lay, { s0, s1 }: Bay, { d0, d1 }: { d0: number; d1: number }, y0: number, y1: number, face: (c: number, r: number, y: number) => MaterialId | undefined) => {
    const ss = span(s0, s1);
    const ys = span(y0, y1);
    ss.forEach((s, c) =>
        ys.forEach((y, r) => {
            const inner = face(c, r, y);
            // a hole in the face has its back a cube further in
            if (inner !== undefined) lay(s, y, d0 + B / 2, inner);
            lay(s, y, d1 - B / 2, r === ys.length - 1 ? Material.Stone : Material.Concrete);
        })
    );
    for (const s of [s0 + B / 2, s1 - B / 2]) for (const y of ys) for (const d of span(d0, d1)) lay(s, y, d, Material.Concrete);
    for (const s of ss) for (const d of span(d0, d1)) lay(s, y1 - B / 2, d, Material.Roof);
};

/** A kerb of stone, a rail on posts, and a lamp now and then along a terrace's inner edge. */
const rail = (lay: Lay, { s0, s1 }: Bay, d: number, y: number) => {
    span(s0, s1, D).forEach((s, i) => {
        lay(s, y - D / 2, d - D / 2, Material.Stone, D);
        lay(s, y + D * 1.5, d + D / 2, Material.Metal, D);
        if (i % 3 === 0) lay(s, y + D / 2, d + D / 2, Material.Metal, D);
        if (i % 9 === 4) {
            for (let k = 2; k < 5; k++) lay(s, y + D * (k + 0.5), d + D / 2, Material.Metal, D);
            lay(s, y + D * 5.5, d + D / 2, Material.Lantern, D);
        }
    });
};

/** The sea bastion: a battered foot, and tall arches with light deep in them. */
const bastion = (lay: Lay, bay: Bay) => {
    const [top] = bay.tops;
    const tier = RAMPART.tiers[0];
    const random = rng(seedOf(bay));
    const arches = new Map<number, MaterialId>();
    shell(lay, bay, tier, RAMPART.foot, top, (c, _, y) => {
        const column = (c - 1) % 4;
        const arch = Math.floor((c - 1) / 4);
        const open = c > 0 && column < 2 && y > 3 && y < top - 6;
        if (!open) return y > top - B ? Material.Stone : Material.Concrete;
        if (!arches.has(arch)) arches.set(arch, random() < 0.55 ? Material.Warm : Material.Glass);
        lay(bay.s0 + B * (c + 0.5), y, tier.d0 + B * 1.5, arches.get(arch)!);
        return undefined;
    });
    // the batter: two steps out into the water
    for (const s of span(bay.s0, bay.s1)) {
        for (const y of span(RAMPART.foot, 3)) lay(s, y, tier.d0 - B / 2, Material.Stone);
        for (const y of span(RAMPART.foot, -3)) lay(s, y, tier.d0 - B * 1.5, Material.Concrete);
    }
    rail(lay, bay, tier.d0, top);
    // every other bay's lip is lit, so the step reads from far off
    if (bay.seed < 0.5) for (const s of span(bay.s0, bay.s1, D)) lay(s, top - D * 1.5, tier.d0 - D / 2, Material.Neon, D);
};

/** The lived-in tier: rows of windows, a band of neon under its crown, hung rooms and adverts. */
const quarters = (lay: Lay, bay: Bay) => {
    const [y0, top] = bay.tops;
    const tier = RAMPART.tiers[1];
    const random = rng(seedOf(bay, 1));
    shell(lay, bay, tier, y0, top, (c, r, y) => {
        if (y > top - B) return Material.Stone;
        if (c === 0 || r % 3 !== 1 || c % 3 === 0) return Material.Concrete;
        return lit(random());
    });
    for (const s of span(bay.s0, bay.s1, D)) lay(s, top - D * 2.5, tier.d0 - D / 2, Material.Neon, D);

    const wide = bay.s1 - bay.s0;
    const dress = random();
    if (dress < 0.4) {
        // a room hung out over the promenade, on two arms
        const s = bay.s0 + 6 + random() * (wide - 18);
        const y = y0 + 9;
        for (const c of span(s, s + 12, D)) {
            for (const yy of span(y, y + 9, D)) {
                const window = yy > y + 3 && yy < y + 7.5 && c > s + 1.5 && c < s + 10.5;
                lay(c, yy, tier.d0 - 5.25, window ? lit(random() * 0.4) : Material.Awning, D);
                if (c < s + D || c > s + 12 - D) for (const d of span(tier.d0 - 4.5, tier.d0, D)) lay(c, yy, d, Material.Awning, D);
            }
            for (const d of span(tier.d0 - 6, tier.d0, D)) {
                lay(c, y + 9.75, d, Material.Roof, D);
                lay(c, y - D / 2, d, Material.Trim, D);
            }
        }
    } else if (dress < 0.65) {
        // an advert, framed
        const s = bay.s0 + 4.5;
        const [w, h] = [Math.min(21, wide - 9), 12];
        for (const c of span(s, s + w, D))
            for (const y of span(y0 + 4.5, y0 + 4.5 + h, D)) {
                const frame = c < s + D || c > s + w - D || y < y0 + 6 || y > y0 + 3 + h;
                lay(c, y, tier.d0 - D / 2, frame ? Material.Trim : Material.Billboard, D);
            }
    }
};

/** The crest: a thinner wall of slits, merlons along it, and a mast or a roof house. */
const crest = (lay: Lay, bay: Bay) => {
    const [, y0, top] = bay.tops;
    const tier = RAMPART.tiers[2];
    const random = rng(seedOf(bay, 2));
    shell(lay, bay, tier, y0, top, (c, r) => (c % 4 === 2 && r % 3 !== 0 ? lit(random() * 0.8) : Material.Concrete));
    rail(lay, bay, RAMPART.tiers[1].d0, y0);
    span(bay.s0, bay.s1).forEach((s, c) => {
        if (c % 2) return;
        lay(s, top + B / 2, tier.d0 + B / 2, Material.Stone);
    });
    const s = bay.s0 + 9 + random() * (bay.s1 - bay.s0 - 18);
    if (random() < 0.5) {
        const high = 12 + random() * 15;
        for (const y of span(top, top + high, D)) lay(s, y, RAMPART.spine, Material.Metal, D);
        for (const ds of span(-4.5, 4.5, D)) lay(s + ds, top + high * 0.7, RAMPART.spine, Material.Trim, D);
        lay(s, top + high + D / 2, RAMPART.spine, Material.Neon, D);
    } else {
        for (const c of span(s - 4.5, s + 4.5)) for (const y of span(top, top + 6)) lay(c, y, RAMPART.spine, y > top + 3 ? Material.Roof : lit(0.1));
    }
};

/** A buttress between two bays: stepped back as it climbs, a lantern at its head. */
const buttress = (lay: Lay, bay: Bay) => {
    const [low, mid] = bay.tops;
    const s = bay.s0;
    const step = (d: number, y0: number, y1: number, back: number) => {
        for (const ds of [-B / 2, B / 2]) for (const y of span(y0, y1)) for (const dd of span(d, back)) lay(s + ds, y, dd, y > y1 - B ? Material.Stone : Material.Concrete);
    };
    step(-9, RAMPART.foot, 9, 0);
    step(-6, 9, low + 3, 0);
    step(9, low, mid + 6, 15);
    for (let y = 12; y < low; y += D) lay(s, y, -6 - D / 2, Material.Neon, D);
    lay(s, mid + 6 + D / 2, 9 + D / 2, Material.Lantern, D);
};

export type Tower = { at: Point; high: number; seed: number };

/** A bastion at every turn of the line, and at its two ends. */
export const TOWERS: readonly Tower[] = (() => {
    const random = rng(73);
    const [low, high] = RAMPART.tower;
    return RAMPART.line.map((_, i): Tower => {
        const run = Math.min(i, runs.length - 1);
        const s = i === runs.length ? runs[run].long : 0;
        return { at: world(run, s, 18), high: low + random() * (high - low), seed: random() };
    });
})();

/** A tower of three drums, each narrower, a band of light between, a lit lantern room on top. */
export const tower = (blocks: Blocks, t: Tower) => {
    const put = putter(blocks, t.seed, t.high, RAMPART.foot);
    const random = rng(seedOf(t));
    const [x, z] = t.at;
    const drums = [
        { half: 21, y0: RAMPART.foot, y1: 27 },
        { half: 15, y0: 27, y1: t.high * 0.7 },
        { half: 10.5, y0: t.high * 0.7, y1: t.high }
    ];
    for (const { half, y0, y1 } of drums) {
        const ys = span(y0, y1);
        const across = span(-half, half);
        ys.forEach((y, r) =>
            across.forEach((a, c) => {
                const window = r % 3 === 1 && c % 3 === 1;
                const material = r === ys.length - 1 ? Material.Stone : window ? lit(random()) : Material.Concrete;
                // the corners are cut, so it reads round
                if (c === 0 || c === across.length - 1) return;
                put(x + a, y, z - half + B / 2, material, B);
                put(x + a, y, z + half - B / 2, material, B);
                put(x - half + B / 2, y, z + a, material, B);
                put(x + half - B / 2, y, z + a, material, B);
            })
        );
        const roof = y0 + ys.length * B - B / 2;
        box(put, [x - half, x + half], [roof - B / 2, roof + B / 2], [z - half, z + half], Material.Roof, B);
        for (const a of span(-half - D, half + D, D)) {
            put(x + a, roof, z - half - D / 2, Material.Neon, D);
            put(x + a, roof, z + half + D / 2, Material.Neon, D);
            put(x - half - D / 2, roof, z + a, Material.Neon, D);
            put(x + half + D / 2, roof, z + a, Material.Neon, D);
        }
    }
    box(put, [x - 4.5, x + 4.5], [t.high, t.high + 6], [z - 4.5, z + 4.5], Material.Warm, B, true);
    box(put, [x - 6, x + 6], [t.high + 6, t.high + 9], [z - 6, z + 6], Material.Roof, B);
    for (let y = t.high + 9; y < t.high + 24; y += D) put(x, y, z, Material.Metal, D);
    put(x, t.high + 24, z, Material.Neon, D);
};

/** Every cube of the wall, in the world. */
export const rampartBlocks = (): Block[] => {
    const blocks = new Blocks({ origin: [0, RAMPART.foot, 0] });
    blocks.keepOut = inGate;
    // the towers first: the first cube in a slot keeps it
    for (const t of TOWERS) tower(blocks, t);
    for (const bay of BAYS) wallBay(blocks, bay);
    return blocks.out;
};

/** One bay of the wall: its buttress, bastion, quarters and crest. */
export const wallBay = (blocks: Blocks, bay: Bay) => {
    const lay = layOn(putter(blocks, bay.seed, bay.tops[2], RAMPART.foot), bay.run);
    if (bay.s0 > 0) buttress(lay, bay);
    bastion(lay, bay);
    quarters(lay, bay);
    crest(lay, bay);
};

let memo: ReturnType<typeof packBlocks> | undefined;

/** The wall's cubes, packed for the town shader. */
export const rampartCubes = () => (memo ??= packBlocks(rampartBlocks()));
