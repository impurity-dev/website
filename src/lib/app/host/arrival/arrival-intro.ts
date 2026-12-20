/**
 * The arrival: the camera rides in to the city on a rail, the world builds round it, and the
 * veil and caption are laid over by the page. `Intro` keeps the clock of it; the world host says
 * what it is played in (`IntroHost`) and gets the hand back when it ends.
 */
import type { CameraController } from '#lib/player/camera/world';
import type { Pose } from '#lib/engine/cameras/director';
import type { Realm } from '#lib/engine/scene/realm';
import { BASE_FOV } from '#lib/engine/scene/transition';
import type { CityRealm } from '#lib/visit/city/metropolis/world';
import type { Events } from '#lib/app/stage/messages';
import type { Announces } from '#lib/core/messaging/channels';
import { INTRO, introSnapshot, sampleIntro, type IntroFrame } from '#lib/visit/city/metropolis/world';
import type { HuntRig } from '#lib/app/host/hunt-rig';
import type { Warp } from './arrival-warp';

/** Longest step the arrival takes in one frame, so a hitch never skips a shot. */
const MAX_INTRO_STEP = 0.1;

/** What the UI lays over the world during the arrival; undefined once it is over. */
export type IntroListener = (overlay: Pick<IntroFrame, 'veil' | 'caption'> | undefined) => void;

type Arrival = { elapsed: number; reduced: boolean; onEnd: () => void };

/** What the arrival is played in: the world's parts it drives. */
type IntroHost = {
    hub: () => CityRealm | undefined;
    current: () => Realm | undefined;
    warp: () => Warp | undefined;
    huntRig: () => HuntRig | undefined;
    /** The realm shown, which the arrival shows if it is not the hub. */
    show: (realm: Realm) => void;
    /** What the camera sees now. */
    view: (fov: number) => { pose: Pose; fov: number; aspect: number };
    /** The page's covers and overlays. */
    onCover: (amount: number, at: [number, number, number]) => void;
    onIntro: IntroListener;
    events: Announces<Events>;
};

export type IntroProps = {
    /** The camera the arrival flies (the player hears `world.cinema` and holds it). */
    camera: CameraController;
    host: IntroHost;
};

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
        const { camera } = this.props;
        if (!hub || !camera.ready || !host.current()) return;
        host.warp()?.unqueue();
        host.onCover(0, [0, 0, 0]);
        // first: it cuts a flight short, so the arrival at the city that follows is not a landing
        host.events.emit('world.cinema', { playing: true });
        if (host.current() !== hub) {
            host.show(hub);
            host.events.emit('world.arrived', { to: hub.id });
        }
        camera.setFov(hub.fov ?? BASE_FOV);
        // (a new visit: the player builds your arms in whole again, hearing this)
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
        this.props.camera.setPose(frame.pose, 0);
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
        const hub = host.hub()!;
        // the player takes the camera back home (the realm's own clock again, the orbit forgotten)
        host.events.emit('world.cinema', { playing: false });
        hub.cinematic();
        this.props.camera.setPose(hub.rig(0), 0);
        host.onIntro(undefined);
        onEnd();
    };
}
