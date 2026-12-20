/**
 * The arcade's glass: a pane over each cabinet's screen, the claw's case, each pinball table's
 * playfield, the high score wall, and the rail along the deck over the track. Glass is panes, never
 * cubes. Each is a middle and three edges (across, up, and its thickness), in the room's
 * measures; `paneMatrices` carries them into the world. Pure.
 */
import type { Vec3Tuple } from '#lib/engine/math/math';
import type { Frame } from '#lib/engine/voxels/town';
import { PINBALLS, PINBALL } from '#lib/visit/arcade/room/interior';
import { GALLERY } from '#lib/visit/arcade/room/structure';
import { CABINETS, RAIL, ROW_Z } from '#lib/visit/arcade/room/room';
import { SCREEN } from './arcade-screens';

export type Pane = {
    id: string;
    at: Vec3Tuple;
    across: Vec3Tuple;
    up: Vec3Tuple;
    thick: Vec3Tuple;
};

export const PANES: readonly Pane[] = [
    {
        id: 'rail',
        at: RAIL.at,
        across: [RAIL.width, 0, 0],
        up: [0, RAIL.height, 0],
        thick: [0, 0, RAIL.thick]
    },
    // a tube's glass over each cabinet's screen, the dead one's too
    ...CABINETS.map((c): Pane => ({
        id: `screen-${c.id}`,
        at: [c.x, SCREEN.middle, ROW_Z - SCREEN.before - 0.1],
        across: [SCREEN.width + 0.2, 0, 0],
        up: [0, SCREEN.height + 0.2, 0],
        thick: [0, 0, 0.06]
    })),
    // a guard along each side of the gallery over the back wall
    ...GALLERY.sides.map(([from, to], i): Pane => ({
        id: `gallery-${i}`,
        at: [(from + to) / 2, GALLERY.top + 0.65, GALLERY.from + 0.1],
        across: [to - from, 0, 0],
        up: [0, 1.3, 0],
        thick: [0, 0, 0.06]
    })),
    { id: 'claw', at: [17, 6, 28], across: [0, 0, 5], up: [0, 6, 0], thick: [0.06, 0, 0] },
    { id: 'scores', at: [-23.3, 7, 27], across: [0, 0, 13.6], up: [0, 10, 0], thick: [0.06, 0, 0] },
    // each table's playfield, climbing from the player's end to the backbox
    ...PINBALLS.map((p, i): Pane => {
        const run = PINBALL.length - 1.2;
        const [dx, dy] = [run, (run / PINBALL.length) * 1.6];
        return {
            id: `pinball-${i}`,
            at: [p.at[0] + run / 2, 2.6 + dy / 2 + 0.7, p.at[1]],
            across: [0, 0, PINBALL.width - 0.4],
            up: [dx, dy, 0],
            thick: [-0.1, 0.4, 0]
        };
    })
];

/** Every pane as the glass takes it (Babylon layout), carried onto `frame`. */
export const paneMatrices = (frame: Frame): Float32Array => {
    const out = new Float32Array(PANES.length * 16);
    const world = ([x, y, z]: Vec3Tuple): Vec3Tuple => [x * frame.x[0] + z * frame.z[0], y, x * frame.x[2] + z * frame.z[2]];
    PANES.forEach(({ at, across, up, thick }, i) => {
        const [a, u, t] = [world(across), world(up), world(thick)];
        out.set([...a, 0, ...u, 0, ...t, 0, ...frame.at(at), 1], i * 16);
    });
    return out;
};
