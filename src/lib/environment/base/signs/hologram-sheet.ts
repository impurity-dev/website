import { Hologram, yawOf } from '#lib/engine/effects/surface/hologram';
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
 * A sheet of moving light hung in the air. Put where it hangs and given a colour from outside; it is
 * one `Hologram`, which a `HologramBatch` draws with the rest.
 */
export class HologramSheet implements Placeable, Tintable {
    private readonly body: Hologram;
    private put: Transform = at([0, 0, 0]);

    constructor(private readonly props: HologramSheetProps) {
        this.body = new Hologram({ transform: this.shaped(this.put), tint: props.tint });
    }

    get transform() {
        return this.put;
    }

    place = (transform: Transform) => {
        this.put = transform;
        this.body.place(this.shaped(transform));
    };

    tint = (colour: Colour) => {
        this.body.paint(colour);
    };

    hologram = (): Hologram => this.body;

    /** Where it hangs, turned to look its way and as wide and high as it is. */
    private shaped = (transform: Transform): Transform => ({
        position: transform.position,
        rotation: [transform.rotation[0], yawOf(this.props.facing) + transform.rotation[1], transform.rotation[2]],
        scale: [this.props.wide * transform.scale[0], this.props.high * transform.scale[1], transform.scale[2]]
    });
}
