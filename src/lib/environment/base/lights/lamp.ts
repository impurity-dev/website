import type { Spot } from '#lib/engine/effects/light/spotlights';
import { Channels } from '#lib/environment/control/dials';
import type { Colour, Placeable, Switchable, Tintable, Tunable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';

export type Breath = {
    /** Times a second. */
    rate: number;
    phase?: number;
    /** The least it breathes down to, as a share of its reach. */
    low?: number;
};

export type LampProps = {
    /** How far its light reaches. */
    radius: number;
    colour: Colour;
    /** None: it burns steady. */
    breath?: Breath;
};

/**
 * A point lamp. It is put, switched and tinted from outside, and driven by one channel, `intensity` (0 dark to
 * 1 full). `spot(time)` is the light a renderer reads: dark when it is off, breathing if it was made to.
 */
export class Lamp implements Placeable, Switchable, Tintable, Tunable {
    private readonly dials = new Channels();
    private at: Transform = at([0, 0, 0]);
    private colour: Colour;
    private lit = true;

    constructor(private readonly props: LampProps) {
        this.colour = props.colour;
        this.dials.declare('intensity', { value: 1 });
    }

    get channels() {
        return this.dials.channels;
    }

    get transform() {
        return this.at;
    }

    get on() {
        return this.lit;
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    set = (on: boolean) => {
        this.lit = on;
    };

    tint = (colour: Colour) => {
        this.colour = colour;
    };

    spot = (time = 0): Spot => {
        const { radius, breath } = this.props;
        const low = breath?.low ?? 0.8;
        const share = breath ? low + (1 - low) * (0.5 + 0.5 * Math.sin(time * breath.rate * Math.PI * 2 + (breath.phase ?? 0))) : 1;
        return { at: [...this.at.position], radius: this.lit ? radius * this.dials.value('intensity') * share : 0, colour: this.colour };
    };
}
