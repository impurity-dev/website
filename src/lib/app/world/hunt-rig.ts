/**
 * The eye and the drones looking for you, in whatever realm is shown: the eye's beam (or, over
 * a watched stretch of the city, its light on the stretch), the drones' patrol and dive, and
 * the light they throw on what they look at. Nothing hunts in a safe realm, or in a door's
 * tunnel.
 */
import { construct, type Make } from '#lib/core/make';
import type { SceneContext } from '@babylonjs/lite';
import type { Rgb } from '#lib/content/locations';
import { Beam } from '#lib/engine/effects/beam';
import type { Spot } from '#lib/engine/effects/spotlights';
import type { View } from '#lib/engine/scene/framing';
import { patrolAround, type Realm } from '#lib/engine/scene/realm';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import { Lifecycle } from '#lib/core/lifecycle';
import type { DroneFleet, WatcherSnapshot } from '#lib/kit/watcher';
import { DroneFlock, WatcherEye } from '#lib/kit/watcher/world';
import { sweepBeam } from '#lib/visit/city/ambush';
import { exposure } from '#lib/visit/city/metropolis/index';

const EYE_LIGHT: Rgb = [1, 0.07, 0.06];
const scaleRgb = ([r, g, b]: Rgb, k: number): Rgb => [r * k, g * k, b * k];

export type HuntRigProps = {
    /** Makes the parts this builds for itself; the default calls `new`. */
    make?: Make;
    scene: SceneContext;
    shaders: ShaderLibrary;
    /** The drones that hunt. */
    fleet: DroneFleet;
    /** The drones' nearness changed (tenths, 0..10). */
    onNear?: (level: number) => void;
};

export class HuntRig extends Lifecycle {
    protected readonly make: Make;
    private readonly eye: WatcherEye;
    /** The eye's search beam. */
    private readonly beam: Beam;
    private readonly drones: DroneFlock;

    /** How near the drones are, in tenths, as last told. */
    private told = 0;
    private readonly onNear: (level: number) => void;

    constructor(props: HuntRigProps) {
        super();
        this.make = props.make ?? construct;
        const { scene, shaders, fleet, onNear = () => {} } = props;
        this.onNear = onNear;
        this.eye = this.own(this.make(WatcherEye, { scene, shaders }));
        this.beam = this.own(this.make(Beam, { scene, shaders, name: 'eye-beam', tint: EYE_LIGHT }));
        this.drones = this.own(this.make(DroneFlock, { make: this.make, scene, shaders, fleet }));
    }

    /** Whether there is nothing yet to hunt you (the opening, before anything stirs). */
    private calmed = false;

    /** Put the eye, its beam and the drones away altogether, or let them be. */
    quiet = (quiet: boolean) => {
        this.calmed = quiet;
        if (!quiet) return;
        this.eye.hide();
        this.beam.set(undefined, 0);
        this.drones.hide();
        this.tell();
    };

    /** Nothing hunts: the drones out of sight, the eye unlit. */
    rest = (delta: number, view: View) => {
        if (this.calmed) return;
        this.eye.update(delta, { snapshot: undefined, view });
        this.beam.set(undefined, delta);
        this.drones.hide();
        this.tell();
    };

    /** The drones are put away (a realm left behind). */
    hide = () => {
        this.drones.hide();
        this.tell();
    };

    /** The drones start their patrol afresh (a realm come to). */
    relocate = () => this.drones.relocate();

    /**
     * One frame of the hunt in `realm` (`hub`: whether it is the city, whose watched stretches
     * the eye lights).
     */
    update = (delta: number, { realm, hub, snapshot, view }: { realm: Realm; hub: boolean; snapshot: WatcherSnapshot | undefined; view: View }) => {
        if (this.calmed) return;
        const stare = this.eye.update(delta, { snapshot, view, host: realm.hostEye });
        const encounter = snapshot?.encounter;
        // over a watched stretch the eye's light is on the stretch; and a drone is not the eye's doing
        const watched = hub && !encounter && realm.hostEye ? sweepBeam(exposure, realm.hostEye.placement.centre) : undefined;
        const beam = encounter?.source === 'drone' ? undefined : (watched ?? stare);
        this.beam.set(beam, delta);
        const dive = encounter?.source === 'drone' ? (Number.isFinite(encounter.limit) ? 1 - encounter.remaining / encounter.limit : 0.6) : undefined;
        const spots: Spot[] = beam
            ? [
                  {
                      at: beam.tip,
                      radius: beam.radius * 1.7,
                      colour: scaleRgb(EYE_LIGHT, beam.power * 1.6)
                  }
              ]
            : [{ at: [0, 0, 0], radius: 0, colour: [0, 0, 0] }];
        const patrol = realm.patrol ?? patrolAround(realm.rig(0));
        const air = realm.air?.bind(realm);
        spots.push(...this.drones.update(delta, { patrol, snapshot, view, dive, air }));
        realm.light?.(spots);
        this.tell();
    };

    private tell = () => {
        const level = Math.round(this.drones.nearness * 10);
        if (level === this.told) return;
        this.told = level;
        this.onNear(level);
    };
}
