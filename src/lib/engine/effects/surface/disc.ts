/** A flat disc of light: `width` across either way, a thin `thick`, its middle at `at`. Drawn by an `Apparition`. */
import type { Instanced } from '#lib/engine/instancing/batch';
import type { Vec3Tuple } from '#lib/engine/math/math';

export type DiscProps = { at: Vec3Tuple; width: number; thick?: number };

export class Disc implements Instanced {
    private dirty = true;

    constructor(private readonly props: DiscProps) {}

    get at(): Vec3Tuple {
        return [...this.props.at];
    }

    get changed() {
        return this.dirty;
    }

    writeMatrix = (out: Float32Array, offset: number) => {
        const { at, width, thick = 0.1 } = this.props;
        out.set([width, 0, 0, 0, 0, thick, 0, 0, 0, 0, width, 0, at[0], at[1], at[2], 1], offset);
    };

    settle = () => {
        this.dirty = false;
    };
}
