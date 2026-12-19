import type { Pose } from '#lib/engine/cameras/director';
import { bearing } from '#lib/engine/cameras/head';
import { BASE_FOV, INTERCEPT } from '#lib/engine/scene/transition';
import type { DeckPower } from '#lib/engine/viewmodel/body';
import { ontoCorners } from '#lib/engine/viewmodel/pose';
import { riseBearing } from '#lib/kit/audio';
import type { WatcherSnapshot } from '#lib/kit/watcher';
import { passBegins, isChaser, WAY_AIMS, WRECK } from '#lib/visit/street';
import type { EventBus } from '#lib/core/messaging/bus';
import type { Events } from '#lib/app/messages';
import type { Settings } from '#lib/core/settings';
import { lostOf } from './danger';
import type { WorldHost } from './host';

/** Seconds after landing for pointer-parallax to fade back in. */
const PARALLAX_EASE_IN = 0.8;

/** The height of the eyes where a place does not say. */
const STATURE = 6;

/** Seconds for the world to come most of the way to the pace the story sets (into slow motion and out). */
const PACE_EASE = 0.25;

/**
 * A pace this slow is the world all but stopped (one standing in your way): your own arms keep
 * real time then, and come down to rest instead of hanging mid-stride across what is ahead.
 */
const STOPPED = 0.1;

/** The size of the page's element laid onto the deck's screen. */
const DECK_SIZE = [420, 300] as const;

/**
 * The systems of a frame, in the order they run: each reads what the ones before it left
 * (`pace` the world's step, `watch` the Watcher). A test pins it. While the arrival plays only
 * `camera`, `pace`, `landed`, `services`, `arrival` and `arms` run.
 */
export const SYSTEMS = [
    'camera',
    'pace',
    'landed',
    'services',
    'arrival',
    'watch',
    'rig',
    'fit',
    'spectacle',
    'lens',
    'emerge',
    'pointer',
    'builder',
    'eyes',
    'world',
    'sky',
    'hearing',
    'realmWatch',
    'hunt',
    'arms',
    'overlay'
] as const;

export type FrameSystemsProps = { host: WorldHost; events: EventBus<Events>; settings: Settings; canvas: HTMLCanvasElement };

/** What happens in a frame, system by system, in the order `SYSTEMS` gives (the host owns the parts they act on). */
export class FrameSystems {
    private get host() {
        return this.props.host;
    }

    constructor(private readonly props: FrameSystemsProps) {}

    /** How fast the world runs: what the story wants, and where it has eased to. */
    readonly pace = { want: 1, now: 1 };
    /** How far the wrecked car had come down last frame, to feel it land. */
    private tilt = 0;
    /** Where the deck's emitter is on the view, in percent. */
    private emitter: [number, number] = [84, 102];
    private deckAt: string | undefined;
    private deckPower: DeckPower = 'off';

    /**
     * What this frame's systems share, so a later one reads what an earlier one worked out.
     * Whether the arrival is playing is fixed at the frame's start: it may end during it.
     */
    private readonly frame: {
        delta: number;
        arriving: boolean;
        snapshot: WatcherSnapshot | undefined;
        held: boolean;
    } = { delta: 0, arriving: false, snapshot: undefined, held: false };

    /** Add each system of the frame (`SYSTEMS` lists them in order); a gate skips one this frame. */
    register = () => {
        const { add } = this.host.loop.frame;
        const playing = () => !this.frame.arriving;
        const walking = () => !this.frame.arriving && !this.host.jump;
        const run: Record<(typeof SYSTEMS)[number], [(wall: number) => void, (() => boolean)?]> = {
            camera: [(wall) => this.host.camera!.update(wall)],
            pace: [this.keepPace],
            landed: [this.landed],
            services: [() => this.host.props.services.tick(this.frame.delta)],
            arrival: [() => this.host.intro.advance(this.frame.delta), () => this.frame.arriving],
            watch: [this.noticeWatcher, playing],
            rig: [this.steer, playing],
            fit: [() => this.host.current!.fit?.(this.host.aspect), playing],
            spectacle: [this.spectacle, playing],
            lens: [this.stretch, walking],
            emerge: [this.emerge, playing],
            pointer: [this.host.reach, playing],
            builder: [() => this.host.buildIn.step(this.host.current, this.frame.delta), walking],
            eyes: [this.lookFrom, playing],
            world: [this.runWorld, playing],
            sky: [this.runSky, playing],
            hearing: [this.hear, playing],
            realmWatch: [this.runRealmWatch, playing],
            hunt: [this.runHunt, playing],
            arms: [(wall) => this.moveArms(this.armTime(wall))],
            overlay: [this.overlay, playing]
        };
        SYSTEMS.forEach((name, i) => add(name, run[name][0], i, run[name][1]));
    };

    /** The world runs at the story's pace (slowed in the chase); the head turns in real time. */
    private keepPace = (wall: number) => {
        const pace = this.pace;
        pace.now += (pace.want - pace.now) * (1 - Math.exp(-wall / PACE_EASE));
        if (Math.abs(pace.want - pace.now) < 0.002) pace.now = pace.want;
        this.frame.delta = wall * pace.now;
        this.frame.arriving = this.host.intro.playing;
    };

    /** What the Watcher is doing: the picture tears as signal goes, and time drags in its sight. */
    private noticeWatcher = () => {
        const snapshot = this.host.props.watcher.snapshot();
        this.frame.snapshot = snapshot;
        if (snapshot) this.host.street?.strain(lostOf(snapshot.integrity));
        this.frame.held = !!snapshot?.encounter && !!this.host.jump && !this.host.jump.swapped;
    };

    /** Where the camera goes: on a trip, or walking, or resting on the realm's own rig. */
    private steer = (wall: number) => {
        const { delta, snapshot } = this.frame;
        const camera = this.host.camera!;
        if (this.host.jump) {
            this.host.travel(wall, !!snapshot?.encounter);
            return;
        }
        this.host.rigTime += delta;
        const walked = this.host.characterController.guide(this.host.mode.send, delta, snapshot?.phase === 'locked');
        // under a roof (the arcade) the head may be turned by hand while standing
        // leaning into a run's turns (never under less motion)
        camera.setRoll(walked && !this.props.settings.reducedMotion ? this.host.characterController.lean : 0);
        if (walked) camera.setPose(this.headed(this.host.parallax.lookingBack(walked, wall), wall), this.host.current!.safe ? 1 : 0);
        // ease the viewer's control (orbit + parallax) back in after landing so the view doesn't pop
        else camera.setPose(this.headed(this.host.current!.rig(this.host.rigTime), wall), Math.min(1, this.host.rigTime / PARALLAX_EASE_IN));
    };

    /** At a run the lens widens, and kicks wider through the air (never under less motion). */
    private stretch = (wall: number) => {
        this.host.camera!.setFov(this.host.parallax.stretch(this.host.current!.fov ?? BASE_FOV, wall));
    };

    /** Tell the realm where the eyes are. */
    private lookFrom = () => {
        const head = this.host.camera!.head();
        this.host.current!.seenFrom?.(head.position, head.target);
    };

    private runWorld = () => {
        const { delta, held } = this.frame;
        this.host.current!.update(held ? delta * INTERCEPT.worldRate : delta);
    };

    private runSky = () => {
        const { delta } = this.frame;
        this.host.renderer?.setSky(!this.host.current!.noSky?.());
        if (this.host.renderer?.setCalm(this.host.current!.calm?.() ?? 0, delta, this.props.settings.reducedMotion)) this.props.events.emit('world.lightning', {});
    };

    /** What is heard of the world: trains going by, ground rising, the eye lurking. */
    private hear = () => {
        this.hearTrains();
        this.hearGround();
        if (this.host.current === this.host.hub && this.host.street?.lurking(this.frame.delta)) this.props.events.emit('city.lurked', {});
    };

    private runRealmWatch = () => {
        const { snapshot, delta } = this.frame;
        if (snapshot) this.host.current!.watch?.(snapshot, delta);
    };

    private runHunt = () => this.hunted(this.frame.delta, this.frame.snapshot);

    /** Arms move on the world's clock, unless it is stopped: then on the wall's. */
    private armTime = (wall: number) => (!this.frame.arriving && this.pace.want < STOPPED ? wall : this.frame.delta);

    /** Where the passing train was last frame, so each is heard once. */
    private trainWas: number | undefined;

    /** A train going by the street is told of, once, as it comes near. */
    private hearTrains = () => {
        const train = this.host.street?.train;
        const now = this.host.current === this.host.hub && train?.run === 'running' ? train.offset : undefined;
        if (passBegins(this.trainWas, now)) this.props.events.emit('city.trainPassed', { from: -Math.sign(now!) });
        this.trainWas = now;
    };

    /** Ground coming up out of the water, told with the side it is on. */
    private hearGround = () => {
        if (this.host.current !== this.host.hub || !this.host.camera) return;
        for (const rose of this.host.hub?.rose?.() ?? []) {
            const { yaw } = bearing(this.host.camera.pose());
            const pan = riseBearing([this.host.avatar.at[0], this.host.avatar.at[2]], yaw, rose.at);
            this.props.events.emit('city.rose', {
                way: rose.way,
                distance: rose.distance,
                rise: rose.rise,
                pan
            });
        }
    };

    /** One frame of your own arms, and where that puts the deck's screen. */
    private moveArms = (delta: number) => {
        const camera = this.host.camera!;
        const pose = camera.pose();
        const { yaw, pitch } = bearing(pose);
        const view = this.host.viewModel?.update(delta, {
            eye: pose.position[1],
            width: this.props.canvas.clientWidth,
            height: this.props.canvas.clientHeight,
            walked: this.host.characterController.walked + this.host.avatar.walked,
            yaw,
            pitch,
            still: this.props.settings.reducedMotion,
            hidden: this.host.intro.playing || !!this.host.jump || !!this.host.warp?.emerging
        });
        this.host.firing = 0;
        if (view) {
            const [w, h] = [this.props.canvas.clientWidth, this.props.canvas.clientHeight];
            this.emitter = [(view.emitter[0] / w) * 100, (view.emitter[1] / h) * 100];
        }
        const at = view && ontoCorners(view.corners, ...DECK_SIZE);
        const power = view?.power ?? 'off';
        if (at === this.deckAt && power === this.deckPower) return;
        this.deckAt = at;
        this.deckPower = power;
        this.host.props.onWrist(at, power);
    };

    /** One frame of the way into the world, if on it: its tunnel round the head. */
    private emerge = (wall: number) => {
        const camera = this.host.camera!;
        const way = this.host.warp?.emerge(wall, camera.pose(), this.host.current!.fov ?? BASE_FOV);
        if (!way) return;
        camera.setFov(way.fov);
        if (way.arrived) this.host.materialise();
    };

    /** The head's pose this frame, from the pose the scene wants. */
    private headed = (rest: Pose, delta: number) => this.host.headLook.pose(rest, delta, this.host.current!.stature ?? STATURE);

    /** The eye and the drones look for you, unless the realm is safe or the world is flying apart. */
    private hunted = (delta: number, snapshot: WatcherSnapshot | undefined) => {
        const realm = this.host.current!;
        const view = this.host.view(this.host.camera!.fov);
        const apart = this.host.jump?.plan.portal && this.host.jump.elapsed > 0.25 && !this.host.jump.swapped;
        if (realm.safe || apart || this.host.warp?.emerging) this.host.huntRig?.rest(delta, view);
        else this.host.huntRig?.update(delta, { realm, hub: realm === this.host.hub, snapshot, view });
    };

    /** Labels and the visor, for what is shown: nothing while travelling. */
    private overlay = () => {
        const realm = this.host.current!;
        const travelling = !!this.host.jump || this.host.intro.playing || !!this.host.warp?.emerging;
        // nothing to click while on the way in to the hub
        const quiet = travelling || (this.host.characterController.standing && realm === this.host.hub);
        this.host.hud.label(this.host.view(realm.fov ?? BASE_FOV, true), {
            markers: quiet ? [] : (realm.markers?.() ?? [])
        });
        this.host.hud.regard({
            view: this.host.view(this.host.camera!.fov),
            held: travelling ? undefined : this.host.headLook.held(),
            sights: realm.sights?.(),
            looking: !travelling && this.host.camera!.lookedAway && (!this.host.characterController.standing || !!realm.safe),
            regard: (key, strength) => realm.regard?.(key, strength),
            aims: travelling || realm !== this.host.hub ? [] : (this.host.offered ?? []).map((word) => ({ word, at: WAY_AIMS[word], tones: this.host.tones[word] })),
            shots: travelling || realm !== this.host.hub ? [] : (this.host.street?.shot() ?? []),
            from: this.emitter,
            targets:
                travelling || realm !== this.host.hub
                    ? []
                    : (this.host.street?.targets() ?? []).map(({ pid, slot, at }) => ({
                          pid,
                          at,
                          chaser: isChaser(slot)
                      }))
        });
    };

    /**
     * The chase's moments play on the wall's clock (the head turns to them in `lookingBack`).
     */
    private spectacle = (wall: number) => {
        const street = this.host.street;
        if (!street) return;
        street.spectate(wall);
    };

    /** The wrecked car hitting the ground: felt, if you are on it or near. */
    private landed = () => {
        const train = this.host.street?.train;
        const tilt = train?.run === 'wrecking' ? train.tilt : 0;
        const down = WRECK.angle - 1e-4;
        if (this.tilt < down && tilt >= down && this.host.characterController.standing) this.host.headLook.gesture('jolt');
        this.tilt = tilt;
    };
}
