import type { Put } from '#lib/engine/voxels/facade';
import { PaperLantern } from '#lib/environment/base/props/paper-lantern';
import { Wire } from '#lib/environment/base/props/wire';
import type { Placeable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';

export type LanternStringProps = {
    /** How far it runs along the first axis, from its position. */
    span: number;
    /** How far the string hangs at its middle. */
    sag: number;
    /** The gap between lanterns, and how far in from each end the first and last hang. */
    every: number;
    inset: number;
    /** The size of one cube. */
    thin: number;
};

/** A wire slung across with paper lanterns hung along it. Its near end, at the height the lanterns hang from, is at the position. */
export class LanternString implements Placeable {
    private at: Transform = at([0, 0, 0]);

    constructor(private readonly props: LanternStringProps) {}

    get transform() {
        return this.at;
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    /**
     * Its cubes: the wire (a little above where the lanterns hang from), then each lantern. `lantern` gives the
     * `Put` of the one at `u`, so each can have a light of its own and go out in its own time.
     */
    emit = (wire: Put, lantern: (u: number) => Put) => {
        const { span, sag, every, inset, thin } = this.props;
        const [x, y, s] = this.at.position;
        const string = new Wire({ span, sag, skew: 0, thin });
        string.place(at([x, y + 0.6, s]));
        string.emit(wire);
        for (let u = x + inset; u <= x + span - inset; u += every) {
            const t = (u - x) / span;
            const hung = new PaperLantern({ thin });
            hung.place(at([u, y - sag * Math.sin(t * Math.PI), s]));
            hung.emit(lantern(u));
        }
    };
}
