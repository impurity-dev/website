/**
 * One pane of glass: a flat sheet placed by a `Transform` (its position the middle, its rotation
 * how it stands, its scale `[wide, high, thick]`). Not voxels: a pane is one smooth sheet. It knows
 * nothing of the GPU; a `PaneBatch` draws it with the others.
 */
import type { Instanced } from '#lib/engine/instancing/batch';
import { composeToArray, quatFromEulerToRef, type QuatTuple } from '#lib/engine/math/math';
import type { Transform } from '#lib/engine/math/placement';

const turn: QuatTuple = [0, 0, 0, 1];

export class Pane implements Instanced {
    private placed: Transform | undefined;
    private dirty = true;

    /** Where it stands (none: it is hidden). */
    get transform() {
        return this.placed;
    }

    get changed() {
        return this.dirty;
    }

    /** Whether it is drawn at all. */
    get shown() {
        return this.placed !== undefined;
    }

    place = (transform: Transform) => {
        this.placed = transform;
        this.dirty = true;
    };

    /** Draw nothing of it for now. */
    hide = () => {
        if (!this.placed) return;
        this.placed = undefined;
        this.dirty = true;
    };

    writeMatrix = (out: Float32Array, offset: number) => {
        if (!this.placed) return void out.fill(0, offset, offset + 16);
        const { position, rotation, scale } = this.placed;
        composeToArray(scale, quatFromEulerToRef(rotation[0], rotation[1], rotation[2], turn), position, out, offset);
    };

    settle = () => {
        this.dirty = false;
    };
}
