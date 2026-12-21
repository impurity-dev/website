import { FINE } from '#lib/engine/voxels/facade';

export type WallLineProps = {
    /** Which side of its street the wall is on: +1 or -1. */
    side: 1 | -1;
    /** Where the wall's line is, from the middle of the street. */
    face: number;
    /** The storey from which the wall steps back, if it does. */
    setback?: number;
};

/** How far the wall steps back when it does: three fine cubes. */
const STEP = 3 * FINE;

/** Where a wall's outer face is at each storey: the line the things hung on a wall measure from. */
export class WallLine {
    constructor(private readonly props: WallLineProps) {}

    get side() {
        return this.props.side;
    }

    /** How far the face stands back from the line at `storey`. */
    inset = (storey: number) => (this.props.setback !== undefined && storey >= this.props.setback ? STEP : 0);

    /** The face at `storey`, `out` cubes out from it. */
    u = (storey: number, out = 0) => this.props.side * (this.props.face + this.inset(storey) + FINE / 2 - out * FINE);
}
