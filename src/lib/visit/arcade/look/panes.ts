/**
 * The arcade's glass: a pane over each cabinet's screen, the claw's case, each pinball table's
 * playfield, the high score wall, and the rail along the deck over the track. Glass is panes, never
 * cubes. Each is a size and a turn in the room's
 * measures; `placePanes` carries them into the world. Pure.
 */
import type { Pane } from '#lib/engine/effects/surface/pane';
import type { Vec3Tuple } from '#lib/engine/math/math';
import type { Frame } from '#lib/engine/voxels/town';
import { PINBALLS, PINBALL } from '#lib/visit/arcade/room/interior';
import { GALLERY } from '#lib/visit/arcade/room/structure';
import { CABINETS, RAIL, ROW_Z } from '#lib/visit/arcade/room/room';
import { SCREEN } from './arcade-screens';

export type PaneSpec = {
    id: string;
    at: Vec3Tuple;
    /** `[wide, high, thick]`, in the room's measures. */
    size: Vec3Tuple;
    /** The turn about the vertical that has its width run along `x` (0) or `z` (-a quarter turn). */
    yaw: number;
    /** How far it leans back from standing, about its width (a table's playfield climbs). */
    lean?: number;
};

/** Its width runs along the room's z. */
const ALONG_Z = -Math.PI / 2;

export const PANES: readonly PaneSpec[] = [
    {
        id: 'rail',
        at: RAIL.at,
        size: [RAIL.width, RAIL.height, RAIL.thick],
        yaw: 0
    },
    // a tube's glass over each cabinet's screen, the dead one's too
    ...CABINETS.map((c): PaneSpec => ({
        id: `screen-${c.id}`,
        at: [c.x, SCREEN.middle, ROW_Z - SCREEN.before - 0.1],
        size: [SCREEN.width + 0.2, SCREEN.height + 0.2, 0.06],
        yaw: 0
    })),
    // a guard along each side of the gallery over the back wall
    ...GALLERY.sides.map(([from, to], i): PaneSpec => ({
        id: `gallery-${i}`,
        at: [(from + to) / 2, GALLERY.top + 0.65, GALLERY.from + 0.1],
        size: [to - from, 1.3, 0.06],
        yaw: 0
    })),
    { id: 'claw', at: [17, 6, 28], size: [5, 6, 0.06], yaw: ALONG_Z },
    { id: 'scores', at: [-23.3, 7, 27], size: [13.6, 10, 0.06], yaw: ALONG_Z },
    // each table's playfield, climbing from the player's end to the backbox
    ...PINBALLS.map((p, i): PaneSpec => {
        const run = PINBALL.length - 1.2;
        const rise = (run / PINBALL.length) * 1.6;
        return {
            id: `pinball-${i}`,
            at: [p.at[0] + run / 2, 2.6 + rise / 2 + 0.7, p.at[1]],
            size: [PINBALL.width - 0.4, Math.hypot(run, rise), 0.4],
            yaw: ALONG_Z,
            lean: Math.atan2(rise, run) - Math.PI / 2
        };
    })
];

/** Every pane set as the glass takes it, carried onto `frame` (its turn about the vertical); `items[i]` is `PANES[i]`. */
export const placePanes = (items: readonly Pane[], frame: Frame) => {
    const turn = Math.atan2(-frame.x[2], frame.x[0]);
    PANES.forEach(({ at, size, yaw, lean = 0 }, i) => items[i].place({ position: frame.at(at), rotation: [lean, yaw + turn, 0], scale: size }));
};
