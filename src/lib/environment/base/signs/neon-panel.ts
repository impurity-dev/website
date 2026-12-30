import type { NeonSignProps, NeonState } from '#lib/engine/effects/light/neon';
import { Channels } from '#lib/environment/control/dials';
import type { Colour, Placeable, Tintable, Tunable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';

export type NeonPanelProps = {
    id: string;
    text: string;
    /** Read top to bottom. */
    vertical?: boolean;
    /** The height of one character, in world units. */
    size: number;
    /** The colour of its tube while calm. */
    colour: Colour;
    /** 0 steady, 1 catches now and then, 2 keeps its own time. */
    flicker?: NeonState['flicker'];
    /** What the tube goes to as `anger` rises. */
    angry?: Colour;
    /** What the tube goes to, part of the way, when it is `wrong`. */
    sick?: Colour;
};

const ANGRY: Colour = [1, 0.07, 0.13];
const SICK: Colour = [0.78, 1, 0.69];
/** How far a wholly wrong tube goes toward its sick colour. */
const SICK_SHARE = 0.55;

const mix = (a: Colour, b: Colour, t: number): Colour => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/**
 * A neon sign: words as a lit panel (never voxel text). It is placed, faced and tinted from outside, and
 * driven through three channels: `lit` (0 dark to 1 lit), `anger` (0 calm to 1 wholly angry: the tube goes
 * to red) and `wrong` (0 to 1: lit a little sick). `state()` is what a renderer reads.
 */
export class NeonPanel implements Placeable, Tintable, Tunable {
    private readonly dials = new Channels();
    private colour: Colour;
    private across: readonly [number, number] = [1, 0];
    private out: readonly [number, number] = [0, 1];
    private at: Transform = at([0, 0, 0]);

    constructor(private readonly props: NeonPanelProps) {
        this.colour = props.colour;
        this.dials.declare('lit', { value: 1 });
        this.dials.declare('anger');
        this.dials.declare('wrong');
    }

    get channels() {
        return this.dials.channels;
    }

    get transform() {
        return this.at;
    }

    /** The words to letter: the panel's own size, and what it reads. */
    get sign(): NeonSignProps {
        const { id, text, size, vertical = false } = this.props;
        return { id, text, vertical, size };
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    tint = (colour: Colour) => {
        this.colour = colour;
    };

    /** Which way it reads: `across` is to the viewer's right, `out` away from them, on the ground, at right angles. */
    face = (across: readonly [number, number], out: readonly [number, number]) => {
        this.across = across;
        this.out = out;
    };

    state = (): NeonState => {
        const sick = mix(this.colour, this.props.sick ?? SICK, SICK_SHARE * this.dials.value('wrong'));
        return {
            id: this.props.id,
            at: [...this.at.position],
            across: this.across,
            out: this.out,
            colour: mix(sick, this.props.angry ?? ANGRY, this.dials.value('anger')),
            lit: this.dials.value('lit'),
            flicker: this.props.flicker ?? 0
        };
    };
}
