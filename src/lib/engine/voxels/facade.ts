/**
 * The voxel city's building kit: a building with a dressed front (bays of windows, some lit,
 * bands, sills, a shopfront or shutter, neon, balconies, a fire escape, air conditioners, a
 * drainpipe), solid sides and back, and a crowded roof (a tank, an antenna, a dish). Laid on a
 * grid of its own (`u` across its street, `y` up, `s` along it), so a street, a quay or a ward
 * places it where it wants. Pure: no two alike, from a seed.
 */
import { CellGrid } from '#lib/core/data/cell-grid';
import { rng, seedOf } from '#lib/core/data/rng';
import { Blocks, Material, type MaterialId } from './town';

/** The fine cube, seen up close (a person is about eight of them tall), and the coarse one. */
export const FINE = 0.75;

export const COARSE = 1.5;

/** A storey, in fine rows (9.75 units: a door is a little taller than a person). */
export const STOREY_ROWS = 13;

export const STOREY = STOREY_ROWS * FINE;

/** A cube on a building's grid: `u` across, `y` up, `s` along. */
export type Put = (u: number, y: number, s: number, material: MaterialId, size?: number) => void;

/** Lays cubes of one structure, its light swelling from `floor` up to `top`. */
export const putter =
    (blocks: Blocks, seed: number, top: number, floor: number): Put =>
    (u, y, s, material, size = FINE) =>
        blocks.add(u, y, s, size, material, seed, (y - floor) / Math.max(1, top - floor));

/** Fill a box of cubes, every slot or (`hollow`) only its outside. */
export const box = (put: Put, [u0, u1]: [number, number], [y0, y1]: [number, number], [s0, s1]: [number, number], material: MaterialId, size = FINE, hollow = false) => {
    const steps = (a: number, b: number) => {
        const out: number[] = [];
        const [lo, hi] = a < b ? [a, b] : [b, a];
        for (let v = lo + size / 2; v < hi + 1e-6; v += size) out.push(v);
        return out;
    };
    const us = steps(u0, u1);
    const ys = steps(y0, y1);
    const ss = steps(s0, s1);
    us.forEach((u, i) =>
        ys.forEach((y, j) =>
            ss.forEach((s, k) => {
                const edge = i === 0 || i === us.length - 1 || j === 0 || j === ys.length - 1 || k === 0 || k === ss.length - 1;
                if (!hollow || edge) put(u, y, s, material, size);
            })
        )
    );
};

/** Where a building stands: the floor under it, and its front's line across its street. */
export type Ground = { floor: number; face: number };

/** How a building's front is dressed. */
export type Style = {
    /** Windows in a bay, in fine cubes, and the pier between bays. */
    window: number;
    pier: number;
    /** Paler bands at each floor. */
    bands: boolean;
    balconies: boolean;
    fireEscape: boolean;
    /** A drainpipe down one edge. */
    pipe: boolean;
    /** The storey from which the front steps back, if it does. */
    setback?: number;
    shop: 'glass' | 'shutter';
    /** Neon tubes up an edge and along the first floor. */
    neon: boolean;
    /** On the roof. */
    tank: boolean;
    antenna: boolean;
    dish: boolean;
};

/** A building of the street's two rows. */
export type Building = {
    side: 1 | -1;
    /** From and to, along the street. */
    s0: number;
    s1: number;
    storeys: number;
    /** How deep it is, back from its front. */
    depth: number;
    seed: number;
    style: Style;
};

export const styleOf = (random: () => number, storeys: number): Style => {
    const balconies = random() < 0.35;
    return {
        window: 3 + Math.floor(random() * 3),
        pier: 2 + Math.floor(random() * 2),
        bands: random() < 0.6,
        balconies,
        fireEscape: !balconies && random() < 0.45,
        pipe: random() < 0.6,
        setback: random() < 0.35 ? Math.max(3, storeys - 2 - Math.floor(random() * 2)) : undefined,
        shop: random() < 0.55 ? 'glass' : 'shutter',
        neon: random() < 0.6,
        tank: random() < 0.55,
        antenna: random() < 0.6,
        dish: random() < 0.35
    };
};

/**
 * One building: a dressed front, solid sides, back and roof, and its rooftop. It stands on
 * `floor`, its front on the line `face` across from the middle of its street (on its `side`),
 * laid on the grid of its blocks (`u` across, `s` along).
 */
export const building = (blocks: Blocks, b: Building, { floor, face }: Ground) => {
    const rowY = (r: number) => floor + (r + 0.5) * FINE;
    const { side, style } = b;
    const random = rng(seedOf(b));
    const rows = b.storeys * STOREY_ROWS;
    const top = floor + rows * FINE;
    const put = putter(blocks, b.seed, top, floor);
    const cols = Math.floor((b.s1 - b.s0) / FINE);
    const colS = (c: number) => b.s0 + (c + 0.5) * FINE;
    // how far the front stands back from the street's wall line at storey `k`
    const inset = (k: number) => (style.setback !== undefined && k >= style.setback ? 3 * FINE : 0);
    const faceU = (k: number, out = 0) => side * (face + inset(k) + FINE / 2 - out * FINE);

    // the bays: a margin of pier at each end, then windows and piers in turn, centred
    const bay = style.window + style.pier;
    const inner = cols - 2 * 2;
    const bays = Math.max(1, Math.floor((inner + style.pier) / bay));
    const used = bays * bay - style.pier;
    const first = 2 + Math.floor((inner - used) / 2);
    const windowAt = (c: number) => {
        const i = c - first;
        if (i < 0 || i >= used) return -1;
        return i % bay < style.window ? Math.floor(i / bay) : -1;
    };
    // what each window shows: most dark, some lit warm, a few lit cool
    const lights = new CellGrid<MaterialId>();
    const lightOf = (k: number, w: number) =>
        lights.ensure(k, w, () => {
            const r = random();
            return r < 0.26 ? Material.Warm : r < 0.36 ? Material.Cool : Material.Glass;
        });

    for (let c = 0; c < cols; c++) {
        const s = colS(c);
        const w = windowAt(c);
        const windowEdge = w >= 0 && (windowAt(c - 1) !== w || windowAt(c + 1) !== w);
        const pilaster = c < 2 || c >= cols - 2;
        for (let r = 0; r < rows; r++) {
            const k = Math.floor(r / STOREY_ROWS);
            const rr = r % STOREY_ROWS;
            const y = rowY(r);
            const u = faceU(k);
            if (k === 0) {
                // the ground storey: a shopfront between pilasters, a lintel over it
                if (pilaster || rr >= 10) {
                    put(u, y, s, rr === 10 || pilaster ? Material.Stone : Material.Concrete);
                    continue;
                }
                if (style.shop === 'shutter') {
                    put(u + side * FINE, y, s, rr % 2 ? Material.Awning : Material.Trim);
                } else {
                    const mullion = (c - 2) % 5 === 0 || rr === 0 || rr === 9;
                    if (mullion) put(u, y, s, Material.Trim);
                    else put(u + side * FINE, y, s, (c + b.storeys) % 3 ? Material.Warm : Material.Cool);
                }
                continue;
            }
            // a floor's band, the sill row, the windows, and the wall over them
            if (w < 0 || rr < 3 || rr > 9) {
                const band = style.bands && rr === 0;
                put(u, y, s, pilaster || band ? Material.Stone : Material.Concrete);
                // the sill stands out under each window
                if (rr === 2 && w >= 0) put(faceU(k, 1), y, s, Material.Stone);
                continue;
            }
            if (windowEdge || rr === 3 || rr === 9) {
                put(u, y, s, Material.Trim);
                continue;
            }
            // the glass sits one cube in from the face
            put(u + side * FINE, y, s, lightOf(k, w));
        }
    }

    // neon: a tube up one edge, and one along the first floor, standing off the wall
    if (style.neon) {
        const c = random() < 0.5 ? 0 : cols - 1;
        for (let r = STOREY_ROWS; r < rows; r++) put(faceU(Math.floor(r / STOREY_ROWS), 1), rowY(r), colS(c), Material.Neon);
        for (let c2 = 1; c2 < cols - 1; c2++) put(faceU(1, 1), rowY(STOREY_ROWS), colS(c2), Material.Neon);
    }

    // over the shopfront, an awning sloping out
    if (style.shop === 'glass') for (let c = 2; c < cols - 2; c++) for (let d = 1; d <= 3; d++) put(faceU(0, d), rowY(10) + 0.5 - d * 0.35, colS(c), Material.Awning);

    // where the front steps back: a ledge with a rail
    if (style.setback !== undefined && style.setback < b.storeys) {
        const y = rowY(style.setback * STOREY_ROWS) - FINE;
        for (let c = 0; c < cols; c++) {
            for (let d = 0; d < 3; d++) put(side * (face + FINE / 2 + d * FINE), y, colS(c), Material.Stone);
            if (c % 2 === 0) put(side * (face + FINE / 2), y + FINE, colS(c), Material.Metal);
            put(side * (face + FINE / 2), y + 2 * FINE, colS(c), Material.Metal);
        }
    }

    // balconies on every other bay, a slab and a rail
    if (style.balconies)
        for (let k = 1; k < b.storeys; k++)
            for (let w = 0; w < bays; w += 2) {
                const c0 = first + w * bay - 1;
                const c1 = c0 + style.window + 1;
                const base = k * STOREY_ROWS;
                for (let c = c0; c <= c1; c++) {
                    const s = colS(c);
                    for (let d = 1; d <= 2; d++) put(faceU(k, d), rowY(base), s, Material.Stone);
                    put(faceU(k, 2), rowY(base + 2), s, Material.Metal);
                    if (c === c0 || c === c1 || c % 2 === 0) put(faceU(k, 2), rowY(base + 1), s, Material.Metal);
                }
            }

    // a fire escape: a landing at each floor over two bays, a rail, and a ladder down
    if (style.fireEscape && bays >= 2)
        for (let k = 1; k < b.storeys; k++) {
            const c0 = first - 1;
            const c1 = Math.min(cols - 3, first + 2 * bay);
            const base = k * STOREY_ROWS;
            for (let c = c0; c <= c1; c++) {
                const s = colS(c);
                for (let d = 1; d <= 3; d++) put(faceU(k, d), rowY(base), s, Material.Metal);
                put(faceU(k, 3), rowY(base + 3), s, Material.Metal);
                if (c % 3 === 0) {
                    put(faceU(k, 3), rowY(base + 1), s, Material.Metal);
                    put(faceU(k, 3), rowY(base + 2), s, Material.Metal);
                }
            }
            // the ladder runs down to the landing below, a rung a row
            for (let i = 1; i < STOREY_ROWS; i++) put(faceU(k, 2), rowY(base - i), colS(c1 - 1 - Math.floor(i / 2)), Material.Trim);
        }

    // air conditioners under some windows, hung off the wall
    for (let k = 1; k < b.storeys; k++)
        for (let w = 0; w < bays; w++) {
            if (style.balconies && w % 2 === 0) continue;
            if (random() > 0.3) continue;
            const c = first + w * bay + (random() < 0.5 ? 0 : style.window - 2);
            const base = k * STOREY_ROWS;
            for (let dc = 0; dc < 2; dc++)
                for (let dr = 0; dr < 2; dr++) for (let d = 1; d <= 2; d++) put(faceU(k, d), rowY(base + dr), colS(c + dc), d === 2 && dr === 0 ? Material.Trim : Material.Metal);
        }

    // a drainpipe down the edge, out from the wall
    if (style.pipe) {
        const c = random() < 0.5 ? 1 : cols - 2;
        for (let r = 0; r < rows; r++) put(faceU(Math.floor(r / STOREY_ROWS), 1), rowY(r), colS(c), Material.Metal);
    }

    // sides, back and roof: solid, so nothing is seen through; coarse, since only their bulk shows.
    // Windows first (the first cube in a slot keeps it), in rows a storey apart, so a side seen
    // over a lower neighbour, or from the street's mouth, is a building's and not a blank wall
    const back = side * (face + b.depth);
    const sides: [number, number] = [side * face, back];
    for (let k = 1; k < b.storeys; k++)
        for (let d = 3; d < b.depth - 2; d += 3)
            for (const s of [b.s0 + COARSE / 2, b.s1 - COARSE / 2]) {
                const r = random();
                const glass = r < 0.25 ? Material.Warm : r < 0.32 ? Material.Cool : Material.Glass;
                for (const dy of [3.75, 5.25]) put(side * (face + d), rowY(k * STOREY_ROWS) + dy, s, glass, COARSE);
            }
    box(put, sides, [floor, top], [b.s0, b.s0 + COARSE], Material.Concrete, COARSE);
    box(put, sides, [floor, top], [b.s1 - COARSE, b.s1], Material.Concrete, COARSE);
    box(put, [back - side * COARSE, back], [floor, top], [b.s0, b.s1], Material.Concrete, COARSE);
    box(put, sides, [top - COARSE, top], [b.s0, b.s1], Material.Roof, COARSE);

    // the parapet along the front, capped
    const roofU = side * (face + inset(b.storeys - 1));
    for (let c = 0; c < cols; c++) {
        put(roofU + side * (FINE / 2), top + FINE / 2, colS(c), Material.Stone);
        put(roofU + side * (FINE / 2), top + FINE * 1.5, colS(c), c % 4 ? Material.Stone : Material.Trim);
    }

    // the rooftop: a water tank on legs, an antenna, a dish, a little plant
    const roofAt = (du: number, ds: number): [number, number] => [side * (face + du), b.s0 + ds];
    if (style.tank) {
        const [u, s] = roofAt(b.depth * 0.6, (b.s1 - b.s0) * (0.3 + random() * 0.4));
        const radius = 2.2;
        for (let y = top + 3; y < top + 8; y += FINE)
            for (let a = 0; a < Math.PI * 2; a += FINE / radius) {
                const ring = y < top + 3 + FINE || y > top + 7.5 - FINE;
                put(u + Math.cos(a) * radius, y, s + Math.sin(a) * radius, ring ? Material.Trim : Material.Metal);
            }
        box(put, [u - radius, u + radius], [top + 7.5, top + 8.25], [s - radius, s + radius], Material.Metal);
        for (const [du, ds] of [
            [-1.5, -1.5],
            [1.5, -1.5],
            [-1.5, 1.5],
            [1.5, 1.5]
        ])
            for (let y = top; y < top + 3; y += FINE) put(u + du, y, s + ds, Material.Trim);
    }
    if (style.antenna) {
        const [u, s] = roofAt(b.depth * 0.3, (b.s1 - b.s0) * 0.8);
        const high = 8 + random() * 10;
        for (let y = top; y < top + high; y += FINE / 2) put(u, y, s, Material.Metal, FINE / 2);
        for (let y = top + high * 0.5; y < top + high; y += 2.5) for (let d = -1.5; d <= 1.5; d += FINE / 2) put(u, y, s + d, Material.Metal, FINE / 2);
        put(u, top + high, s, Material.Neon, FINE / 2);
    }
    if (style.dish) {
        const [u, s] = roofAt(b.depth * 0.75, (b.s1 - b.s0) * 0.15 + 2);
        for (let a = 0; a < Math.PI * 2; a += 0.35)
            for (let r = 0; r <= 1.6; r += FINE / 2) put(u + Math.cos(a) * r * 0.5 - side * r * 0.4, top + 2.5 + Math.sin(a) * r, s + Math.cos(a) * r, Material.Stone, FINE / 2);
        for (let y = top; y < top + 2.5; y += FINE / 2) put(u, y, s, Material.Metal, FINE / 2);
    }
    // boxes of plant on the roof
    for (let i = 0; i < 2; i++) {
        if (random() < 0.4) continue;
        const [u, s] = roofAt(2 + random() * (b.depth - 6), 2 + random() * (b.s1 - b.s0 - 6));
        box(put, [u, u + side * 2.25], [top, top + 1.5], [s, s + 3], Material.Metal);
    }
};

/**
 * A building seen only from far off or far below: the same bulk, its windows and bands in coarse
 * cubes, none of the fine dressing. About a quarter of the cubes of `building`.
 */
export const farBuilding = (blocks: Blocks, b: Building, { floor, face }: Ground) => {
    const { side, style } = b;
    const random = rng(seedOf(b));
    const top = floor + b.storeys * STOREY;
    const put = putter(blocks, b.seed, top, floor);
    const cols = Math.floor((b.s1 - b.s0) / COARSE);
    const lights = new CellGrid<MaterialId>();
    for (let c = 0; c < cols; c++) {
        const s = b.s0 + (c + 0.5) * COARSE;
        const window = c > 0 && c < cols - 1 && (c - 1) % 4 < 2;
        for (let y = floor + COARSE / 2; y < top; y += COARSE) {
            const up = (y - floor) % STOREY;
            let material: MaterialId = style.bands && up < COARSE ? Material.Stone : Material.Concrete;
            if (window && up > 2.25 && up < 7.5) {
                material = lights.ensure(Math.floor((y - floor) / STOREY), Math.floor((c - 1) / 4), () => {
                    const r = random();
                    return r < 0.26 ? Material.Warm : r < 0.36 ? Material.Cool : Material.Glass;
                });
            }
            put(side * (face + COARSE / 2), y, s, material, COARSE);
        }
    }
    if (style.neon) for (let y = floor + COARSE / 2; y < top; y += COARSE) put(side * (face - COARSE / 2), y, b.s0 + COARSE / 2, Material.Neon, COARSE);
    const back = side * (face + b.depth);
    const sides: [number, number] = [side * face, back];
    box(put, sides, [floor, top], [b.s0, b.s0 + COARSE], Material.Concrete, COARSE);
    box(put, sides, [floor, top], [b.s1 - COARSE, b.s1], Material.Concrete, COARSE);
    box(put, [back - side * COARSE, back], [floor, top], [b.s0, b.s1], Material.Concrete, COARSE);
    box(put, sides, [top - COARSE, top], [b.s0, b.s1], Material.Roof, COARSE);
    if (style.antenna) {
        const [u, s] = [side * (face + b.depth * 0.4), (b.s0 + b.s1) / 2];
        for (let y = top; y < top + 14; y += COARSE) put(u, y, s, Material.Metal, COARSE);
        put(u, top + 14, s, Material.Neon, COARSE);
    }
};
