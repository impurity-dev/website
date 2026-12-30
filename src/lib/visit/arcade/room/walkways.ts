/**
 * The ways between the arcade's spots, found rather than drawn: every pair of spots gets a direct
 * way over the room's own solids (a grid, A*, then pulled straight and its corners rounded), so
 * the feet walk one smooth line from where they are to where they are going, never a zigzag
 * through other spots and never a sharp turn (owner, 2026-12-14). Pure; built once, from the
 * very cubes the room is made of, so a move of a cabinet moves the walk with it.
 */
import { CellGrid } from '#lib/core/data/cell-grid';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { Layout, type Route } from '#lib/kit/waypoints';
import { arcadeBlocks } from './interior';
import { EYES, ROOM, SPOTS, STANDS, type Spot } from './room';

/** The grid the walk is found on, and how far from a solid the feet keep. */
const CELL = 0.75;
const KEEP = 0.9;
/** The widest corner is rounded off with this reach (halved until it clears). */
const ROUND = 3;
const BODY_FROM = 0.8;
const BODY_TO = EYES + 0.3;

type Pt = [number, number];

/** What stands in the way of a body, as footprints in the room's measures. */
const solids = (): { x: number; z: number; h: number }[] =>
    arcadeBlocks()
        .filter((b) => b.at[1] + b.size / 2 > BODY_FROM && b.at[1] - b.size / 2 < BODY_TO)
        .map((b) => ({ x: b.at[0], z: b.at[2], h: b.size / 2 }));

/** Whether a point is too near a solid (or outside the walls): a hash of the footprints. */
const blocker = () => {
    const bins = new CellGrid<{ x: number; z: number; h: number }[]>();
    for (const s of solids()) {
        const [i, j] = [Math.floor(s.x / 2), Math.floor(s.z / 2)];
        bins.ensure(i, j, () => []).push(s);
    }
    return (x: number, z: number, keep: number) => {
        if (x < ROOM.left + keep || x > ROOM.right - keep || z < ROOM.front - 8 || z > ROOM.back - keep) return true;
        const [ci, cj] = [Math.floor(x / 2), Math.floor(z / 2)];
        for (let i = ci - 1; i <= ci + 1; i++)
            for (let j = cj - 1; j <= cj + 1; j++) for (const s of bins.get(i, j) ?? []) if (Math.abs(x - s.x) < s.h + keep && Math.abs(z - s.z) < s.h + keep) return true;
        return false;
    };
};

const clearLine = (blocked: (x: number, z: number, k: number) => boolean, a: Pt, b: Pt, keep: number) => {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.2);
    for (let i = 0; i <= n; i++) {
        const t = i / n;
        if (blocked(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, keep)) return false;
    }
    return true;
};

/** The grid's shortest way (8 ways on) between two points, as the cells' middles. */
const search = (blocked: (x: number, z: number, k: number) => boolean, from: Pt, to: Pt): Pt[] => {
    const [w, d] = [Math.ceil((ROOM.right - ROOM.left) / CELL), Math.ceil((ROOM.back - ROOM.front + 8) / CELL)];
    const cellOf = ([x, z]: Pt): [number, number] => [Math.round((x - ROOM.left) / CELL), Math.round((z - ROOM.front + 8) / CELL)];
    const pointOf = ([i, j]: [number, number]): Pt => [ROOM.left + i * CELL, ROOM.front - 8 + j * CELL];
    const id = (i: number, j: number) => j * w + i;
    const [start, goal] = [cellOf(from), cellOf(to)];
    const cost = new Map<number, number>([[id(...start), 0]]);
    const came = new Map<number, number>();
    const open: { f: number; c: [number, number] }[] = [{ f: 0, c: start }];
    const near = (c: [number, number]) => Math.hypot(c[0] - goal[0], c[1] - goal[1]) < 1.5;
    while (open.length) {
        open.sort((a, b) => a.f - b.f);
        const { c } = open.shift()!;
        if (near(c)) {
            const path: Pt[] = [to];
            for (let at = id(...c); ;) {
                const [i, j] = [at % w, Math.floor(at / w)];
                path.unshift(pointOf([i, j]));
                const prev = came.get(at);
                if (prev === undefined) break;
                at = prev;
            }
            path[0] = from;
            return path;
        }
        for (const [di, dj] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
            [1, 1],
            [1, -1],
            [-1, 1],
            [-1, -1]
        ]) {
            const n: [number, number] = [c[0] + di, c[1] + dj];
            if (n[0] < 0 || n[1] < 0 || n[0] >= w || n[1] >= d) continue;
            const [x, z] = pointOf(n);
            // the ends are always walkable: a stand sits by what it faces
            const free = !blocked(x, z, KEEP) || Math.hypot(x - from[0], z - from[1]) < 1.6 || Math.hypot(x - to[0], z - to[1]) < 1.6;
            if (!free) continue;
            const step = (cost.get(id(...c)) ?? 0) + Math.hypot(di, dj);
            if (step >= (cost.get(id(...n)) ?? Infinity)) continue;
            cost.set(id(...n), step);
            came.set(id(...n), id(...c));
            open.push({ f: step + Math.hypot(n[0] - goal[0], n[1] - goal[1]), c: n });
        }
    }
    return [from, to];
};

/** The same way with every corner it need not have cut out: straight where the eye can see. */
const pulled = (blocked: (x: number, z: number, k: number) => boolean, path: Pt[]): Pt[] => {
    const out: Pt[] = [path[0]];
    let at = 0;
    while (at < path.length - 1) {
        let far = path.length - 1;
        while (far > at + 1 && !clearLine(blocked, path[at], path[far], KEEP)) far--;
        out.push(path[far]);
        at = far;
    }
    return out;
};

/** The corners rounded: each cut back by `reach` and joined by a gentle curve. */
const rounded = (blocked: (x: number, z: number, k: number) => boolean, path: Pt[]): Pt[] => {
    for (let reach = ROUND; reach >= 0.75; reach /= 2) {
        const out: Pt[] = [path[0]];
        for (let i = 1; i < path.length - 1; i++) {
            const [a, b, c] = [path[i - 1], path[i], path[i + 1]];
            const [la, lc] = [Math.hypot(a[0] - b[0], a[1] - b[1]), Math.hypot(c[0] - b[0], c[1] - b[1])];
            const r = Math.min(reach, la * 0.45, lc * 0.45);
            const p: Pt = [b[0] + ((a[0] - b[0]) / la) * r, b[1] + ((a[1] - b[1]) / la) * r];
            const q: Pt = [b[0] + ((c[0] - b[0]) / lc) * r, b[1] + ((c[1] - b[1]) / lc) * r];
            for (let t = 0; t <= 1.0001; t += 0.2)
                out.push([(1 - t) * (1 - t) * p[0] + 2 * (1 - t) * t * b[0] + t * t * q[0], (1 - t) * (1 - t) * p[1] + 2 * (1 - t) * t * b[1] + t * t * q[1]]);
        }
        out.push(path.at(-1)!);
        if (out.every((p, i) => !i || clearLine(blocked, out[i - 1], p, KEEP * 0.9))) return out;
    }
    return path;
};

/** Every pair of spots, one direct way each, walkable either way. */
const routes = (): Route[] => {
    const blocked = blocker();
    const out: Route[] = [];
    SPOTS.forEach((from, i) =>
        SPOTS.slice(i + 1).forEach((to) => {
            const [a, b] = [STANDS[from].feet, STANDS[to].feet];
            const way = rounded(blocked, pulled(blocked, search(blocked, [a[0], a[2]], [b[0], b[2]])));
            const via = way.slice(1, -1).map(([x, z]): Vec3Tuple => [x, 0, z]);
            out.push({ from, to, via });
        })
    );
    return out;
};

export const ROUTES: readonly Route[] = routes();

/** The room's spots as waypoints (`kit/waypoints`): where the feet stand, and what the eyes rest on. */
// eslint-disable-next-line no-restricted-syntax -- pure data built once from a table, not a service
export const ARCADE_LAYOUT = new Layout({
    table: {
        waypoints: Object.fromEntries(SPOTS.map((s) => [s, { at: STANDS[s].feet, look: STANDS[s].faces }])) as Record<Spot, { at: Vec3Tuple; look: Vec3Tuple }>,
        ways: ROUTES
    }
});
