/**
 * Going from one realm to another: lunge out, the wipe or (between realms that can come
 * undone) a door's tunnel, swap, burst in, settle. A trip asked for during another is queued
 * and made when it lands. This keeps the trip; the controller says when one starts and ends.
 */
import { construct, type Make } from '#lib/core/make';
import { Lifecycle } from '#lib/core/lifecycle';
import type { SceneContext } from '@babylonjs/lite';
import { getLocation, HUB_ID, type Rgb } from '#lib/content/locations';
import type { Announces } from '#lib/core/messaging/channels';
import type { CameraRig } from '#lib/engine/cameras/camera-rig';
import type { Pose } from '#lib/engine/cameras/director';
import { pushPose, type Realm } from '#lib/engine/scene/realm';
import {
    advanceElapsed,
    BASE_FOV,
    durationOf,
    PORTAL_TIMING,
    sampleTransition,
    TIMING,
    TRIP,
    tunnelAt,
    WARP_FOV,
    WARP_IN,
    type TransitionPlan
} from '#lib/engine/scene/transition';
import { NO_WORMHOLE, Wormhole } from '#lib/engine/scene/wormhole';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { Events } from '#lib/app/messages';
import type { Settings } from '#lib/core/settings';

/** The longest step the way in takes in one frame, so a hitch never skips the tunnel. */
const MAX_STEP = 0.1;

/** What is left of a trip through a door when it is skipped: the last settling in. */
const SKIPPED_TAIL = 0.25;

/** Paints the full-screen voxel wipe: `cover` 0 = clear, 1 = covered, in `color`. */
export type CoverListener = (cover: number, color: Rgb) => void;

export type Jump = {
    plan: TransitionPlan;
    from: Realm;
    to: Realm;
    elapsed: number;
    swapped: boolean;
    /** The old realm has been put away and the new is not yet shown: only the tunnel is left. */
    hidden?: boolean;
};

/** What a trip reads of the world it crosses, live. */
export type TravelWorld = {
    readonly camera: CameraRig | undefined;
    readonly current: Realm | undefined;
    /** The city: coming into it part way along the opening, you surface where you stand. */
    readonly hub: Realm | undefined;
    /** Where the visitor stands in the opening, if they stand somewhere of its. */
    standing: () => Pose | undefined;
};

/** What a trip makes happen to the world. */
export type TravelHost = {
    /** Show this realm now, and put the one shown away. */
    show: (realm: Realm) => void;
    /** The old realm is put away: whatever hunted in it too. */
    hidden: () => void;
    /** A trip sets off, and lands. */
    setOff: () => void;
    land: () => void;
    cover: CoverListener;
    /** What the visitor asked of the page. */
    settings: Settings;
};

export type WarpProps = {
    /** Makes the parts this builds for itself; the default calls `new`. */
    make?: Make;
    scene: SceneContext;
    shaders: ShaderLibrary;
    world: TravelWorld;
    host: TravelHost;
    events: Announces<Pick<Events, 'world.travelling' | 'world.arrived'>>;
};

export class Warp extends Lifecycle {
    protected readonly make: Make;
    private readonly wormhole: Wormhole;
    private jump: Jump | undefined;
    private queued: string | undefined;
    /** The way into the world: seconds into the tunnel, and the realm waiting at its end. */
    private inbound: { elapsed: number; realm: Realm; lit: boolean } | undefined;

    constructor(private readonly props: WarpProps) {
        super();
        this.make = props.make ?? construct;
        this.wormhole = this.make(Wormhole, { scene: props.scene, shaders: props.shaders });
        this.own(this.wormhole);
    }

    /** The trip under way, if any. */
    get trip(): Readonly<Jump> | undefined {
        return this.jump;
    }

    /** In the tunnel on the way into the world, with nothing of it shown yet. */
    get emerging(): boolean {
        return !!this.inbound && !this.inbound.lit;
    }

    /**
     * The way into the world: only the voxel tunnel, with `realm` at its end. The realm is held
     * unmade, not put away: it must go on running (the train you arrive on is already moving).
     */
    warpIn = (realm: Realm) => {
        if (this.jump || this.inbound) return;
        this.inbound = { elapsed: 0, realm, lit: false };
        this.props.host.hidden();
    };

    /**
     * One frame of the way in, round `pose`: the lens to see it through, and whether the light
     * has just filled the view (the realm is shown again, to be built). Nothing when not on it.
     */
    emerge = (delta: number, pose: Pose, fov: number) => {
        const inbound = this.inbound;
        if (!inbound) return undefined;
        inbound.elapsed += Math.min(MAX_STEP, delta);
        const { elapsed, realm } = inbound;
        const arrived = !inbound.lit && elapsed >= WARP_IN.cut;
        if (arrived) inbound.lit = true;
        else if (!inbound.lit) realm.build?.(0, pose.position);
        const done = elapsed >= WARP_IN.total;
        realm.dry?.(!done);
        const tint = getLocation(realm.id)?.accent ?? realm.theme.accent;
        const tunnel = tunnelAt(WARP_IN.start + elapsed);
        this.wormhole.update(delta, done ? NO_WORMHOLE : { ...tunnel, tint }, pose);
        const settle = Math.max(0, (elapsed - WARP_IN.cut) / (TRIP.total - TRIP.cut));
        const eased = 1 - (1 - Math.min(1, settle)) ** 3;
        if (done) this.inbound = undefined;
        return { fov: done ? fov : WARP_FOV + (fov - WARP_FOV) * eased, arrived };
    };

    /** Give up the way in: the world is simply there. */
    private surface = () => {
        const inbound = this.inbound;
        if (inbound && !inbound.lit) inbound.realm.build?.(undefined, [0, 0, 0]);
        inbound?.realm.dry?.(false);
        this.inbound = undefined;
    };

    /** Forget the trip (the camera has left it, or is being torn down). */
    end = () => {
        this.jump = undefined;
    };

    /** Give up the trip where it is: nothing queued, and no tunnel left on screen. */
    abort = (pose: Pose) => {
        this.surface();
        this.jump = undefined;
        this.queued = undefined;
        this.wormhole.update(0, NO_WORMHOLE, pose);
    };

    /** Forget anything queued. */
    unqueue = () => (this.queued = undefined);

    /** Go to `to` from `current`; during another trip, once that one lands. */
    go = (to: Realm) => {
        const camera = this.props.world.camera;
        const from = this.props.world.current;
        if (!camera || !from) return;
        if (this.jump) {
            this.queued = to.id;
            return;
        }
        if (to === from) return;
        // asked on the way in: out of the tunnel first
        this.surface();
        const pose = camera.head();
        const stand = to === this.props.world.hub ? this.props.world.standing() : undefined;
        const plan: TransitionPlan = {
            from: pose,
            out: from.exit(to.id, pose),
            entry: stand ? pushPose(stand, -20) : to.entry(from.id),
            rest: stand ?? to.rig(0),
            lens: { from: from.fov ?? BASE_FOV, to: to.fov ?? BASE_FOV },
            color: getLocation(to.id)?.accent ?? to.theme.accent,
            // between realms that can come undone, a door is walked through
            portal: !!from.chaos && !!to.chaos && !this.props.host.settings.reducedMotion,
            direction: from === this.props.world.hub ? 'in' : 'out'
        };
        this.props.host.setOff();
        this.jump = { plan, from, to, elapsed: 0, swapped: false };
        this.props.events.emit('world.travelling', {
            to: to.id,
            duration: durationOf(plan.portal ? PORTAL_TIMING : TIMING),
            portal: plan.portal ? plan.direction : undefined
        });
    };

    /** A trip through a door is cut short: straight to the last moments of it. */
    skip = () => {
        const { jump } = this;
        if (jump?.plan.portal) jump.elapsed = Math.max(jump.elapsed, durationOf(PORTAL_TIMING) - SKIPPED_TAIL);
    };

    /**
     * One frame of the trip (`intercepted`: the Watcher has stopped it to ask something, which
     * slows it before the swap). The realm queued next, once it lands.
     */
    advance = (delta: number, intercepted: boolean): string | undefined => {
        const jump = this.jump!;
        const camera = this.props.world.camera!;
        const { plan } = jump;
        jump.elapsed = advanceElapsed(jump.elapsed, delta, intercepted && !jump.swapped, plan.portal ? PORTAL_TIMING : TIMING);
        const frame = sampleTransition(plan, jump.elapsed);

        // the old world is gone: put the whole realm away, so nothing of it shows through the tunnel
        if (frame.hidden && !jump.hidden) {
            jump.hidden = true;
            jump.from.chaos?.(0, plan.out.position, 0);
            jump.from.setActive(false);
            this.props.host.hidden();
        }
        if (frame.swapped && !jump.swapped) {
            jump.swapped = true;
            this.props.host.show(jump.to);
        }
        if (plan.portal) {
            // going in, the world flies to the door; coming out, away from us
            const from = plan.direction === 'out' ? plan.from.position : plan.out.position;
            if (jump.swapped) jump.to.chaos?.(frame.chaos, plan.entry.position, 0);
            else if (!jump.hidden) jump.from.chaos?.(frame.chaos, from, frame.push);
        }
        // the tunnel is still falling away round us as the new place is shown
        if (jump.swapped) jump.to.dry?.(!frame.done && !!frame.tunnel?.amount);
        this.wormhole.update(delta, frame.tunnel ? { ...frame.tunnel, tint: plan.color } : NO_WORMHOLE, frame.pose);
        camera.setPose(frame.pose, 0);
        camera.setFov(frame.fov);
        this.props.host.cover(frame.cover, plan.color);
        if (!frame.done) return undefined;

        this.props.host.land();
        camera.setFov(this.props.world.current?.fov ?? BASE_FOV);
        this.props.host.cover(0, plan.color);
        this.wormhole.update(0, NO_WORMHOLE, frame.pose);
        this.props.events.emit('world.arrived', { to: jump.to.id });
        const next = this.queued;
        this.queued = undefined;
        return next && next !== (this.props.world.current?.id ?? HUB_ID) ? next : undefined;
    };
}
