/**
 * The street's own lamps: the light it throws on whatever is drawn in it (`lightsAt`), and the
 * welcome billboard's small lamps shining up its face while you ride in.
 */
import { Beam } from '#lib/engine/effects/light/beam';
import type { Spot } from '#lib/engine/effects/light/spotlights';
import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
import { WELCOME_FACE, welcomeLamps } from '#lib/visit/street/rail/entrance';
import { streetPoint } from '#lib/visit/street/street';
import { lightsAt, RIDE_DIM, STREET_DIM } from './street-lights';
import type { Lamps } from '#lib/visit/street/folk/walk';

export const WELCOME_LAMPS = welcomeLamps();

/** What takes the street's lamps: a skin of the street. */
type Lit = { setLamps(lamps: readonly Spot[], dim: number): void };

export type StreetLampsProps = {
    /** The welcome sign's lamps' beams, one for each of `WELCOME_LAMPS`. */
    welcome: Beam[];
    /** Everything the lamps light. */
    lit: readonly Lit[];
    /** Whether less motion is asked for: the lights hold still. */
    steady: boolean;
};

export class StreetLamps extends Lifecycle {
    private readonly welcome: Beam[];

    constructor(private readonly props: StreetLampsProps) {
        super();
        // the welcome billboard's lamps, small, shining up its face
        this.welcome = props.welcome.map((beam) => this.own(beam));
    }

    /** Its lamps, as they are now, round the eyes. `open`: you are in the open air (a ride). */
    light = (frame: { time: number; along: number; aside: number; floor: number; train: number | undefined; passing: readonly Spot[]; open: boolean; lanes?: Lamps }) => {
        const eye = streetPoint(frame.along, frame.aside, frame.floor + 8);
        const lamps = lightsAt({
            time: frame.time,
            eye,
            train: frame.train,
            passing: frame.passing,
            steady: this.props.steady,
            lanes: frame.lanes
        });
        const dim = frame.open ? RIDE_DIM : STREET_DIM;
        for (const skin of this.props.lit) skin.setLamps(lamps, dim);
    };

    /** The sign's lamps are lit only while you ride in. */
    shine = (lit: boolean, dt: number) => {
        const { climb, radius } = WELCOME_FACE.lamps;
        WELCOME_LAMPS.forEach(([u, y, s], i) =>
            this.welcome[i].set(
                lit
                    ? {
                          apex: streetPoint(s, u, y),
                          tip: streetPoint(s, u, y + climb),
                          radius,
                          power: 0.35
                      }
                    : undefined,
                dt
            )
        );
    };
}
