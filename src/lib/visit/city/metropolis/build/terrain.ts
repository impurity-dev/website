/**
 * Ground that comes out of the water. The way's tiles lie below the surface until the puzzle is
 * solved; then the way rises, from the near end, in a wave. While the visitor crosses, only the
 * tiles near them stand: those ahead rise to meet them and those far behind sink away again,
 * so there is only ever a little ground, and the way back is called up by walking it.
 * Pure: the city draws what this says.
 */
import { CELL, Kind, type Cell } from '#lib/engine/voxels/lattice/lattice';
import { lengthOfLeg, type Leg } from '#lib/kit/waypoints';
import { CITY_WAYS, route, WAYS, type CityWay } from '#lib/visit/city/metropolis/nav/nav';
import { tableOf } from '#lib/core/data/table';
import { onDeck } from '#lib/visit/city/metropolis/wards/towns';
import type { Vec3Tuple } from '#lib/engine/math/math';

export type Tile = { cell: Cell; /** How far along the way, in units. */ d: number };

export const TERRAIN = {
    /** How deep a sunken tile lies. */
    depth: 10,
    /** How far ahead of the visitor tiles stand, and how far behind. */
    ahead: 34,
    behind: 26,
    /** The wave's speed along the way, units a second. */
    wave: 34,
    /** Seconds for a tile to rise or sink. */
    rise: 0.7
} as const;

/** Tiles along a way: three across, on the lattice, just under the feet. */
const tilesFor = (legs: readonly Leg[], seed = 0.3): Tile[] => {
    const tiles: Tile[] = [];
    const seen = new Set<string>();
    /** How far along the whole way the start of the segment in hand is. */
    let base = 0;
    for (const leg of legs) {
        for (let i = 1; i < leg.points.length; i++) {
            const [a, b] = [leg.points[i - 1], leg.points[i]];
            const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
            const [dx, dz] = [(b[0] - a[0]) / (len || 1), (b[2] - a[2]) / (len || 1)];
            const steps = Math.ceil(len / (CELL * 0.8));
            for (let s = 0; s <= steps; s++) {
                const t = s / steps;
                const p: Vec3Tuple = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
                for (const side of [-1, 0, 1]) {
                    const x = Math.round((p[0] - dz * side * CELL) / CELL) * CELL;
                    const z = Math.round((p[2] + dx * side * CELL) / CELL) * CELL;
                    const y = Math.round((p[1] - 1.1) / CELL) * CELL;
                    const key = `${x},${y},${z}`;
                    if (seen.has(key)) continue;
                    seen.add(key);
                    tiles.push({
                        cell: { at: [x, y, z], along: 0, seed, kind: Kind.Road },
                        d: base + len * t
                    });
                }
            }
            base += len;
        }
    }
    return tiles.sort((x, y) => x.d - y.d);
};

export type Ground = {
    /** How far the wave has come (units), or Infinity when it has finished and the whole way is called. */
    revealed: number;
    /** Where the visitor is along the way. */
    player: number;
    /** Whether the whole of the revealed way shows, as in the wave and when it is first fixed. */
    whole: boolean;
    /** Sunk out of the way for now, so as not to stand in front of a door. */
    aside?: boolean;
};

/** Whether a tile should be standing. */
export const standing = (tile: Tile, g: Ground) => !g.aside && tile.d < g.revealed && (g.whole || (tile.d >= g.player - TERRAIN.behind && tile.d <= g.player + TERRAIN.ahead));

/** Move each tile's rise (0 sunk .. 1 up) toward what it should be; returns whether anything moved. */
export const stepRise = (rise: Float32Array, tiles: readonly Tile[], g: Ground, dt: number) => {
    let moved = false;
    const k = dt / TERRAIN.rise;
    for (let i = 0; i < tiles.length; i++) {
        const target = standing(tiles[i], g) ? 1 : 0;
        const next = target > rise[i] ? Math.min(target, rise[i] + k) : Math.max(target, rise[i] - k);
        if (next !== rise[i]) moved = true;
        rise[i] = next;
    }
    return moved;
};

const smooth = (t: number) => t * t * (3 - 2 * t);

/** The cells to draw: each tile at its height; the fully sunk are not drawn at all. */
export const risenCells = (tiles: readonly Tile[], rise: Float32Array): Cell[] => {
    const out: Cell[] = [];
    for (let i = 0; i < tiles.length; i++) {
        if (rise[i] < 0.02) continue;
        const { cell } = tiles[i];
        out.push({
            ...cell,
            // they come up in a slight stagger, so the edge of a wave is ragged
            at: [cell.at[0], cell.at[1] - (1 - smooth(rise[i])) * TERRAIN.depth, cell.at[2]],
            along: rise[i]
        });
    }
    return out;
};

/** The distance along the way of a point, by the nearest tile (for placing the visitor). */
export const distanceAlong = (tiles: readonly Tile[], at: Vec3Tuple): number => {
    let best = 0;
    let nearest = Infinity;
    for (const t of tiles) {
        const d = Math.hypot(t.cell.at[0] - at[0], t.cell.at[2] - at[2]);
        if (d < nearest) {
            nearest = d;
            best = t.d;
        }
    }
    return best;
};

/**
 * What the rest of the experience tells the city about each way that rises: how far its wave has
 * come and whether the whole of it shows. The hub's machine writes it; the city only reads.
 */
export type WayState = { revealed: number; whole: boolean; aside?: boolean };
export const rising: Record<CityWay, WayState> = tableOf(CITY_WAYS, () => ({ revealed: 0, whole: true }));

/** Put every way back under the water. */
export const sinkAll = () => {
    for (const way of Object.values(rising)) {
        way.revealed = 0;
        way.whole = true;
        way.aside = false;
    }
};

/** The tiles of each shut way, by its id. */
/** The tiles of each way, but for those on a ward's deck: the deck is the ground there (owner, 2026-12-13). */
export const wayTiles = (): Record<CityWay, Tile[]> =>
    tableOf(CITY_WAYS, (id) => {
        const w = WAYS.find((x) => x.id === id)!;
        return tilesFor(route(w.from, w.to) ?? []).filter((t) => !onDeck(t.cell.at[0], t.cell.at[2]));
    });

/** How long a way is, end to end. */
export const lengthOfWay = (id: CityWay) => {
    const w = WAYS.find((x) => x.id === id);
    return (route(w!.from, w!.to) ?? []).reduce((n, l) => n + lengthOfLeg(l), 0);
};

/** Ground that rises is heard and sprayed only within this many units of the visitor. */
export const RISE_HEARD = { range: 60, perSecond: 4, threshold: 0.5, arrival: 0.5 } as const;

/** A stretch of a way has come up out of the water: how far from the visitor, and how far up (0 to 1). */
export type Rose = { way: string; distance: number; rise: number; at: [number, number] };

/**
 * The tiles of a way that crossed `RISE_HEARD.threshold` going up between two frames, as the one
 * nearest the visitor (or none). Pure. If more than `RISE_HEARD.arrival` of the way crossed at
 * once it was already risen on arrival, or put there whole, and makes no sound.
 */
export const riseEvents = (way: string, tiles: readonly Tile[], prev: Float32Array, next: Float32Array, visitor: Vec3Tuple): Rose | undefined => {
    let crossed = 0;
    let best: Rose | undefined;
    for (let i = 0; i < tiles.length; i++) {
        if (!(prev[i] < RISE_HEARD.threshold && next[i] >= RISE_HEARD.threshold)) continue;
        crossed++;
        const [x, , z] = tiles[i].cell.at;
        const distance = Math.hypot(x - visitor[0], z - visitor[2]);
        if (!best || distance < best.distance) best = { way, distance, rise: next[i], at: [x, z] };
    }
    if (crossed > tiles.length * RISE_HEARD.arrival) return undefined;
    return best && best.distance <= RISE_HEARD.range ? best : undefined;
};

/** Lets at most `RISE_HEARD.perSecond` crossings through each second. */
export class RiseThrottle {
    private wait = 0;
    /** Time passes; whether a crossing may be told now. */
    allow = (dt: number, crossing: boolean) => {
        this.wait = Math.max(0, this.wait - dt);
        if (!crossing || this.wait > 0) return false;
        this.wait = 1 / RISE_HEARD.perSecond;
        return true;
    };
}
