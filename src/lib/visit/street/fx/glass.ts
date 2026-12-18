/**
 * The glass in the train's windows: one thin pane to each opening, carried along the line and
 * round its bend with the train, coming in as the train is built, and each door's going with its
 * door as it slides. A handful of panes, so the page places them each frame (`PaneGlass`).
 * Pure.
 */
import { BUILD, builtAt } from '#lib/engine/effects/build';
import type { Vec3Tuple } from '#lib/engine/shared/math';
import { ARCADE, FINE, FLOOR, RAIL, STREET_FRAME } from '#lib/visit/street/layout';
import { bendAt, onLine } from '#lib/visit/street/ways/line';
import { inDoor, TRAIN, TRAIN_FLOOR, TRAIN_LENGTH, trainBuiltAt, windowAt, yourBay } from '#lib/visit/street/ways/train';

export type Pane = {
    /** Its middle as the train is laid, in `[u, y, s]`. */
    at: Vec3Tuple;
    wide: number;
    high: number;
    /** On a door: it goes with the door, on the platform's side. */
    door: boolean;
};

/** How thick a pane is. */
const THICK = 0.08;

/** Every pane: the runs of window along each side of each car. */
export const trainPanes = (): Pane[] => {
    const panes: Pane[] = [];
    for (let c = 0; c < TRAIN.cars; c++) {
        const u0 = -TRAIN_LENGTH / 2 + c * (TRAIN.car + TRAIN.gap);
        for (const s of [RAIL.s - TRAIN.half + FINE / 2, RAIL.s + TRAIN.half - FINE / 2]) {
            // the rows of window at `u`, from the lowest cube's foot to the highest's top
            const rows = (u: number) => {
                const open: number[] = [];
                for (let y = TRAIN_FLOOR + FINE / 2; y < TRAIN_FLOOR + TRAIN.high; y += FINE) if (windowAt(u, y, s, u0)) open.push(y);
                return open.length ? ([open[0] - FINE / 2, open.at(-1)! + FINE / 2] as const) : undefined;
            };
            let from: number | undefined;
            let run: { low: number; high: number; door: boolean } | undefined;
            const close = (to: number) => {
                if (from !== undefined && run)
                    panes.push({
                        at: [(from + to) / 2, (run.low + run.high) / 2, s],
                        wide: to - from,
                        high: run.high - run.low,
                        door: run.door
                    });
                from = run = undefined;
            };
            for (let u = u0; u < u0 + TRAIN.car; u += FINE) {
                const here = rows(u + FINE / 2);
                // your own bay is one sheet, door and all, so no edge crosses your view; it goes as
                // the door beside you opens
                const door = yourBay(u + FINE / 2, s) || (inDoor(u + FINE / 2) && s < RAIL.s);
                if (run && (!here || here[0] !== run.low || here[1] !== run.high || door !== run.door)) close(u);
                if (here && !run) {
                    from = u;
                    run = { low: here[0], high: here[1], door };
                }
            }
            close(u0 + TRAIN.car);
        }
    }
    return panes;
};

/**
 * Where each pane is now, as matrices for a unit box: the train carried to `offset` along the
 * line, `built` seconds into the arrival's build (none: whole), its doors `open` (0 to 1).
 * Nothing between trains.
 */
export const paneMatrices = (panes: readonly Pane[], offset: number | undefined, built: number | undefined, open: number, out = new Float32Array(panes.length * 16)) => {
    if (offset === undefined) return out.fill(0);
    panes.forEach((pane, i) => {
        const [u, y, s] = pane.at;
        const grown = built === undefined ? 1 : Math.max(0, Math.min(1, (built - trainBuiltAt(u, y)) / BUILD.pop));
        const wide = pane.wide * (pane.door ? 1 - open : 1) * grown;
        const { heading } = bendAt(u + offset);
        const [bu, , bs] = onLine([u + offset, y, s]);
        const [x, , z] = STREET_FRAME.at([bu, y, bs]);
        const [c, n] = [Math.cos(heading), Math.sin(heading)];
        // along the line where it heads, in the world
        const { x: back, z: along } = STREET_FRAME;
        const ax = -back[0] * c + along[0] * n;
        const az = -back[2] * c + along[2] * n;
        const high = wide > 0 ? pane.high * grown : 0;
        out.set([ax * wide, 0, az * wide, 0], i * 16);
        out.set([0, high, 0, 0], i * 16 + 4);
        out.set([-az * THICK, 0, ax * THICK, 0], i * 16 + 8);
        out.set([x, y, z, 1], i * 16 + 12);
    });
    return out;
};

/**
 * The arcade's doors, as matrices for a unit box: two leaves of the same glass, `shut` (0 to 1)
 * of the way in from the sides of the frame, `built` seconds into the build round `focus` (none:
 * whole).
 */
export const arcadeDoors = (shut: number, built?: { elapsed: number; focus: Vec3Tuple }, out = new Float32Array(2 * 16)) => {
    const { half, high } = ARCADE.door;
    const wide = half * shut;
    const y = FLOOR + high / 2;
    [-1, 1].forEach((side, i) => {
        const u = side * (half - wide / 2);
        const [x, , z] = STREET_FRAME.at([u, y, ARCADE.s + FINE / 2]);
        const [ux, , uz] = STREET_FRAME.at([u + 1, y, ARCADE.s + FINE / 2]);
        const [ax, az] = [ux - x, uz - z];
        const grown = built ? Math.max(0, Math.min(1, (built.elapsed - builtAt(built.focus, [x, y, z])) / BUILD.pop)) : 1;
        const w = wide * grown;
        out.set([ax * w, 0, az * w, 0], i * 16);
        out.set([0, w > 0 ? high * grown : 0, 0, 0], i * 16 + 4);
        out.set([-az * THICK, 0, ax * THICK, 0], i * 16 + 8);
        out.set([x, y, z, 1], i * 16 + 12);
    });
    return out;
};
