import { bearing } from '#lib/engine/cameras/head';
import { BASE_FOV, INTERCEPT } from '#lib/engine/scene/transition';
import type { PlayerFrame } from '#lib/player/world';
import { riseBearing } from '#lib/kit/audio';
import { hudStatus, type WatcherSnapshot } from '#lib/kit/watcher';
import { RADAR_REACH, type BlipKind } from '#lib/app/host/visor/hud';
import type { Vec3Tuple } from '#lib/engine/math/math';
import type { Rgb } from '#lib/content/locations';
import type { Mark } from '#lib/engine/effects/surface/target-field';
import { toneLine } from '#lib/app/host/visor/alert/visor-log';
import { passBegins, isChaser, WAY_AIMS, WRECK } from '#lib/visit/street';
import type { EventBus } from '#lib/core/messaging/bus';
import type { Events } from '#lib/app/stage/messages';
import type { Settings } from '#lib/core/runtime/settings';
import { lostOf } from '#lib/app/host/visor/danger';
import type { WorldHost } from './host';

/** Seconds for the world to come most of the way to the pace the story sets (into slow motion and out). */
const PACE_EASE = 0.25;
/** How fast the world runs while the head swings a long way onto something (a slow motion, not a whip round). */
const SWING_PACE = 0.5;

/**
 * A pace this slow is the world all but stopped (one standing in your way): your own arms keep
 * real time then, and come down to rest instead of hanging mid-stride across what is ahead.
 */
const STOPPED = 0.1;
/** The most of the people about the radar draws. */
const RADAR_PEOPLE = 60;
/** The colour of a shot's outline as it goes: the visor's blue while it locks, amber charged (none once it fires). */
const SHOT_TONES: Readonly<Record<'locking' | 'holding', Rgb>> = { locking: [0.35, 0.95, 1], holding: [1, 0.76, 0.23] };

/**
 * The systems of a frame, in the order they run: each reads what the ones before it left
 * (`pace` the world's step, `watch` the Watcher). A test pins it. While the arrival plays only
 * `camera`, `pace`, `landed`, `services`, `arrival` and `arms` run. The visitor's own part
 * (`camera`, `rig`, `lens`, `eyes`, `arms`) is the player's (`Player.update`): it is split across
 * the frame because each phase reads what the world has done by then (the pace, the trip, the
 * realm's own step), so the order stays the host's.
 */
export const SYSTEMS = [
    'camera',
    'pace',
    'landed',
    'services',
    'arrival',
    'watch',
    'walk',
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
    /** The game is paused behind the menu: the world stands still (the arms and the head still move). */
    paused = false;
    /** The panel's state last seen, which the visor's colour is. */
    private toned: string | undefined;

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
            camera: [(wall) => this.host.player.update('camera', this.playerFrame(wall))],
            pace: [this.keepPace],
            landed: [this.landed],
            services: [() => this.host.props.services.tick(this.frame.delta)],
            arrival: [() => this.host.intro.advance(this.frame.delta), () => this.frame.arriving],
            watch: [this.noticeWatcher, playing],
            walk: [() => this.host.walk.update(this.frame.delta), playing],
            rig: [this.steer, playing],
            fit: [() => this.host.current!.fit?.(this.host.aspect), playing],
            spectacle: [this.spectacle, playing],
            lens: [(wall) => this.host.player.update('lens', this.playerFrame(wall)), walking],
            emerge: [this.emerge, playing],
            pointer: [this.host.reach, playing],
            builder: [() => this.host.buildIn.step(this.host.current, this.frame.delta), walking],
            eyes: [(wall) => this.host.player.update('eyes', this.playerFrame(wall)), playing],
            world: [this.runWorld, playing],
            sky: [this.runSky, playing],
            hearing: [this.hear, playing],
            realmWatch: [this.runRealmWatch, playing],
            hunt: [this.runHunt, playing],
            arms: [(wall) => this.host.player.update('arms', { ...this.playerFrame(wall), delta: this.armTime(wall), hidden: this.hiddenArms() })],
            overlay: [this.overlay, playing]
        };
        SYSTEMS.forEach((name, i) => add(name, run[name][0], i, run[name][1]));
    };

    /** The world runs at the story's pace (slowed in the chase); the head turns in real time. */
    private keepPace = (wall: number) => {
        const pace = this.pace;
        // the head swinging a long way onto what comes at you, or what the deck is on: the world slows till it is round
        const swing = !this.props.settings.reducedMotion && this.host.player.parallax.swinging ? SWING_PACE : 1;
        const want = this.paused ? 0 : Math.min(pace.want, swing);
        pace.now += (want - pace.now) * (1 - Math.exp(-wall / PACE_EASE));
        if (Math.abs(want - pace.now) < 0.002) pace.now = want;
        this.frame.delta = wall * pace.now;
        this.frame.arriving = this.host.intro.playing;
    };

    /** What the Watcher is doing: the picture tears as signal goes, and time drags in its sight. */
    private noticeWatcher = () => {
        const snapshot = this.host.props.watcher.snapshot();
        this.frame.snapshot = snapshot;
        // the visor's colour follows the panel: a change of it is logged
        const status = snapshot && hudStatus(snapshot);
        const state = status && (status.critical && status.state === 'secure' ? 'exposed' : status.state);
        if (status && state !== this.toned) {
            if (this.toned !== undefined) this.host.log(toneLine(state!, status.label));
            this.toned = state;
        }
        if (snapshot) this.host.street?.strain(lostOf(snapshot.integrity));
        this.frame.held = !!snapshot?.encounter && !!this.host.jump && !this.host.jump.swapped;
    };

    /** What a frame is to the player: the world's say. */
    private playerFrame = (wall: number): PlayerFrame => ({
        wall,
        delta: this.frame.delta,
        locked: this.frame.snapshot?.phase === 'locked',
        car: this.wreck(),
        pursuit: this.pursuit()
    });

    /** The wrecked car as it comes down and slides back, while it does. */
    private wreck = () => {
        const train = this.host.street?.train;
        return train?.run === 'wrecking' ? { tilt: train.tilt, slid: train.slid } : undefined;
    };

    /** What is behind you: the street says (none while it is not built). */
    private pursuit = () => {
        const street = this.host.street;
        return (
            street && {
                aimed: this.aimedAt,
                pouncer: street.pouncer,
                moment: () => street.sight()?.at,
                chaser: street.chaser
            }
        );
    };

    /**
     * What the deck is on: the shot's targets from the charge to the end of its dissolve, and still while a body
     * it took goes (on the world's clock). The lock, the head and the outline all let go of it together.
     */
    /** Whether one coming at you was tracked last frame (to let go of it once). */
    private tracking = false;

    private onTarget = (): readonly number[] => {
        const shot = this.host.shot;
        if (!shot || shot.punch) return [];
        const away = shot.phase === 'recoiling' || shot.phase === 'recharging';
        return away ? shot.slots.filter((slot) => this.host.street?.fightFx.holds(slot)) : shot.slots;
    };

    /** A lone shot's target, where the visor has it (the same point it locks on): the head holds the cursor there. A sweep aims at none. */
    private aimedAt = () => {
        const slots = this.onTarget();
        return slots.length === 1 ? this.aimed(slots)[0]?.at : undefined;
    };

    /**
     * What the visor scans, told each frame as the alleys' man is (`alert.tracked`): one coming at you alone, not
     * yet shot at, which it locks on (by its pid); else a mouth breaking out, which it tries to lock on and cannot.
     */
    private trackIncoming = () => {
        const incoming = this.host.incoming;
        const one = incoming?.slots.length === 1 && !this.onTarget().includes(incoming.slots[0]) ? this.aimed(incoming.slots)[0] : undefined;
        const seen = one || !this.inStreet() ? undefined : this.host.street?.sight();
        const maw = seen && 'maw' in seen ? seen.at : undefined;
        const at = one?.at ?? maw;
        if (at || this.tracking) this.host.tracked(at, undefined, one?.pid);
        this.tracking = !!at;
    };

    /** In the hub's street, not on a trip or the way in. */
    private inStreet = () => this.host.current === this.host.hub && !this.host.jump && !this.host.intro.playing;

    /** Nothing of you is drawn on the arrival, on a trip, or on the way into the world. */
    private hiddenArms = () => this.host.intro.playing || !!this.host.jump || !!this.host.warp?.emerging;

    /** Where the camera goes: on a trip, or the player's (walking, or resting on the realm's own rig). */
    private steer = (wall: number) => {
        if (this.host.jump) {
            this.host.travel(wall, !!this.frame.snapshot?.encounter);
            return;
        }
        this.host.player.update('rig', this.playerFrame(wall));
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
    private armTime = (wall: number) => (!this.frame.arriving && (this.paused || this.pace.want < STOPPED) ? wall : this.frame.delta);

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
        if (this.host.current !== this.host.hub || !this.host.player.ready) return;
        for (const rose of this.host.hub?.rose?.() ?? []) {
            const { yaw } = bearing(this.host.player.pose());
            const pan = riseBearing([this.host.avatar.at[0], this.host.avatar.at[2]], yaw, rose.at);
            this.props.events.emit('city.rose', {
                way: rose.way,
                distance: rose.distance,
                rise: rose.rise,
                pan
            });
        }
    };

    /** One frame of the way into the world, if on it: its tunnel round the head. */
    private emerge = (wall: number) => {
        const camera = this.host.player.camera;
        const way = this.host.warp?.emerge(wall, camera.pose(), this.host.current!.fov ?? BASE_FOV);
        if (!way) return;
        camera.setFov(way.fov);
        if (way.arrived) this.host.materialise();
    };

    /** The eye and the drones look for you, unless the realm is safe or the world is flying apart. */
    private hunted = (delta: number, snapshot: WatcherSnapshot | undefined) => {
        const realm = this.host.current!;
        const view = this.host.view(this.host.player.camera.fov);
        const apart = this.host.jump?.plan.portal && this.host.jump.elapsed > 0.25 && !this.host.jump.swapped;
        if (realm.safe || apart || this.host.warp?.emerging) this.host.huntRig?.rest(delta, view);
        else this.host.huntRig?.update(delta, { realm, hub: realm === this.host.hub, snapshot, view });
    };

    /** Labels and the visor, for what is shown: nothing while travelling. */
    private overlay = (wall: number) => {
        this.trackIncoming();
        this.host.alerts.step(wall);
        this.mark(wall);
        const realm = this.host.current!;
        const travelling = !!this.host.jump || this.host.intro.playing || !!this.host.warp?.emerging;
        // nothing to click while on the way in to the hub
        const quiet = travelling || (this.host.player.feet.standing && realm === this.host.hub);
        this.host.hud.label(this.host.view(realm.fov ?? BASE_FOV, true), {
            markers: quiet ? [] : (realm.markers?.() ?? [])
        });
        this.host.hud.regard({
            // the canvas's own shape: the visor places its locks on what the camera draws
            view: this.host.view(this.host.player.camera.fov, true),
            held: travelling ? undefined : this.host.player.head.held(),
            sights: realm.sights?.(),
            looking: !travelling && this.host.player.camera.lookedAway && (!this.host.player.feet.standing || !!realm.safe),
            regard: (key, strength) => realm.regard?.(key, strength),
            aims: travelling || realm !== this.host.hub ? [] : (this.host.offered ?? []).map((word) => ({ word, at: WAY_AIMS[word], tones: this.host.tones[word] })),
            shots: travelling || realm !== this.host.hub ? [] : (this.host.street?.fightFx.shot() ?? []),
            from: this.host.player.emitter,
            zoom: this.host.player.zoom,
            // a blow has no charge to show: the right arm throws it
            shot: travelling || realm !== this.host.hub || this.host.shot?.punch ? undefined : this.host.shot && { phase: this.host.shot.phase, seconds: this.host.shot.seconds },
            blips: this.blips(travelling),
            wall,
            reduced: this.props.settings.reducedMotion,
            alerts: {
                active: this.host.alerts.active(),
                glitch: this.host.alerts.glitch,
                tracking: this.host.alerts.tracking,
                status: this.host.alerts.trackStatus,
                pid: this.host.alerts.trackedPid
            },
            locked: this.aimed(this.onTarget()),
            threats: this.aimed(this.host.incoming?.slots).map((t) => ({ ...t, kind: this.host.incoming!.kind, seconds: this.host.incoming!.seconds })),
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

    /** What is about you, for the radar: people about their business (white), the processes after you (red, those coming blinking), the man it scans (orange), the ways on offer. */
    private blips = (travelling: boolean): { at: Vec3Tuple; kind: BlipKind }[] => {
        const street = this.host.street;
        if (!street || travelling || this.host.current !== this.host.hub) return [];
        const coming = new Set(this.host.incoming?.slots ?? []);
        const enemies = street.targets().map(({ at, slot }) => ({ at, kind: coming.has(slot) ? ('threat' as const) : ('enemy' as const) }));
        const [x, , z] = this.host.player.pose().position;
        // (the nearest of the people, no more than the radar can show)
        const people = street.people
            .npcs()
            .map((at) => ({ at, kind: 'npc' as const, far: Math.hypot(at[0] - x, at[2] - z) }))
            .filter(({ far }) => far < RADAR_REACH)
            .sort((a, b) => a.far - b.far)
            .slice(0, RADAR_PEOPLE);
        const man = street.manAt(true);
        const ways = (this.host.offered ?? []).map((word) => ({ at: WAY_AIMS[word], kind: 'way' as const }));
        return [...people.map(({ at, kind }) => ({ at, kind })), ...enemies, ...(man ? [{ at: man, kind: 'scan' as const }] : []), ...ways];
    };

    /** What the visor has hold of is outlined in the world: the man it scans in the alleys, and what a shot is on (all of them). */
    private mark = (wall: number) => {
        const street = this.host.street;
        if (!street) return;
        const marks: Mark[] = [];
        const shot = this.host.shot;
        // only while it locks and holds: once it fires, the dissolve is the erasing, with nothing round it
        if (shot && (shot.phase === 'charging' || shot.phase === 'holding'))
            for (const { at } of this.aimed(this.onTarget())) marks.push({ at, mode: 'attack', tone: SHOT_TONES[shot.phase === 'holding' ? 'holding' : 'locking'] });
        // the man the visor scans has the scan on his own body, a pulse running up and down it
        street.parts.marks.show(marks, wall, street.people.manBody());
    };

    /** Where the processes in `slots` are, for the visor to point at (only in the hub's street). */
    private aimed = (slots: readonly number[] | undefined) => {
        if (!slots?.length || !this.inStreet()) return [];
        return (this.host.street?.fightFx.locked(this.host.street.eye) ?? []).filter((t) => slots.includes(t.slot)).map(({ pid, at }) => ({ pid, at }));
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
        if (this.tilt < down && tilt >= down && this.host.player.feet.standing) this.host.player.gesture('jolt');
        this.tilt = tilt;
    };
}
