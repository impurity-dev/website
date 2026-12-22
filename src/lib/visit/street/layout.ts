/**
 * The street's measures: where it stands in the world and which way it runs, how wide and long,
 * its grid of cubes (`STREET_FRAME`), its stands, where the arcade, the stall and the vending
 * machines are, and the small tools every part of it is laid with (`putter`, `box`). Pure.
 */
import type { Vec3Tuple } from '#lib/engine/math/math';
import { siteAxis, STREET_SITE } from '#lib/kit/atlas';
import { Blocks, type Frame } from '#lib/engine/voxels/town';

/** Where the street is measured from, in the world (`kit/atlas`): just short of its mouth. */
const LANDING: Vec3Tuple = STREET_SITE.origin;

/** The top of the sea's floor while it is calm: what the street's feet stand on. */
export const FLOOR = 0.5;

/** The feet over the floor (as on the causeway, feet stand a little over what is under them). */
export const STREET_FEET = FLOOR + 1.1;

/** The eyes over the feet: a person's height, in the street's cubes. */
export const EYES = 6.4;

/** Which way the street runs: straight away from the harbour. */
export const AXIS: [number, number] = siteAxis(STREET_SITE);

/** Across the street, to its right as you walk in. */
export const ACROSS: [number, number] = [-AXIS[1], AXIS[0]];

/** Where the street begins, past the platform's rim, and how long it runs to the arcade's front. */
export const MOUTH = 30;

export const LENGTH = 300;

/** Half the street's width, wall to wall: narrow, as these streets are (on the cubes' grid). */
export const HALF = 15.75;

/**
 * How much wider than it first was, each side: what lies behind the left-hand row (the quarter,
 * its ways) stands that much further out.
 */
export const WIDER = HALF - 11.25;

/**
 * Where the elevated line crosses the street, a storey up, near its shut end: it runs through
 * the buildings either side in tunnels (`BORE`), and its station (`station.ts`) bridges the
 * street. The train you arrive on comes in along it.
 */
export const RAIL = { s: 30, y: 15 } as const;

/** The tunnel the line runs in through the buildings: how far either side of it, how high. */
export const BORE = { half: 6.75, low: RAIL.y - 1.5, high: RAIL.y + 16.5 } as const;

/**
 * Where the line runs in the open before its tunnel (`u`, across): from `start`, very far out
 * (the owner, 2026-12-07: coming in from very far, the city built in the distance), through a
 * small town (`approach.ts`), into the tunnel at `tunnel`.
 */
export const LINE = { tunnel: 150, start: 2400, behind: 110 } as const;

import { COARSE, FINE, STOREY, STOREY_ROWS, box, putter as kitPutter, type Put } from '#lib/engine/voxels/facade';

/** The building kit's measures, which the street is laid in. */
export { COARSE, FINE, STOREY, STOREY_ROWS, box, type Put };

/** Where a point of the world is on the street's grid, `[u, y, s]` (what `streetPoint` undoes). */
export const gridOf = ([x, y, z]: Vec3Tuple): Vec3Tuple => {
    const [dx, dz] = [x - LANDING[0], z - LANDING[2]];
    return [dx * ACROSS[0] + dz * ACROSS[1], y, dx * AXIS[0] + dz * AXIS[1] - MOUTH];
};

/**
 * A point of the street: `s` along it from its mouth, `u` across it (right is positive), `y`
 * up. Everything in the street is placed with this.
 */
export const streetPoint = (s: number, u: number, y: number): Vec3Tuple => {
    const along = MOUTH + s;
    return [LANDING[0] + AXIS[0] * along + ACROSS[0] * u, y, LANDING[2] + AXIS[1] * along + ACROSS[1] * u];
};

/**
 * The street's own grid: cubes are laid out in `[u, y, s]` and carried into the world here. The
 * cube's x axis is turned the other way from `u` (a cube is the same either way round), so
 * that it keeps the world's handedness and its faces stay outward.
 */
export const STREET_FRAME: Frame = {
    at: ([u, y, s]) => streetPoint(s, u, y),
    x: [-ACROSS[0], 0, -ACROSS[1]],
    z: [AXIS[0], 0, AXIS[1]]
};

/**
 * The street's other end: a building across it, a shutter rolled down in its ground floor and
 * a barrier before it. The street is closed: the arcade at one end, this at the other.
 */
export const GATE = { s: -18, deep: 15, storeys: 7, shutter: { half: 7.5, high: 10.5 } } as const;

/** The places you stand in the street, as distances along it from its mouth. */
/** `out`: a few paces down from the arcade's door, where you are when something stirs. */
export const STANDS = {
    mouth: 0,
    stall: 49,
    cafe: 82,
    /** Abreast the mouth of the first new alley, where the first walk halts (`folk/walk.ts`). */
    lane1: 123,
    /** Before the mouths of the first two side alleys. */
    alley: 112.5,
    backalley: 136.5,
    /** Abreast the second new alley's mouth, on the left, out in the long empty stretch, so the road is not all in one place. */
    lane2: 222,
    out: LENGTH - 32,
    door: LENGTH - 12
} as const;

export type StreetStand = keyof typeof STANDS;

/** The stands off the middle of the road: before the espresso bar you stand back, to take it in. */
export const STAND_ASIDE: Partial<Record<StreetStand, number>> = { cafe: 1 - WIDER };

/** Where the feet stand at a place in the street. */
export const feetAt = (stand: StreetStand): Vec3Tuple => streetPoint(STANDS[stand], STAND_ASIDE[stand] ?? 0, STREET_FEET);

/** The arcade's front, closing the street: wide, ten storeys, a lit entrance in its middle. */
export const ARCADE = { s: LENGTH, half: HALF + 16, storeys: 10, door: { half: 7, high: 12 } };

/**
 * The room inside the arcade, which is built into this building (by the arcade, in its own
 * measures): where its front is along the street, how far either side, how high and how deep.
 */
export const ARCADE_ROOM = {
    s: LENGTH + 2.25,
    half: 24,
    high: 13.5,
    deep: 152,
    /** The track hall behind the front room: where it begins along the room, and how wide it is. */
    hall: { from: 56, half: 30 }
} as const;

/**
 * The window beside the doors, cut through the front and the room's wall alike (across the
 * street: the room's own x runs the other way).
 */
export const ARCADE_WINDOW = { from: 8, to: 15, low: 1.5, high: 9 } as const;

/**
 * Where the room's own grid stands in the world: its z in from its front, and its x to your
 * right as you walk in, which is against `ACROSS` (turned, never mirrored: its screens have
 * writing on them).
 */
export const arcadeFrame: Frame = {
    at: ([x, y, z]) => streetPoint(ARCADE_ROOM.s + z, -x, FLOOR + y),
    x: [-ACROSS[0], 0, -ACROSS[1]],
    z: [AXIS[0], 0, AXIS[1]]
};

/** The dome camera over the arcade's doors: beside their frame, up over the canopy, out from the face (inside the street's walls). */
export const DOME = {
    u: ARCADE.door.half + 1.5,
    y: FLOOR + ARCADE.door.high + 5.5,
    s: ARCADE.s - 2.25
};

/** Vending machines on the pavement: tall boxes with a lit face. */
export const VENDING: readonly { s: number; side: 1 | -1 }[] = [
    { s: 52, side: -1 },
    { s: 59.25, side: -1 },
    { s: 46, side: 1 },
    { s: 104, side: -1 },
    // and two in the first stretch, so it is not bare
    { s: 20, side: 1 },
    { s: 33, side: -1 }
];

/** The noodle stall, against the right-hand wall a little way down. */
export const STALL = { s: 61, side: 1 as const, long: 9 };

/**
 * The espresso bar, set into the ground floor of a left-hand building, between its pilasters: from
 * `s` along the street, and how deep its room goes back from the wall.
 */
export const CAFE = { s: 76.5, side: -1 as const, long: 15, deep: 4.5, high: 9.75 };

/** The pavement either side: how wide, and how high its top stands over the floor. */
export const PAVEMENT = { wide: 3, high: 2 * FINE } as const;

/** The top of the pavement: what the things on it stand on. */
export const PAVED = FLOOR + PAVEMENT.high;

/** The top of the road, a cube over the floor (the sea's floor stays under it). */
export const ROAD = FLOOR + FINE;

/** Lays cubes on the street's grid, standing on its floor. */
export const putter = (blocks: Blocks, seed: number, top: number): Put => kitPutter(blocks, seed, top, FLOOR);

/** The centre of row `r` of fine cubes from the floor up. */
export const rowY = (r: number) => FLOOR + (r + 0.5) * FINE;
