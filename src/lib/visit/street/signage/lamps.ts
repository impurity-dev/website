/**
 * The street's own lamps: the light it throws on whatever is drawn in it (`lightsAt`), and the
 * welcome billboard's small lamps shining up its face while you ride in.
 */
import { construct, type Make } from '#lib/core/make';
import type { SceneContext } from '@babylonjs/lite';
import { Beam } from '#lib/engine/effects/beam';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { Spot } from '#lib/engine/effects/spotlights';
import { Lifecycle } from '#lib/core/lifecycle';
import { WELCOME_FACE, welcomeLamps } from '#lib/visit/street/entrance';
import { streetPoint } from '#lib/visit/street/street';
import { lightsAt, RIDE_DIM, STREET_DIM } from '#lib/visit/street/signage/lights';

const WELCOME_LAMPS = welcomeLamps();

/** What takes the street's lamps: a skin of the street. */
export type Lit = { setLamps(lamps: readonly Spot[], dim: number): void };

export type StreetLampsProps = {
    /** Makes the parts this builds for itself; the default calls `new`. */
    make?: Make;
    scene: SceneContext;
    shaders: ShaderLibrary;
    /** Everything the lamps light. */
    lit: readonly Lit[];
    /** Whether less motion is asked for: the lights hold still. */
    steady: boolean;
};

export class StreetLamps extends Lifecycle {
    protected readonly make: Make;
    private readonly welcome: Beam[];

    constructor(private readonly props: StreetLampsProps) {
        super();
        this.make = props.make ?? construct;
        const { scene, shaders } = props;
        // the welcome billboard's lamps, small, shining up its face
        this.welcome = WELCOME_LAMPS.map((_, i) =>
            this.own(
                this.make(Beam, {
                    scene,
                    shaders,
                    name: `street-welcome-${i}`,
                    tint: [1, 0.86, 0.6]
                })
            )
        );
    }

    /** Its lamps, as they are now, round the eyes. `open`: you are in the open air (a ride). */
    light = (frame: { time: number; along: number; aside: number; floor: number; train: number | undefined; passing: readonly Spot[]; open: boolean }) => {
        const eye = streetPoint(frame.along, frame.aside, frame.floor + 8);
        const lamps = lightsAt({
            time: frame.time,
            eye,
            train: frame.train,
            passing: frame.passing,
            steady: this.props.steady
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
