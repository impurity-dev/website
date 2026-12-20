/**
 * The street's buildings: two rows of them, no two alike (styles drawn from a seed), each a
 * dressed front, solid sides and a crowded roof; the city behind them; the arcade's lit front at
 * one end and the shuttered building across the other. Pure.
 */
import { BACK_INSETS, outward } from '#lib/visit/street/rail/entrance';
import { QUARTER } from '#lib/visit/street/town/quarter';
import { rng } from '#lib/core/data/rng';
import { Blocks, Material } from '#lib/engine/voxels/town';
import { styleOf, type Building } from '#lib/engine/voxels/facade';
import { Frontage } from '#lib/environment';

export type { Building };
import { FLOOR, LENGTH, HALF, FINE, COARSE, STOREY_ROWS, GATE, ARCADE, ROAD, DOME, putter, rowY, box, type Put, ARCADE_ROOM, ARCADE_WINDOW } from '#lib/visit/street/layout';

/** How long the street first was: its rows up to there are laid as they always were. */
const FIRST_LENGTH = 150;

/**
 * The two rows of buildings, mouth to arcade. The first stretch keeps its own seed, so the ways
 * and places laid among it stay true; what the street grew by has another, a row each.
 */
export const BUILDINGS: readonly Building[] = (() => {
    const out: Building[] = [];
    const ends = { [1]: GATE.s, [-1]: GATE.s } as Record<1 | -1, number>;
    const row = (random: () => number, side: 1 | -1, to: number) => {
        let s = ends[side];
        // the height of the building before, across the join too
        let last = out.filter((b) => b.side === side).at(-1)?.storeys ?? 0;
        while (s < to - 6) {
            const width = Math.min(to - s, 12 + Math.floor(random() * 4) * 3);
            // never the same height as the one before it
            let storeys = 6 + Math.floor(random() * 7);
            if (storeys === last) storeys = storeys === 12 ? 7 : storeys + 1;
            last = storeys;
            out.push({
                side,
                s0: s,
                s1: s + width,
                storeys,
                depth: 13.5 + Math.floor(random() * 3) * 3,
                seed: random(),
                style: styleOf(random, storeys)
            });
            s += width;
        }
        ends[side] = s;
    };
    const first = rng(7);
    for (const side of [1, -1] as const) row(first, side, FIRST_LENGTH);
    for (const side of [1, -1] as const) row(rng(side > 0 ? 23 : 29), side, LENGTH);
    return out;
})();

/** One building of the street's rows, on its floor with its front on the street's wall line. */
export const building = (blocks: Blocks, b: Building) => Frontage.of(b, { floor: FLOOR, face: HALF }).emit(blocks);

/** The city behind the street: taller blocks, seen over its roofs, so the view never ends in nothing. */
export const behind = (blocks: Blocks) => {
    const random = rng(11);
    const blockOf = ([u0, u1]: [number, number], [s0, s1]: [number, number], storeys: number, [fu, fs]: [number, number]) => {
        const seed = random();
        const top = FLOOR + storeys * 9;
        const put = putter(blocks, seed, top);
        const lit = (col: number, row: number) => {
            const h = Math.sin(seed * 9301 + col * 49.3 + Math.floor(row / 6) * 13.1) * 43758.5;
            const r = h - Math.floor(h);
            return r < 0.22 ? Material.Warm : r < 0.3 ? Material.Cool : Material.Glass;
        };
        // the face toward the street, a storey being six coarse rows: a band, wall, windows, wall
        for (let y = FLOOR + COARSE / 2, row = 0; y < top; y += COARSE, row++) {
            const floor = row % 6;
            const window = floor >= 2 && floor <= 4;
            const material = (col: number) => (window && col % 2 === 1 ? lit(col, row) : floor === 0 ? Material.Stone : Material.Concrete);
            if (fu) {
                let col = 0;
                const u = fu > 0 ? u1 - COARSE / 2 : u0 + COARSE / 2;
                for (let s = s0 + COARSE / 2; s < s1; s += COARSE, col++) put(u, y, s, material(col), COARSE);
            }
            if (fs) {
                let col = 0;
                const s = fs > 0 ? s1 - COARSE / 2 : s0 + COARSE / 2;
                for (let u = u0 + COARSE / 2; u < u1; u += COARSE, col++) put(u, y, s, material(col), COARSE);
            }
        }
        box(put, [u0, u1], [top - COARSE, top], [s0, s1], Material.Roof, COARSE, true);
        // something on every roof: a mast with a light
        const [mu, ms] = [u0 + (u1 - u0) * random(), s0 + (s1 - s0) * random()];
        const high = 6 + random() * 14;
        for (let y = top; y < top + high; y += COARSE) put(mu, y, ms, Material.Metal, COARSE);
        put(mu, top + high, ms, Material.Neon, COARSE);
    };
    for (const side of [1, -1] as const) {
        // two bands of taller city behind each row, the far one taller
        for (const [near, far, low, high] of [
            [HALF + 22, HALF + 44, 12, 22],
            [HALF + 50, HALF + 78, 18, 32]
        ] as const) {
            let s = GATE.s - GATE.deep - 60;
            // the outermost on the right is what the train comes at: it has a back of its own
            const seen = side > 0 && far === HALF + 78;
            let nth = 0;
            while (s < LENGTH + 130) {
                const wide = 18 + Math.floor(random() * 4) * 6;
                const back = seen ? far - BACK_INSETS[nth++ % BACK_INSETS.length] : far;
                const span: [number, number] = side > 0 ? [near, back] : [-far, -near];
                const storeys = low + Math.floor(random() * (high - low));
                const [s0, s1] = [s, s + wide - 3];
                s += wide;
                // it faces the street: its near side is the one drawn; on the left, where the quarter
                // behind the street lies, only what is either side of it, facing into it too
                if (side > 0 || s1 <= QUARTER.s0 || s0 >= QUARTER.s1) {
                    blockOf(span, [s0, s1], storeys, [-side, 0]);
                    if (seen) outward(blocks, back, [s0, s1], FLOOR + storeys * 9, nth * 0.137);
                    continue;
                }
                if (s0 < QUARTER.s0) blockOf(span, [s0, QUARTER.s0], storeys, [-side, 1]);
                if (s1 > QUARTER.s1) blockOf(span, [QUARTER.s1, s1], storeys, [-side, -1]);
            }
        }
    }
    // behind the arcade, facing back down the street, and behind the gate, facing up it: wide
    // enough to meet both bands at the sides, so nowhere is there a way out for the eye
    for (let u = -(HALF + 80); u < HALF + 80; u += 24) blockOf([u, u + 24], [LENGTH + 159, LENGTH + 163], 16 + Math.floor(random() * 14), [0, -1]);
    for (let u = -(HALF + 80); u < HALF + 80; u += 24) {
        const s = GATE.s - GATE.deep - 40;
        blockOf([u, u + 24], [s - 22, s], 14 + Math.floor(random() * 14), [0, 1]);
    }
};

/** Whether a cube would stand in the arcade's room, which is the arcade's to build. */
const inRoom = (u: number, y: number, s: number) =>
    Math.abs(u) < (s > ARCADE_ROOM.s + ARCADE_ROOM.hall.from ? ARCADE_ROOM.hall.half : ARCADE_ROOM.half) + 0.75 &&
    y < FLOOR + ARCADE_ROOM.high + 1.5 &&
    s > ARCADE.s + 1.5 &&
    s < ARCADE_ROOM.s + ARCADE_ROOM.deep + 1;

/** The arcade's front: lit glass, neon at every floor, a wide way in under a canopy. */
export const arcade = (blocks: Blocks) => {
    const seed = 0.91;
    const rows = ARCADE.storeys * STOREY_ROWS;
    const top = FLOOR + rows * FINE;
    const put = putter(blocks, seed, top);
    const { door } = ARCADE;
    const face = ARCADE.s + FINE / 2;
    for (let u = -ARCADE.half + FINE / 2; u < ARCADE.half; u += FINE) {
        const edge = Math.abs(u) > ARCADE.half - 1.5;
        for (let r = 0; r < rows; r++) {
            const y = rowY(r);
            const inDoor = Math.abs(u) < door.half && y < FLOOR + door.high;
            const frame = (Math.abs(Math.abs(u) - door.half) < FINE && y < FLOOR + door.high + FINE) || (Math.abs(u) <= door.half && Math.abs(y - FLOOR - door.high) < FINE / 2);
            if (frame) {
                put(u, y, face - FINE, Material.Neon);
                continue;
            }
            // the doors are panes of glass the page slides (`arcadeDoors` in `glass.ts`)
            if (inDoor) continue;
            // the window beside the doors: open through to the room
            const inWindow = u > ARCADE_WINDOW.from && u < ARCADE_WINDOW.to && y > FLOOR + ARCADE_WINDOW.low && y < FLOOR + ARCADE_WINDOW.high;
            if (inWindow) continue;
            const rr = r % STOREY_ROWS;
            if (edge) put(u, y, face, Material.Neon);
            else if (rr === 0) put(u, y, face - FINE, Material.Neon);
            else if (rr <= 2 || rr >= 11) put(u, y, face, Material.Concrete);
            else {
                // tall glass, lit from inside in bands, with a dark mullion every so often
                const mullion = Math.round(u / FINE) % 6 === 0;
                const glow = (Math.floor(r / STOREY_ROWS) + Math.round(u / 4.5)) % 3 ? Material.Cool : Material.Warm;
                put(u, y, face + (mullion ? 0 : FINE), mullion ? Material.Trim : glow);
            }
        }
        // the canopy over the way in, edged in neon
        if (Math.abs(u) <= door.half + 4)
            for (let d = 0; d <= 6; d += FINE) put(u, FLOOR + door.high + 3, ARCADE.s - d, d > 5.5 || Math.abs(u) > door.half + 3.5 ? Material.Neon : Material.Metal);
    }
    domeCamera(put);
    // its body: solid sides and roof, hollow where the room is
    const was = blocks.keepOut;
    blocks.keepOut = inRoom;
    box(put, [-ARCADE.half, ARCADE.half], [FLOOR, top], [ARCADE.s + 1, ARCADE_ROOM.s + ARCADE_ROOM.deep + 4], Material.Concrete, COARSE, true);
    blocks.keepOut = was;
    // a frame on the roof for the big sign
    for (let u = -12; u <= 12; u += FINE) {
        put(u, top + 1, face, Material.Metal);
        put(u, top + 9, face, Material.Metal);
    }
    for (let y = top; y < top + 9; y += FINE) for (const u of [-12, -4, 4, 12]) put(u, y, face, Material.Metal);
};

/**
 * A dome camera over the arcade's doors, on an arm off its front: its lens looks across the
 * street, until (on the way out) it has turned to look down the street at you.
 */
const domeCamera = (put: Put) => {
    const { u, y, s } = DOME;
    // a bracket off the wall, a pale housing, and a dark dome under it
    for (let d = 0; d < 2.25; d += FINE) put(u, y + 2.25, ARCADE.s - d, Material.Metal);
    box(put, [u - 1.5, u + 1.5], [y, y + 2.25], [s - 1.5, s + 1.5], Material.Metal);
    box(put, [u - 0.75, u + 0.75], [y - 0.75, y], [s - 0.75, s + 0.75], Material.Trim);
    // its lens: across the street (toward the far wall), or down it (toward you)
    for (const a of [-0.375, 0.375])
        for (const b of [0.375, 1.125]) {
            put(u - 1.875, y + b, s + a, Material.LensAway);
            put(u + a, y + b, s - 1.875, Material.LensToward);
        }
};

/**
 * The building across the street's mouth, closing it: a shutter rolled down in its ground
 * floor, a barrier striped across the road before it, and storeys of windows over it.
 */
export const gate = (blocks: Blocks) => {
    const { shutter } = GATE;
    const seed = 0.17;
    const rows = GATE.storeys * STOREY_ROWS;
    const top = FLOOR + rows * FINE;
    const put = putter(blocks, seed, top);
    const face = GATE.s - FINE / 2;
    const wide = HALF + 3;
    const lit = (col: number, k: number) => {
        const h = Math.sin(col * 12.9 + k * 78.2) * 43758.5;
        const r = h - Math.floor(h);
        return r < 0.25 ? Material.Warm : r < 0.33 ? Material.Cool : Material.Glass;
    };
    for (let r = 0; r < rows; r++) {
        const y = rowY(r);
        const k = Math.floor(r / STOREY_ROWS);
        const rr = r % STOREY_ROWS;
        for (let u = -wide + FINE / 2, col = 0; u < wide; u += FINE, col++) {
            if (k === 0 && Math.abs(u) < shutter.half && y < FLOOR + shutter.high) {
                // the shutter: painted slats, each with a dark seam under it, and a striped foot
                const foot = r === 0;
                const stripe = Math.floor((u + wide) / 1.5) % 2 === 0;
                put(u, y, face, foot ? (stripe ? Material.Paint : Material.Trim) : r % 2 ? Material.Trim : Material.Awning);
                continue;
            }
            const window = k > 0 && rr >= 4 && rr <= 10 && col % 4 !== 0 && col % 4 !== 3;
            if (window) put(u, y, face - FINE, lit(Math.floor(col / 4), k));
            else put(u, y, face, rr === 0 ? Material.Stone : Material.Concrete);
        }
    }
    // the shutter's box over it, and its frame, standing a cube out
    box(put, [-shutter.half - FINE, shutter.half + FINE], [FLOOR + shutter.high, FLOOR + shutter.high + 1.5], [GATE.s, GATE.s + FINE], Material.Metal);
    for (const side of [1, -1]) box(put, [side * shutter.half, side * (shutter.half + FINE)], [FLOOR, FLOOR + shutter.high], [GATE.s, GATE.s + FINE], Material.Trim);
    // a strip of neon along the top of the box
    box(put, [-shutter.half, shutter.half], [FLOOR + shutter.high + 1.5, FLOOR + shutter.high + 2.25], [GATE.s, GATE.s + FINE / 2], Material.Neon);
    // its body: solid, coarse, wider than the street so the rows either side meet it
    box(put, [-(HALF + 21), HALF + 21], [FLOOR, top], [GATE.s - GATE.deep, GATE.s - FINE], Material.Concrete, COARSE, true);
    // the parapet, and a mast on the roof
    box(put, [-wide, wide], [top, top + 1.5], [GATE.s - FINE, GATE.s], Material.Stone);
    for (let y = top; y < top + 12; y += FINE) put(-6, y, GATE.s - 6, Material.Metal);
    put(-6, top + 12, GATE.s - 6, Material.Neon);
    // the barrier across the road: two posts and a bar striped in paint
    const at = GATE.s + 3;
    for (const u of [-(HALF - 4.5), HALF - 4.5]) box(put, [u - FINE, u], [ROAD, ROAD + 3], [at, at + FINE], Material.Metal);
    for (let u = -(HALF - 4.5); u < HALF - 4.5; u += FINE) {
        const stripe = Math.floor((u + HALF) / 1.5) % 2 === 0;
        put(u, ROAD + 2.6, at + FINE / 2, stripe ? Material.Paint : Material.Trim);
    }
};
