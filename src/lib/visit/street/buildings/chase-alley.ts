/**
 * The chase's alley (owner, 2026-12-10: gloomier): where every way of leg 3 comes out, from the
 * yard west between the edge building and the climbed one to the canyon at the climb's foot. It
 * closes in overhead (balconies, landings, laundry and cables across, the sky a thin strip), it is
 * grimy along its walls (bins, bags, a dumpster, posters and paint, shuttered doors), lit by one
 * failing lamp (`lights.ts`), and something in a doorway opens its eyes. Everything low keeps to
 * the walls, clear of the way (`ALLEY.clear` either side of it); all else is over the head. Pure:
 * cubes on the street's grid.
 */
import { rng } from '#lib/core/data/rng';
import { Material, type Blocks } from '#lib/engine/voxels/town';
import { box, FINE, FLOOR, putter, WIDER } from '#lib/visit/street/layout';
import { ROOFS } from './roofs';

/**
 * Its stretch: from `u0` (the canyon) to `u1` (the yard), the way along `s`; the walls either
 * side (the edge building's back, north; the climbed one's and the next one's fronts, south);
 * how far either side of the way nothing low may stand; and how high is over the head.
 */
export const ALLEY = {
    u0: ROOFS.climbed.u0,
    u1: -59 - WIDER,
    s: (ROOFS.edge.s1 + ROOFS.climbed.s0) / 2,
    north: ROOFS.edge.s1,
    south: ROOFS.climbed.s0,
    clear: 1.1,
    over: FLOOR + 9.5
} as const;

/**
 * How dark it is (owner, 2026-12-10: "properly dark"): inside `u0` to `u1`, `s0` to `s1`, under
 * `top`, the light on everything is cut to `dark` (fading in over `soft` at its edges); only what
 * lights itself (the lamp's tube, the eyes, neon) shows. The `town` shader mirrors the numbers.
 */
export const ALLEY_SHADE = {
    u0: ALLEY.u0 - 4,
    u1: ALLEY.u1,
    s0: ALLEY.north - 1,
    s1: ROOFS.next.s0 + 0.5,
    top: FLOOR + 26,
    dark: 0.14,
    soft: 2.5
} as const;

/** Where its failing lamp hangs (`u`, `y`, `s`), off the north wall. */
export const ALLEY_LAMP = { u: -80 - WIDER, y: FLOOR + 8.5, s: ALLEY.north + 0.6 } as const;

/**
 * The ledge a husk crouches on over the way, on the north wall (`u` along, `y` its top), and how
 * near under it you come before it drops in behind you.
 */
export const ALLEY_LEDGE = {
    u: -82 - WIDER,
    y: FLOOR + 10.5,
    s: ALLEY.north + 0.75,
    near: 4
} as const;

/** The doorway the eyes are in: on the south wall, `u` along, `y` of the eyes. */
export const ALLEY_DOOR = { u: -88 - WIDER, y: FLOOR + 5 } as const;

export const alley = (blocks: Blocks) => {
    const put = putter(blocks, 0.71, FLOOR + 30);
    const random = rng(4471);
    const { u0, u1, north, south, over } = ALLEY;
    // the south wall's face: the climbed building, then the gap to the next, then the next
    const southAt = (u: number) => (u > ROOFS.climbed.u0 && u < ROOFS.climbed.u1 ? south : u > ROOFS.next.u0 && u < ROOFS.next.u1 ? ROOFS.next.s0 : undefined);

    // overhead: balconies and fire-escape landings jutting out from both walls, a storey up and more
    for (let u = u0 + 3; u < u1 - 2; u += 5.25 + random() * 2.5) {
        const fromNorth = random() < 0.55;
        const wall = fromNorth ? north : southAt(u);
        if (wall === undefined) continue;
        const out = fromNorth ? 1 : -1;
        const y = over + 0.5 + Math.floor(random() * 3) * 3.25;
        const deep = 1.5 + random() * 0.75;
        box(put, [u, u + 3], [y, y + FINE], [wall, wall + out * deep] as [number, number], Material.Metal);
        // its rail
        for (let k = 0; k <= 3; k += FINE * 2) put(u + k, y + FINE * 1.5, wall + out * (deep - FINE / 2), Material.Trim, FINE / 2);
    }
    // laundry and cables strung across, sagging; washing hung from the lines
    for (let u = u0 + 4; u < u1 - 3; u += 6 + random() * 3) {
        const y = over + 2 + random() * 5;
        const sag = 0.8 + random() * 0.8;
        for (let s = north + FINE / 2; s < south; s += FINE / 2) {
            const t = (s - north) / (south - north);
            const dy = -sag * 4 * t * (1 - t);
            put(u, y + dy, s, Material.Metal, FINE / 2);
            // a shirt, a sheet, here and there
            if (random() < 0.12 && y + dy - 1.5 > over) box(put, [u - 0.4, u + 0.4], [y + dy - 1.5, y + dy], [s, s + FINE], Material.Canvas);
        }
    }
    // AC units hung on the walls above the head, dripping
    for (let u = u0 + 2; u < u1 - 2; u += 4 + random() * 4) {
        const wall = random() < 0.5 ? north : southAt(u);
        if (wall === undefined) continue;
        const out = wall === north ? 1 : -1;
        const y = over + random() * 6;
        box(put, [u, u + 1.5], [y, y + 1.5], [wall, wall + out * 1.5] as [number, number], Material.Concrete);
        put(u + 0.75, y + 0.75, wall + out * 1.55, Material.Trim, FINE / 2);
    }

    // low down, against the walls: bins and bags, a dumpster, shuttered doors, paint and posters
    for (let u = u0 + 6; u < u1 - 4; u += 3 + random() * 4) {
        const fromNorth = random() < 0.6;
        const wall = fromNorth ? north : southAt(u);
        if (wall === undefined) continue;
        const out = fromNorth ? 1 : -1;
        const deep = Math.min(0.75 + random() * 0.4, Math.abs(ALLEY.s - wall) - ALLEY.clear);
        if (deep <= 0.3) continue;
        const s: [number, number] = [wall, wall + out * deep];
        if (random() < 0.5) box(put, [u, u + 1.1], [FLOOR, FLOOR + 1.5], s, Material.Metal);
        else box(put, [u, u + 0.9], [FLOOR, FLOOR + 0.75], s, Material.Canvas);
    }
    // the dumpster, in the gap between the climbed building and the next
    box(put, [ROOFS.climbed.u1 + 0.2, ROOFS.next.u0 - 0.2], [FLOOR, FLOOR + 2.25], [ALLEY.s + ALLEY.clear + 0.2, ROOFS.next.s0 - 0.2], Material.Paint);
    // shuttered back doors, and posters and paint layered on the walls
    for (const [u, wall] of [
        [u0 + 9, north],
        [-72 - WIDER, north],
        [-86 - WIDER, south]
    ] as const) {
        const out = wall === north ? 1 : -1;
        const s = wall + out * (FINE / 4);
        box(put, [u, u + 2.25], [FLOOR, FLOOR + 3.75], [s - FINE / 4, s + FINE / 4], Material.TrainDark, FINE / 2);
        // its slats, standing out a little
        for (let y = FLOOR + FINE; y < FLOOR + 3.75; y += FINE * 2)
            for (let k = u + FINE / 4; k < u + 2.25; k += FINE / 2) put(k, y, s + out * (FINE / 2), Material.Trim, FINE / 2);
    }
    for (let u = u0 + 1; u < u1 - 1; u += 1.5 + random() * 3) {
        const wall = random() < 0.5 ? north : southAt(u);
        if (wall === undefined) continue;
        const out = wall === north ? 1 : -1;
        const s = wall + out * (FINE / 4);
        const y = FLOOR + 1 + random() * 4;
        const m = random() < 0.5 ? Material.Billboard : Material.Paint;
        box(put, [u, u + 0.75 + random() * 1.5], [y, y + 0.75 + random() * 1.5], [s - FINE / 4, s + FINE / 4], m, FINE / 2);
    }

    // more of it (plan 07): drainpipes down the walls with a bracket each storey, stacked crates
    // and a puddle with the lamp's light in it, all kept to the walls, clear of the way
    for (let u = u0 + 4; u < u1 - 3; u += 7 + random() * 5) {
        const wall = random() < 0.5 ? north : southAt(u);
        if (wall === undefined) continue;
        const out = wall === north ? 1 : -1;
        for (let y = FLOOR; y < over + 8; y += FINE) put(u, y + FINE / 2, wall + out * (FINE / 2), Material.Metal, FINE / 2);
        for (let y = FLOOR + 3; y < over + 8; y += 5) box(put, [u - 0.3, u + 0.3], [y, y + FINE / 2], [wall, wall + out * FINE], Material.Trim, FINE / 2);
    }
    for (let u = u0 + 8; u < u1 - 6; u += 9 + random() * 6) {
        const fromNorth = random() < 0.5;
        const wall = fromNorth ? north : southAt(u);
        if (wall === undefined) continue;
        const out = fromNorth ? 1 : -1;
        const deep = Math.min(1.3, Math.abs(ALLEY.s - wall) - ALLEY.clear - 0.5);
        if (deep <= 0.5) continue;
        for (let k = 0; k < 3; k++) box(put, [u + k * 1.0, u + k * 1.0 + 0.9], [FLOOR, FLOOR + 0.9 + (k === 1 ? 0.9 : 0)], [wall, wall + out * deep], Material.Paint, FINE);
    }
    for (const [u, w] of [
        [u0 + 1.5, 2.5],
        [u0 + 5.5, 3]
    ] as const)
        for (let k = 0; k < w; k += FINE / 2)
            for (let s = ALLEY.s + ALLEY.clear + 0.4; s < ALLEY.s + ALLEY.clear + 1.9; s += FINE / 2)
                if (southAt(u + k) === south) put(u + k, FLOOR + FINE / 8, s, (k * 7 + s * 3) % 2 < 1 ? Material.Cool : Material.Glass, FINE / 2);

    // the ledge a husk waits on
    box(put, [ALLEY_LEDGE.u - 1.5, ALLEY_LEDGE.u + 1.5], [ALLEY_LEDGE.y - FINE, ALLEY_LEDGE.y], [ALLEY.north, ALLEY_LEDGE.s + 0.75], Material.Concrete);

    // the lamp: a tube on a bracket, failing (its light stutters, `lights.ts`)
    put(ALLEY_LAMP.u, ALLEY_LAMP.y + FINE, ALLEY.north + FINE / 2, Material.Metal, FINE / 2);
    for (let u = ALLEY_LAMP.u - 0.6; u <= ALLEY_LAMP.u + 0.6; u += FINE / 2) put(u, ALLEY_LAMP.y, ALLEY_LAMP.s, Material.Lantern, FINE / 2);

    // something in it: a dark doorway in the south wall, and eyes in it
    const door = southAt(ALLEY_DOOR.u)!;
    box(put, [ALLEY_DOOR.u - 1, ALLEY_DOOR.u + 1.25], [FLOOR, FLOOR + 6], [door - FINE / 2, door], Material.Void, FINE / 2);
    for (const [du, dy, i] of [
        [0, 0, 0],
        [0.6, 0.9, 1]
    ] as const)
        for (const ds of [0, 0.5]) blocks.add(ALLEY_DOOR.u + du + ds, ALLEY_DOOR.y + dy, door - FINE * 0.75, FINE / 2, Material.Watching, 0.61 + i * 0.17, 0);
};
