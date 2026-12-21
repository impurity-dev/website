import { CellGrid } from '#lib/core/data/cell-grid';
import { FINE, STOREY_ROWS, type Put } from '#lib/engine/voxels/facade';
import { Material, type MaterialId } from '#lib/engine/voxels/town';
import type { Placeable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';
import type { WallLine } from './wall-line';

export type WindowBaysProps = {
    wall: WallLine;
    /** How many fine columns wide the wall is. */
    cols: number;
    storeys: number;
    /** Windows in a bay, in fine cubes, and the pier between bays. */
    window: number;
    pier: number;
    /** Paler bands at each floor. */
    bands: boolean;
};

/**
 * The upper storeys of a wall: a margin of pier at each end, then windows and piers in turn, centred, each
 * storey a band, a sill row, the windows and the wall over them. Most windows are dark, some lit warm, a few cool.
 * The floor is at the position's second axis and the wall's first column at its third.
 */
export class WindowBays implements Placeable {
    private at: Transform = at([0, 0, 0]);

    get transform() {
        return this.at;
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    /** Windows and piers in turn: one bay is a window and a pier. */
    readonly bay: number;
    /** How many bays there are. */
    readonly bays: number;
    /** The column of the first window. */
    readonly first: number;
    private readonly used: number;

    constructor(private readonly props: WindowBaysProps) {
        const { cols, window, pier } = props;
        this.bay = window + pier;
        const inner = cols - 2 * 2;
        this.bays = Math.max(1, Math.floor((inner + pier) / this.bay));
        this.used = this.bays * this.bay - pier;
        this.first = 2 + Math.floor((inner - this.used) / 2);
    }

    /** The bay a column's window is in, or -1 when it is a pier. */
    private windowAt = (c: number) => {
        const i = c - this.first;
        if (i < 0 || i >= this.used) return -1;
        return i % this.bay < this.props.window ? Math.floor(i / this.bay) : -1;
    };

    emit = (put: Put, random: () => number) => {
        const { wall, cols, storeys, bands } = this.props;
        const [, floor, s0] = this.at.position;
        const rows = storeys * STOREY_ROWS;
        const lights = new CellGrid<MaterialId>();
        const lightOf = (k: number, w: number) =>
            lights.ensure(k, w, () => {
                const r = random();
                return r < 0.26 ? Material.Warm : r < 0.36 ? Material.Cool : Material.Glass;
            });
        for (let c = 0; c < cols; c++) {
            const s = s0 + (c + 0.5) * FINE;
            const w = this.windowAt(c);
            const windowEdge = w >= 0 && (this.windowAt(c - 1) !== w || this.windowAt(c + 1) !== w);
            const pilaster = c < 2 || c >= cols - 2;
            for (let r = STOREY_ROWS; r < rows; r++) {
                const k = Math.floor(r / STOREY_ROWS);
                const rr = r % STOREY_ROWS;
                const y = floor + (r + 0.5) * FINE;
                const u = wall.u(k);
                // a floor's band, the sill row, the windows, and the wall over them
                if (w < 0 || rr < 3 || rr > 9) {
                    const band = bands && rr === 0;
                    put(u, y, s, pilaster || band ? Material.Stone : Material.Concrete);
                    // the sill stands out under each window
                    if (rr === 2 && w >= 0) put(wall.u(k, 1), y, s, Material.Stone);
                    continue;
                }
                if (windowEdge || rr === 3 || rr === 9) {
                    put(u, y, s, Material.Trim);
                    continue;
                }
                // the glass sits one cube in from the face
                put(u + wall.side * FINE, y, s, lightOf(k, w));
            }
        }
    };
}
