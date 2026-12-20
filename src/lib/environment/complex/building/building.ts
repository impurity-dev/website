import { building, farBuilding, STOREY, type Building as Spec, type Style } from '#lib/engine/voxels/facade';
import type { Blocks } from '#lib/engine/voxels/town';
import type { Anchored, Placeable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';

export type FrontageProps = {
    /** Which side of its street it stands on: +1 or -1. */
    side: 1 | -1;
    /** From and to, along the street. */
    span: readonly [number, number];
    storeys: number;
    /** How deep it is, back from its front. */
    depth: number;
    seed: number;
    /** How its front is dressed (`styleOf` draws one from a seed). */
    style: Style;
};

/**
 * One building: a dressed front, solid sides, back and roof, and its rooftop. Placed with its floor at the
 * position's second axis and its front on the line at its first, `emit` lays it in full and `far` as seen from
 * a distance. Named place: `roof`.
 */
export class Frontage implements Placeable, Anchored {
    private at: Transform = at([0, 0, 0]);

    constructor(private readonly props: FrontageProps) {}

    /** The one a `spec` of a row of buildings describes, standing on `floor` with its front on the line `face`. */
    static of(spec: Spec, ground: { floor: number; face: number }): Frontage {
        const { side, s0, s1, storeys, depth, seed, style } = spec;
        const made = new Frontage({ side, span: [s0, s1], storeys, depth, seed, style });
        made.place(at([ground.face, ground.floor, 0]));
        return made;
    }

    get transform() {
        return this.at;
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    private spec = (): Spec => {
        const { side, span, storeys, depth, seed, style } = this.props;
        return { side, s0: span[0], s1: span[1], storeys, depth, seed, style };
    };

    private ground = () => ({ floor: this.at.position[1], face: this.at.position[0] });

    emit = (blocks: Blocks) => building(blocks, this.spec(), this.ground());

    far = (blocks: Blocks) => farBuilding(blocks, this.spec(), this.ground());

    anchor = (name: string): Transform => {
        const { span, storeys } = this.props;
        if (name === 'roof') return at([this.at.position[0], this.at.position[1] + storeys * STOREY, (span[0] + span[1]) / 2]);
        throw new Error(`no anchor '${name}'`);
    };
}
