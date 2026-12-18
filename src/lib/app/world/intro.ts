/**
 * The arrival: the camera rides in to the city on a rail, the world builds round it, and the
 * veil and caption are laid over by the page. `Intro` keeps the clock of it; the world host says
 * what it is played in (`IntroHost`) and gets the hand back when it ends.
 */
import type { CameraRig } from '#lib/engine/cameras/camera-rig';
import type { Pose } from '#lib/engine/cameras/director';
import type { Realm } from '#lib/engine/scene/realm';
import { BASE_FOV } from '#lib/engine/scene/transition';
import type { CityRealm } from '#lib/visit/city/metropolis/world';
import type { ViewModel } from '#lib/engine/viewmodel/body';
import type { Events } from '#lib/app/messages';
import type { Announces } from '#lib/core/messaging/channels';
import { INTRO, introSnapshot, sampleIntro, type IntroFrame } from '#lib/visit/city/metropolis/world';
import type { HuntRig } from './hunt-rig';
import type { Warp } from './warp';

/** Longest step the arrival takes in one frame, so a hitch never skips a shot. */
const MAX_INTRO_STEP = 0.1;

/** What the UI lays over the world during the arrival; undefined once it is over. */
export type IntroListener = (overlay: Pick<IntroFrame, 'veil' | 'caption'> | undefined) => void;

type Arrival = { elapsed: number; reduced: boolean; onEnd: () => void };

/** What the arrival is played in: the world's parts it drives. */
export type IntroHost = {
    hub: () => CityRealm | undefined;
    camera: () => CameraRig | undefined;
    current: () => Realm | undefined;
    warp: () => Warp | undefined;
    viewModel: () => ViewModel | undefined;
    huntRig: () => HuntRig | undefined;
    /** The realm shown, which the arrival shows if it is not the hub. */
    show: (realm: Realm) => void;
    /** What the camera sees now. */
    view: (fov: number) => { pose: Pose; fov: number; aspect: number };
    /** Hand the camera back to the realm's own stand. */
    rest: () => void;
    /** Start the realm's own clock again (the rig begins its drift from zero). */
    homeRig: () => void;
    /** The camera is in the arrival's hands: the mode machine goes to `cinematic`. */
    cinema: () => void;
    /** The page's covers and overlays. */
    onCover: (amount: number, at: [number, number, number]) => void;
    onIntro: IntroListener;
    events: Announces<Events>;
};

export type IntroProps = { host: IntroHost };

export class Intro {
    private arrival: Arrival | undefined;

    constructor(private readonly props: IntroProps) {}

    /** Whether the arrival is playing now. */
    get playing() {
        return !!this.arrival;
    }

    /** Play the arrival from the top, wherever the camera is now. */
    play = ({ reduced = false, onEnd = () => {} } = {}) => {
        const { host } = this.props;
        const hub = host.hub();
        const camera = host.camera();
        if (!hub || !camera || !host.current()) return;
        host.warp()?.unqueue();
        host.onCover(0, [0, 0, 0]);
        if (host.current() !== hub) {
            host.show(hub);
            host.events.emit('world.arrived', { to: hub.id });
        }
        camera.setFov(hub.fov ?? BASE_FOV);
        host.cinema();
        // a new visit: your arms are built in whole again once it is over
        host.viewModel()?.reset();
        this.arrival = { elapsed: 0, reduced, onEnd };
        this.advance(0);
    };

    /** The arrival's hold on the camera is let go (the mode left `cinematic`). */
    clear = () => {
        this.arrival = undefined;
    };

    /** Cut short: the hub stops being staged, and the page's veil goes. */
    cancel = () => {
        if (!this.arrival) return;
        this.props.host.hub()!.cinematic();
        this.props.host.onIntro(undefined);
    };

    /** The arrival is skipped to its end. */
    skip = () => {
        if (this.arrival) this.end();
    };

    /** One frame of the arrival. */
    advance = (delta: number) => {
        const { host } = this.props;
        const arrival = this.arrival!;
        const hub = host.hub()!;
        const before = arrival.elapsed;
        arrival.elapsed += Math.min(MAX_INTRO_STEP, delta);
        const frame = sampleIntro(arrival.elapsed, arrival.reduced);
        if (!arrival.reduced && INTRO.strikes.some((at) => before < at && arrival.elapsed >= at)) {
            hub.strike();
        }
        host.camera()!.setPose(frame.pose, 0);
        hub.cinematic(frame.stage);
        hub.update(delta);
        host.huntRig()?.update(delta, {
            realm: hub,
            hub: true,
            snapshot: introSnapshot(frame.watching),
            view: host.view(hub.fov ?? BASE_FOV)
        });
        if (frame.done) this.end();
        else host.onIntro({ veil: frame.veil, caption: frame.caption });
    };

    private end = () => {
        const { host } = this.props;
        const { onEnd } = this.arrival!;
        host.rest();
        const hub = host.hub()!;
        hub.cinematic();
        host.homeRig();
        const camera = host.camera()!;
        camera.resetOrbit();
        camera.setPose(hub.rig(0), 0);
        host.onIntro(undefined);
        onEnd();
    };
}
