import type { Hologram } from '#lib/engine/effects/surface/holograms';
import type { Colour, Placeable, Tintable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';

export type HologramSheetProps = {
    /** The way it looks, a step on the ground. */
    facing: readonly [number, number];
    wide: number;
    high: number;
    tint: Colour;
};

/**
 * A sheet of moving light hung in the air. Put where it hangs and given a colour from outside; `hologram()` is
 * what a renderer reads.
 */
export class HologramSheet implements Placeable, Tintable {
    private at: Transform = at([0, 0, 0]);
    private colour: Colour;

    constructor(private readonly props: HologramSheetProps) {
        this.colour = props.tint;
    }

    get transform() {
        return this.at;
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    tint = (colour: Colour) => {
        this.colour = colour;
    };

    hologram = (): Hologram => ({
        at: [...this.at.position],
        facing: this.props.facing,
        wide: this.props.wide,
        high: this.props.high,
        tint: this.colour
    });
}
