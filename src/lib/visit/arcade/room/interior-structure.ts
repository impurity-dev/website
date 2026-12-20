/** The room's shell: carpet, walls, ceiling, doors and window, the hall behind, the walls' art and the lights overhead. */
import { Blocks, Material, type MaterialId } from '#lib/engine/voxels/town';
import { awayFromBridge, nearestGround, BRIDGE, FIGURE, heightAt, MIDDLE, middleAt, WIDTH } from '#lib/visit/arcade/cabinets/course';
import { box, COARSE, FINE, putter } from '#lib/visit/arcade/look/arcade-build';
import { DOORS, HALL, ROOM, WINDOW } from './room';

/** The shell: carpet, walls, ceiling, the doors and the window onto the street. */
export const shell = (blocks: Blocks) => {
    const put = putter(blocks, 0.11);
    const { left, right, front, back, ceiling } = ROOM;
    // the carpet: dark, with a pattern that glows under the black light
    for (let x = left + FINE / 2; x < right; x += FINE)
        for (let z = front + FINE / 2; z < HALL.z; z += FINE) {
            const [i, j] = [Math.round(x / FINE), Math.round(z / FINE)];
            const ring = (i * i + j * j * 3) % 61 === 0 || (i + 2 * j) % 43 === 0;
            blocks.add(x, -FINE / 2, z, FINE, ring ? Material.Neon : Material.Trim, ring ? ((i + j) % 3) / 3 + 0.05 : 0.11, 0);
        }
    // the walls, with a band of neon at the skirting and under the ceiling
    const wall = (x: number, z: number, y: number, dark: boolean) =>
        put(
            x,
            y,
            z,
            y < 0.5
                ? Material.Neon
                : // dark panelling, a paler rail every fourth row
                  dark || Math.round(y / FINE) % 4
                  ? Material.Trim
                  : Material.Concrete,
            FINE
        );
    for (let y = FINE / 2; y < ceiling; y += FINE) {
        for (let z = front + FINE / 2; z < back; z += FINE) {
            // the hall behind is wider than the room
            const half = z > HALL.z ? HALL.half : right;
            wall(-half - FINE / 2, z, y, false);
            wall(half + FINE / 2, z, y, false);
        }
        for (let x = -HALL.half + FINE / 2; x < HALL.half; x += FINE) {
            wall(x, back + FINE / 2, y, false);
            if (x < left || x > right) continue;
            // the front: the doorway and a window, both open to the street itself, wall between
            const inDoor = Math.abs(x - DOORS.x) < DOORS.half && y < DOORS.high;
            const window = x > WINDOW.from && x < WINDOW.to && y > WINDOW.low && y < WINDOW.high;
            const frame =
                (Math.abs(Math.abs(x - DOORS.x) - DOORS.half) < FINE && y < DOORS.high + FINE) || (Math.abs(x - DOORS.x) < DOORS.half && Math.abs(y - DOORS.high) < FINE / 2);
            if (frame) put(x, y, front - FINE / 2, Material.Neon);
            else if (!inDoor && !window) wall(x, front - FINE / 2, y, false);
        }
    }
    // the ceiling: dark, with strips of light across it
    for (let z = front + COARSE / 2; z < back; z += COARSE)
        for (let x = -HALL.half + COARSE / 2; x < HALL.half; x += COARSE) {
            if (z < HALL.z && (x < left || x > right)) continue;
            const strip = Math.round(z / COARSE) % 12 === 0 && Math.round(x / COARSE) % 4 === 0 && Math.abs(x) < right - 4;
            put(x, ceiling + COARSE / 2, z, strip ? Material.Cool : Material.Trim, COARSE);
        }
};

/**
 * The track hall, a pit under the arcade's floor: dark asphalt with a lit oval on it, tyre walls,
 * a deck over it at the opening in the wall (a glass rail is laid on its edge, a pane), and a stair
 * down the right wall that is chained off. The wall onto the arcade is solid but for the opening.
 */
export const hall = (blocks: Blocks) => {
    const put = putter(blocks, 0.37, 30);
    const { ceiling, back } = ROOM;
    const [left, right] = [-HALL.half, HALL.half];
    const width = WIDTH;
    const start = middleAt(0);
    const { pit, opening, deck, stair } = HALL;
    const floor = -pit - FINE / 2;
    for (let x = left + FINE / 2; x < right; x += FINE)
        for (let z = HALL.z + FINE / 2; z < back; z += FINE) {
            // the road on the ground (under the bridge there is the one road, not an X), and the rest
            const { away, sample } = nearestGround(x, z);
            const { away: d, sample: k } = { away, sample };
            const along = (x - start.at[0]) * start.forward[0] + (z - start.at[1]) * start.forward[1];
            const road = d < width / 2;
            const kerb = !road && d < width / 2 + 0.9;
            const line = road && Math.abs(along) < FINE * 1.2 && Math.abs(z - start.at[1]) < width / 2;
            let material: MaterialId = Material.Stone;
            let seed = 0.55;
            if (line) {
                // the start line, chequered
                material = (Math.round(x / FINE) + Math.round(z / FINE)) % 2 ? Material.Paint : Material.Trim;
                seed = 0.5;
            } else if (road) {
                material = Material.Asphalt;
                seed = 0.3;
                // a broken white line down the middle, and a solid one along each edge
                if ((d < 0.4 && k % 36 < 18) || d > width / 2 - 0.45) material = Material.Paint;
            } else if (kerb) {
                // rumble strips, in two colours
                material = Math.round((x + z) / 2.2) % 2 ? Material.Paint : Material.Awning;
                seed = 0.02;
            } else if ((Math.round(x / FINE) * 7 + Math.round(z / FINE) * 3) % 11 === 0) {
                // the pale ground round it, flecked and patched
                material = Material.Concrete;
            }
            blocks.add(x, floor, z, FINE, material, seed, 0);
        }
    // the pit's walls, the sides and the far end, down to the track
    for (let y = -pit + FINE / 2; y < 0; y += FINE) {
        for (let z = HALL.z + FINE / 2; z < back; z += FINE) {
            put(left - FINE / 2, y, z, Material.Trim, FINE);
            put(right + FINE / 2, y, z, Material.Trim, FINE);
        }
        for (let x = left + FINE / 2; x < right; x += FINE) put(x, y, back + FINE / 2, Material.Trim, FINE);
    }
    // the wall onto the arcade, from the track up, open to the deck
    for (let y = -pit + FINE / 2; y < ceiling; y += FINE)
        for (let x = left + FINE / 2; x < right; x += FINE) {
            const open = x > opening.from && x < opening.to && y > 0 && y < opening.high;
            const frame = !open && x > opening.from - FINE && x < opening.to + FINE && y > -FINE && y < opening.high + FINE;
            if (frame && y > 0) put(x, y, HALL.z, Material.Neon, FINE);
            else if (!open) put(x, y, HALL.z, y < 0.5 ? Material.Neon : Material.Trim, FINE);
        }
    // the deck over the pit: a slab, its face dropping to the track, posts and a rail along its edge
    for (let x = deck.from + FINE / 2; x < deck.to; x += FINE) {
        for (let z = HALL.z + FINE / 2; z < HALL.z + deck.out; z += FINE) put(x, -FINE / 2, z, Math.round(x / FINE) % 4 ? Material.Metal : Material.Trim, FINE);
        const edge = HALL.z + deck.out + FINE / 2;
        for (let y = -pit + FINE / 2; y < 0; y += FINE) put(x, y, edge, y > -1.6 ? Material.Neon : Material.Trim, FINE);
        put(x, 2.6, edge - FINE, Material.Neon, FINE / 2);
    }
    for (let x = deck.from + 0.4; x < deck.to - 2; x += 4) for (let y = FINE / 2; y < 2.6; y += FINE) put(x, y, HALL.z + deck.out - 0.2, Material.Metal, FINE / 2);
    // the stair, a mass of steps down the right wall, chained off at its head
    const steps = Math.round(pit / 0.75);
    for (let k = 0; k < steps; k++)
        box(
            put,
            [stair.x[0], stair.x[1]],
            [-pit, -(k + 1) * 0.75],
            [HALL.z + deck.out + k * stair.tread, HALL.z + deck.out + (k + 1) * stair.tread],
            k % 2 ? Material.Metal : Material.Trim
        );
    box(put, [stair.x[0], stair.x[1]], [-1.6, -1.4], [HALL.z + deck.out + 0.2, HALL.z + deck.out + 0.5], Material.Awning);
    // the bridge: its ramps solid, its level deck over the crossing, a rail down each side
    const deckAt = new Map<string, { x: number; z: number; h: number; edge: boolean; u: number; k: number }>();
    MIDDLE.forEach(([mx, mz], k) => {
        const h = heightAt(k / MIDDLE.length);
        if (h < 0.3) return;
        const f = middleAt(k / MIDDLE.length).forward;
        for (let u = -width / 2; u <= width / 2; u += FINE / 2) {
            const [x, z] = [mx + f[1] * u, mz - f[0] * u];
            const key = `${Math.round(x / FINE)},${Math.round(z / FINE)}`;
            const was = deckAt.get(key);
            if (!was || was.h < h) deckAt.set(key, { x, z, h, edge: Math.abs(u) > width / 2 - FINE, u, k });
        }
    });
    for (const { x, z, h, edge, u, k } of deckAt.values()) {
        const top = -pit + h;
        const level = h > BRIDGE.height - 0.6;
        // a ramp is a mass of steps; the level deck is a slab, with the ground road running under it
        for (let c = top - FINE * 1.5; c > (level ? top - 1.5 : floor); c -= FINE) put(x, c, z, Material.Trim, FINE);
        // the road up and over: asphalt with a broken line down the middle and white at each edge
        put(x, top - FINE / 2, z, edge || Math.abs(u) > width / 2 - 1.2 || (Math.abs(u) < 0.4 && k % 36 < 18) ? Material.Paint : Material.Asphalt, FINE);
        if (edge) {
            put(x, top + FINE / 2, z, Material.Trim, FINE);
            put(x, top + FINE * 1.5, z, Math.round(x + z) % 9 === 0 ? Material.Neon : Material.Trim, FINE);
        }
    }
    // tyre walls down both sides of the course, banded in light, riding the ramps
    MIDDLE.forEach(([mx, mz], k) => {
        const f = middleAt(k / MIDDLE.length).forward;
        const h = heightAt(k / MIDDLE.length);
        for (const side of [-1, 1]) {
            const off = side * (width / 2 + 1.4);
            const [x, z] = [mx + f[1] * off, mz - f[0] * off];
            if (Math.abs(x) > right - 1.5 || z > back - 1) continue;
            // the ground road under the bridge has no wall: the bridge is over it
            if (h < 0.5 && awayFromBridge(x, z) < width / 2 + 1.8) continue;
            // and the bridge's own edges are its rail
            if (h > BRIDGE.height - 0.6) continue;
            const band = Math.round(k / 2) % 7 === 0;
            put(x, -pit + h + 0.5, z, band ? Material.Neon : Material.Trim, 1);
            put(x, -pit + h + 1.5, z, Material.Trim, 1);
        }
    });
    // the scoreboard's two cables, from the ceiling over the crossing
    for (const x of [-9, 9]) for (let y = 12; y < ceiling; y += FINE) put(x, y, FIGURE.z, Material.Trim, FINE / 2);
    // rigs of light overhead, down the length of the hall
    for (const x of [-14, 0, 14]) for (let z = HALL.z + 10; z < back - 4; z += 12) put(x, ceiling - 0.4, z, Material.Cool, COARSE);
};

/**
 * What is on the walls (owner, 2026-12-14: more detail): in the front room a frieze of ribs under a
 * cornice, posters framed on the clear stretch of the left wall, pipes and a duct across the ceiling;
 * in the hall ribs and hung banners down both sides, a chequered flag across the far wall,
 * sponsor boards round the pit, trusses and a gantry over the start line. All of it dark and quiet:
 * the lamps do the lighting.
 */
export const walls = (blocks: Blocks) => {
    const put = putter(blocks, 0.31, 30);
    const { left, right, ceiling, front, back } = ROOM;
    const { pit } = HALL;
    const [w, ceil] = [HALL.half, ceiling];
    // the front room: ribs up the side walls under a cornice, only above the cabinets
    for (const side of [-1, 1] as const)
        for (let z = front + 4; z < HALL.z - 2; z += 3) {
            const x = side * (right - FINE);
            for (let y = 10; y < ceil - 1; y += FINE) put(x, y, z, Material.Concrete, FINE);
            put(x, ceil - 0.6, z, Material.Stone, FINE);
        }
    for (const side of [-1, 1] as const)
        for (let z = front + 1; z < HALL.z - 1; z += FINE) {
            put(side * (right - FINE / 2), ceil - 0.4, z, Material.Stone, FINE);
            put(side * (right - FINE / 2), 9.6, z, Material.Trim, FINE / 2);
        }
    // posters on the clear stretch of the left wall, each framed, in its own colour
    [3.5, 8.5, 13.5].forEach((z, i) => {
        const poster = putter(blocks, 0.12 + i * 0.3, 30);
        const x = left + FINE;
        box(poster, [x - FINE / 2, x + FINE / 2], [3.6, 8.4], [z - 1.9, z + 1.9], Material.Trim);
        box(poster, [x, x + FINE], [3.9, 8.1], [z - 1.6, z + 1.6], Material.Awning);
        box(poster, [x, x + FINE * 1.5], [5.4, 6.3], [z - 1.2, z + 1.2], Material.Paint);
    });
    // pipes and a duct across the ceiling, hung on brackets
    for (const x of [-21, 21]) for (let z = front + 1; z < HALL.z - 1; z += FINE / 2) put(x, ceil - 1.0, z, Material.Metal, FINE);
    for (let z = 6; z < HALL.z - 6; z += FINE) {
        for (let a = -2.2; a <= 2.2; a += FINE) {
            put(a, ceil - 2.3, z, Material.Metal, FINE);
            put(a, ceil - 3.0, z, Math.round(z / 3) % 4 ? Material.Metal : Material.Trim, FINE);
        }
    }
    // the hall: ribs down both sides and banners between them, above and below the deck
    for (const side of [-1, 1] as const)
        for (let z = HALL.z + 6; z < back - 2; z += 6) {
            const x = side * (w - FINE);
            for (let y = 0; y < ceil - 0.8; y += FINE) put(x, y + FINE / 2, z, Material.Concrete, FINE);
            // a banner hung between this rib and the next, in a colour of its own
            const banner = putter(blocks, ((z * 0.0737) % 1) + (side > 0 ? 0.5 : 0), 30);
            box(banner, [x - FINE / 2, x + FINE / 2], [5, 11.6], [z + 1.1, z + 4.9], Material.Awning);
            box(banner, [x - FINE, x], [5, 11.6], [z + 1.1, z + 1.4], Material.Trim);
            box(banner, [x - FINE, x], [6.3, 7.2], [z + 1.5, z + 4.5], Material.Paint);
        }
    // the far wall: a chequered flag the width of the hall, above a band of sponsor boards
    for (let x = -w + 2; x < w - 2; x += FINE)
        for (let y = 4; y < 8; y += FINE) put(x, y, back - FINE, (Math.round(x / FINE) + Math.round(y / FINE)) % 2 ? Material.Paint : Material.Trim, FINE);
    // sponsor boards round the pit, above the tyres: panels of colour in turn
    const boards = (alongX: boolean, at: number, from: number, to: number) => {
        for (let t = from; t < to; t += 4) {
            const sponsor = putter(blocks, ((t * 0.113) % 1) + 0.05, 30);
            const kind = [Material.Awning, Material.Stone, Material.Awning, Material.Trim][Math.round((t - from) / 4) % 4];
            if (alongX) box(sponsor, [t + 0.2, t + 3.8], [-pit + 2.6, -pit + 4.4], [at - FINE, at], kind);
            else box(sponsor, [at - FINE, at], [-pit + 2.6, -pit + 4.4], [t + 0.2, t + 3.8], kind);
        }
    };
    boards(false, -w + FINE * 2, HALL.z + 6, back - 4);
    boards(false, w - FINE, HALL.z + 22, back - 4);
    boards(true, back - FINE * 2, -w + 4, w - 4);
    // trusses across the hall's roof, and a duct down its length
    for (let z = HALL.z + 12; z < back - 4; z += 12) for (let x = -w + 1; x < w - 1; x += FINE) put(x, ceil - 1.2, z, Material.Metal, FINE);
    for (const x of [-24, 24]) for (let z = HALL.z + 2; z < back - 2; z += FINE / 2) put(x, ceil - 2.0, z, Material.Metal, FINE);
    // the start gantry: two posts at the road's edges and a chequered beam across it
    const { at, forward } = middleAt(0);
    const across: [number, number] = [forward[1], -forward[0]];
    for (const side of [-1, 1]) {
        const off = side * (WIDTH / 2 + 1.4);
        for (let y = -pit; y < -pit + 8.5; y += FINE) put(at[0] + across[0] * off, y + FINE / 2, at[1] + across[1] * off, Material.Metal, FINE);
    }
    for (let off = -(WIDTH / 2 + 1.4); off <= WIDTH / 2 + 1.4; off += FINE)
        for (let y = -pit + 8; y < -pit + 9.3; y += FINE)
            put(at[0] + across[0] * off, y, at[1] + across[1] * off, (Math.round(off / FINE) + Math.round(y / FINE)) % 2 ? Material.Paint : Material.Trim, FINE);
};

/**
 * Light overhead and underfoot in the front room: neon trusses across the ceiling, hung with
 * lamps, and a lit strip in the carpet that leads from the booth to the gokarts spot's glass.
 */
export const rigs = (blocks: Blocks) => {
    const put = putter(blocks, 0.83);
    const { left, right, ceiling } = ROOM;
    for (const z of [14, 28, 42]) {
        for (let x = left + 2; x < right - 2; x += FINE) put(x, ceiling - 1.4, z, Material.Metal, FINE);
        for (let x = left + 6; x < right - 4; x += 18) box(put, [x, x + 1.5], [ceiling - 3, ceiling - 1.6], [z - 0.4, z + 0.4], Material.Neon);
    }
};
