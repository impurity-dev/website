import type { BeatId } from '#lib/content/beats';
import type { AttackId } from '#lib/content/attacks';
import type { Deed } from '#lib/kit/explore';
import { Registry } from '#lib/core/lifecycle/registry';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { bearing } from '#lib/engine/cameras/head';
import type { AlertKind } from '#lib/kit/alert';
import type { Mood } from '#lib/engine/effects/turn';
import type { Step } from '#lib/engine/scene/realm';
import type { GestureName } from '#lib/engine/cameras/gesture-name';
import { HUB_ID } from '#lib/content/locations';
import { realmOf } from '#lib/content/fs';
import { logger } from '#lib/core/runtime/logging';
import type { Mount } from '#lib/app/admin/graph';
import type { WatcherSnapshot } from '#lib/kit/watcher';
import { HostBase, type HostBaseProps } from './host-base';
import { watchPointer } from '#lib/engine/scene/pointer';
import type { ScreenPoint } from '#lib/engine/scene/framing';
import type { Aim } from '#lib/kit/shell';
import { FramePerf, pixelCap } from '#lib/engine/perf/frame-perf';
import { Renderer } from '#lib/engine/scene/renderer';
import { CityRealm } from '#lib/visit/city/metropolis/world';
import { StreetSet } from '#lib/visit/street/world';
import { applyTheme, isBeatable, isFocusable, isPingable, isQuiet, isSpeaker, isWarpable, type Realm } from '#lib/engine/scene/realm';
import { FrameSystems, SYSTEMS } from './frame-systems';
import { buildWorld, type WorldApp } from './world-build';
import { worldToScreen } from '#lib/engine/scene/framing';
import {
    DODGE_MOVES,
    crewPoints,
    WAY_AIMS,
    DODGE_SECONDS,
    MOUTH_TIMES,
    HURL_KINDS,
    Walk,
    WALK_SEED,
    WRECK_WAY,
    type ChaseWay,
    type HurlKind,
    type HurlPhase,
    type Husk,
    type Pursued,
    type Regard
} from '#lib/visit/street';
import { TUTORIAL, type ShotPhase, type ThreatKind } from '#lib/visit/story';
import { BASE_FOV } from '#lib/engine/scene/transition';
import { Player, type WristListener } from '#lib/player/world';
import type { ArmActName } from '#lib/player/body';
import type { Stand } from '#lib/player/feet';
import { ARM_DEEDS } from '#lib/player/head';
import type { Avatar } from '#lib/visit/city/metropolis/index';
import type { Live } from '#lib/sims/system';
import type { DroneFleet, Outages } from '#lib/kit/watcher';
import { BuildIn } from './build-in';
import { FirstWalk } from '#lib/app/host/walk/first-walk';
import { Intro, type IntroListener } from '#lib/app/host/arrival/arrival-intro';
import { HuntRig } from './hunt-rig';
import { eraAt } from '#lib/app/host/arrival/arrival-era';
import type { WorldParts } from './host-parts';
import { Alerts } from '#lib/app/host/visor/alert/visor-alerts';
import { alertLine, shotLine, trackLine } from '#lib/app/host/visor/alert/visor-log';
import { Hud, type MarkerListener, type VisorListener } from '#lib/app/host/visor/hud';
import { Warp, type CoverListener } from '#lib/app/host/arrival/arrival-warp';
import { withDefaults, type Resolved } from '#lib/core/lifecycle/props';
import type { GameLoop } from '#lib/core/machine/game-loop';

export { SYSTEMS };
export type { CoverListener } from '#lib/app/host/arrival/arrival-warp';
export type { Visor } from '#lib/app/host/visor/hud';
export type { Stand } from '#lib/player/feet';

const TURNS = { left: -Math.PI / 4, right: Math.PI / 4, around: Math.PI } as const;
/** How surely resting the pointer on a door reaches for it. */
const HOVER_STRENGTH = 0.75;

export type { IntroListener } from '#lib/app/host/arrival/arrival-intro';

export type { WristListener } from '#lib/player/world';

/**
 * Owns every realm and the visitor (`Player`), and runs each frame. One realm is shown at a time. What
 * happens in a frame is done by its parts, each with one job: the visitor's body (`Player`: camera, head, feet,
 * arms), the arrival's build (`BuildIn`), trips between realms (`Warp`),
 * the eye and the drones (`HuntRig`), and what is laid over the world for the page (`Hud`).
 */
export type WorldHostProps = HostBaseProps & {
    onCover?: CoverListener;
    onIntro?: IntroListener;
    onMarkers?: MarkerListener;
    onVisor?: VisorListener;
    onWrist?: WristListener;
    /** What the Watcher is doing right now. */
    /** The Watcher, read each frame. */
    watcher: { snapshot: () => WatcherSnapshot | undefined };
    /** The world's per-frame loop; the controller registers its systems on it. */
    loop: GameLoop;
    /** The visitor's body in the city. */
    avatar: Avatar;
    /** The live system the city shows. */
    live: Live;
    /** The services the visitor can take down from the terminal; ticked each frame. */
    services: Outages;
    /** The drones that hunt, as the terminal can kill them. */
    fleet: DroneFleet;
    /** Makes the 3D parts the host puts in its scene. */
    parts: WorldParts;
    /** Where the world asks for what the street and the city are built from (`load.*`, `app/game/loading.ts`). */
    app: WorldApp;
};

export type { WorldApp } from './world-build';

const DEFAULTS = {
    onCover: (() => {}) as CoverListener,
    onIntro: (() => {}) as IntroListener,
    onMarkers: (() => {}) as MarkerListener,
    onVisor: (() => {}) as VisorListener,
    onWrist: (() => {}) as WristListener
} satisfies Partial<WorldHostProps>;

/** Milliseconds before the danger siren may sound again. */
const SIREN_GAP = 6000;

export class WorldHost extends HostBase {
    readonly props: Resolved<WorldHostProps, typeof DEFAULTS>;
    readonly hud: Hud;
    private readonly frames: FrameSystems;
    readonly buildIn: BuildIn;
    hub: CityRealm | undefined;
    /** How far the world has turned, as the story wants it; kept for a city not built yet. */
    private turned: Mood = 'angry';
    /** The beat the opening is at (none: not running), for realms built after it was told. */
    private at: string | undefined;

    /** Whether the chase is on (a beat `chase1` to `chase7`): the visor is red all through it. */
    get chasing() {
        return !!this.at?.startsWith('chase');
    }
    readonly intro: Intro;
    /** The visitor: the camera, head, feet and arms. */
    readonly player: Player;
    /** The first walk down the street: its two alleys and the figure in them. */
    readonly walk: FirstWalk;
    renderer: Renderer | undefined;
    /** What a frame costs, when asked to be measured (`FramePerf`). */
    readonly perf: FramePerf;
    /** The frame: its clamp, and its systems in the order `SYSTEMS` gives. */
    readonly loop: GameLoop;
    readonly avatar: Avatar;
    huntRig: HuntRig | undefined;
    warp: Warp | undefined;
    private readonly realms = new Registry<Realm>({ what: 'realm' });
    current: Realm | undefined;
    /** The destination being typed in the terminal. */
    private typed: Aim | undefined;
    /** Where the mouse rests over the world. */
    private pointer: ScreenPoint | undefined;
    /** The street, for what its train is doing (the feet ride the wrecked car as it comes down). */
    street: StreetSet | undefined;
    /** The turned as processes, as the story has them (kept for a street not yet built). */
    private husked: readonly Husk[] = [];
    /** What is wrong around you, told over the bus (`alert.raised`): the visor flashes, points and glitches. */
    readonly alerts = new Alerts();
    /** The shot in hand (none: ready), and what is coming at you: the visor draws both. */
    shot: { phase: Exclude<ShotPhase, 'idle'>; seconds: number; slots: readonly number[]; punch: boolean } | undefined;
    incoming: { slots: readonly number[]; kind: ThreatKind; seconds: number } | undefined;
    /** In the chase: the ways on offer, aimed at with crosshairs. */
    offered: readonly ChaseWay[] | undefined;
    /** The colours of those pointing down each of them. */
    tones: Readonly<Partial<Record<ChaseWay, readonly string[]>>> = {};

    constructor(props: WorldHostProps) {
        super(props);
        this.props = withDefaults(props, DEFAULTS);
        this.buildIn = props.parts.buildIn();
        this.perf = props.parts.perf(props.scene);
        this.own(this.perf);
        this.loop = props.loop;
        this.loop.timeWith(this.perf.time);
        this.avatar = props.avatar;
        this.player = this.own(
            props.parts.player({
                settings: this.settings,
                events: this.events.as('player'),
                heard: this.events,
                canvas: this.canvas,
                avatar: props.avatar,
                onWrist: this.props.onWrist
            })
        );
        // what held the camera is let go of: the trip ends, the arrival's hold is cleared
        this.listen(this.events, 'camera.left', ({ mode }) => (mode === 'jumping' ? this.warp?.end() : this.intro.clear()));
        // the street answers what the body does: off the wrecked car, and onto its roof as it gives way
        this.listen(this.events, 'city.moved', ({ move, way }) => {
            if (way !== WRECK_WAY || move !== 'leap') return;
            // the first leap is onto the roof, the last off the car's end
            if (this.street?.train.broke === undefined) this.street?.landOn();
            else this.street?.leaveCar();
        });
        this.listen(this.events, 'city.gave', () => this.street?.board());
        this.walk = this.own(new FirstWalk({ walk: new Walk({ seed: WALK_SEED, reduced: this.settings.reducedMotion }), events: this.events.as('walk'), host: this }));
        this.frames = props.parts.frames({ host: this, events: this.events.as('frames'), settings: this.settings, canvas: this.canvas });
        this.frames.register();
        this.intro = props.parts.intro({
            camera: this.player.camera,
            host: {
                hub: () => this.hub,
                current: () => this.current,
                warp: () => this.warp,
                huntRig: () => this.huntRig,
                show: this.show,
                view: (fov) => this.view(fov),
                onCover: this.props.onCover,
                onIntro: this.props.onIntro,
                events: this.events.as('arrival')
            }
        });
        this.hud = props.parts.hud({
            events: this.events.as('visor'),
            listeners: { markers: this.props.onMarkers, visor: this.props.onVisor }
        });
    }

    /** The machines of the 3D world and the state that holds each, for the admin map. */
    machines = (): Mount[] => this.player.machines();

    /** A press now may become a tap: not during the arrival or a trip. */
    get armed() {
        return !this.intro.playing && !this.jump;
    }

    /** The hub's world is the one shown (the feet only walk there). */
    get inHub() {
        return !!this.current && this.current === this.hub;
    }

    /** Where the visitor stands in the opening, if they stand somewhere of its. */
    standing = () => this.player.feet.stand();

    get location() {
        return this.current?.id;
    }

    get jump() {
        return this.warp?.trip;
    }

    onEnter = async () => {
        const { scene, canvas, shaders, voxels } = this;
        const { parts } = this.props;
        this.renderer = parts.renderer({ scene, shaders });
        this.own(this.renderer);
        // the things to switch off to see what they cost: the frame's numbers before and after tell
        this.perf.knob('banks', (off) => this.renderer?.setBanks(!off));
        this.perf.knob('pixels', pixelCap(scene.surface));

        const { street, hub } = await buildWorld(
            {
                parts,
                scene,
                shaders,
                voxels,
                settings: this.settings,
                events: this.events.as('build'),
                app: this.props.app,
                live: this.props.live,
                avatar: this.props.avatar,
                time: this.perf.time
            },
            (realm) => {
                this.realms.put(realm.id, realm);
                this.own(realm);
            },
            this.husked
        );
        this.street = street;
        this.hub = hub;
        hub.mood?.(this.turned);
        hub.era?.(eraAt(this.at));
        for (const realm of this.realms.values()) if (isBeatable(realm)) realm.beat(this.at);
        this.current = hub;
        this.events.emit('world.shown', { realm: hub, hub: true });
        applyTheme(scene, hub.theme);

        this.huntRig = parts.huntRig({
            scene,
            shaders,
            fleet: this.props.fleet,
            onNear: (level) => this.events.emit('drones.near', { level })
        });
        this.own(this.huntRig);
        this.hush();
        this.player.enter(scene, shaders, hub.rig(0));
        this.warp = parts.warp({
            scene,
            shaders,
            events: this.events.as('warp'),
            world: this,
            camera: this.player.camera,
            host: {
                show: this.show,
                hidden: () => this.huntRig?.hide(),
                cover: this.props.onCover,
                settings: this.settings
            }
        });
        this.own(this.warp);

        this.ownSubscriber(
            watchPointer(canvas, {
                hover: (at) => (this.pointer = at),
                tap: this.tap,
                world: this
            })
        );
    };

    /** The line at the prompt is about something (or nothing now): turn to it, or let go. */
    face = (facing: { what: string | undefined; strength: number }) => {
        // typing a way: the eyes are wanted ahead
        this.player.face(facing);
    };

    /** Do what was typed with the head. */
    gesture = (name: GestureName) => this.player.gesture(name);

    /** Do something with your arms. */
    armAct = (name: ArmActName) => this.player.act(name);

    /** Something done to a thing where you are: the realm shows it, and your arms do it. */
    acted = (deed: Deed) => {
        if (deed.verb === 'glance') this.player.parallax.glance();
        // something thrown, cleared: over it or under it
        const word = deed.verb === 'dodge' ? HURL_KINDS[deed.thing as HurlKind] : undefined;
        if (word) this.player.dodge(DODGE_MOVES[word], DODGE_SECONDS);
        // grabbed: round at once to what has you
        if (deed.verb === 'strike' && deed.thing === 'grab') this.player.parallax.grab();
        // hit or grabbed: the visor flashes red
        if (deed.verb === 'hit' || (deed.verb === 'strike' && deed.thing === 'grab')) this.alerted({ kind: 'hit' });
        // the deck: a target behind you gets a look back, so the shot is seen to land
        if (deed.verb === 'zap' && deed.detail !== undefined) {
            this.sight(deed.detail);
            this.fire(deed.detail, deed.pulse);
        }
        const act = ARM_DEEDS[deed.verb]?.(deed.thing);
        if (act) this.armAct(act);
        this.current?.acted?.(deed);
    };

    /**
     * The deck arm fires at a target: aimed at where it is on the view (ahead, if it is not on
     * it); several in one go (`pkill`) sweep the pack.
     */
    private fire = (slot: number, pulse = false) => {
        const where = pulse ? undefined : this.street?.fightFx.where(slot);
        let at: [number, number] | undefined;
        // a lone shot is aimed at its target; a pulse leaves the glove in every direction
        if (where && this.player.ready) {
            const seen = worldToScreen(this.view(this.player.camera.fov), where);
            if (seen.depth > 0) at = [(seen.at[0] + 1) / 2, (1 - seen.at[1]) / 2];
        }
        this.player.fire(at, pulse);
    };

    /** The shot moves on: the visor charges at the centre, and locks on what it is at. */
    shotted = ({ phase, seconds, slots, punch }: { phase: ShotPhase; seconds: number; slots: readonly number[]; punch: boolean }) => {
        this.shot = phase === 'idle' ? undefined : { phase, seconds, slots, punch };
        // the eyes live the shot too: they brace as it charges, kick as it fires and settle (a cinematic)
        if (phase === 'charging' && !punch) this.player.aim(seconds);
        if (!punch) this.log(shotLine(phase, this.husked.find((h) => h.slot === slots[0])?.pid));
    };

    /** Something around you tells the visor (`alert.raised`): it shows it, and logs it with the bearing it points. */
    alerted = (alert: { kind: AlertKind; at?: Vec3Tuple; seconds?: number }) => {
        this.alerts.raise(alert);
        if (alert.kind === 'warning') this.events.emit('alert.sounded', { kind: 'warning' });
        const from = this.player.pose().position;
        const yaw = alert.at && bearing({ position: from, target: alert.at }).yaw;
        this.log(alertLine(alert.kind, yaw === undefined ? undefined : ((Math.round((yaw * 180) / Math.PI) % 360) + 360) % 360));
    };

    /** When the danger siren last sounded (it is not repeated as a lock flickers). */
    private sirenedAt = -Infinity;

    /** The visor is trying to lock on `at` (none: let go; `pid`: a process coming at you); the log says when it began and when it was lost. */
    tracked = (at: Vec3Tuple | undefined, status?: 'null', pid?: number, fritz = false) => {
        const was = this.alerts.tracking !== undefined;
        const wasNull = this.alerts.trackStatus === 'null';
        const wasPid = this.alerts.trackedPid;
        this.alerts.track(at, status, pid, fritz);
        // the danger siren once as the lock on something it cannot take begins
        if (at && !was && performance.now() - this.sirenedAt > SIREN_GAP) {
            this.sirenedAt = performance.now();
            this.events.emit('alert.sounded', { kind: 'danger' });
        }
        if (!!at !== was) this.log(trackLine(!!at, at ? pid : wasPid));
        if (status === 'null' && !wasNull) this.log('TRK · NULL TARGET · NOTHING THERE');
    };

    /** A line of the system log: printed on the wrist deck's feed. */
    log = (text: string | undefined) => text && this.events.emit('terminal.printed', { kind: 'system', text });

    /** A thing thrown at you on a run (`RUN-HURL`): the street flies it; told, the visor warns toward where it comes from. */
    hurled = (hurled: { way: ChaseWay | undefined; id: number; slot: number; phase: HurlPhase; seconds: number }) => {
        this.street?.thrown.moved(hurled);
        if (hurled.phase === 'telling') this.alerted({ kind: 'warning', at: this.street?.thrown.at()?.from, seconds: Math.min(hurled.seconds, 1.6) });
    };

    /** The mouth that pursues you moves on (`MOUTH-*`): the street draws it; a mouth closing on you glitches the visor (`glitchedBy`). */
    pursued = (pursued: Pursued) => {
        // the look back at the turn is a cinematic of the eyes too
        if (pursued.phase === 'lookback' && this.street?.parts.pursuer.phase !== 'lookback') this.player.lookBack(MOUTH_TIMES.look);
        if (this.street) this.street.parts.pursuer.glance = this.player.lookBack;
        this.street?.parts.pursuer.moved(pursued);
    };

    /** Something is coming at you (none in `slots`: nothing now): the visor points at it. */
    comes = (incoming: { slots: readonly number[]; kind: ThreatKind; seconds: number }) => {
        this.incoming = incoming.slots.length ? incoming : undefined;
        // danger coming: a warning, with an arrow toward where it comes from
        const from = incoming.slots.length ? this.street?.fightFx.where(incoming.slots[0]) : undefined;
        if (incoming.slots.length) this.alerted({ kind: 'warning', at: from, seconds: Math.min(incoming.seconds, 1.6) });
    };

    /** The turned as processes, as they are now. */
    husks = (list: readonly Husk[]) => {
        this.husked = list;
        this.street?.husks(list);
    };

    /** Look back at the process in `slot`, if it is behind the head. */
    private sight = (slot: number) => {
        const at = this.street?.fightFx.where(slot);
        if (!at || !this.player.ready || this.player.parallax.looking) return;
        const view = this.view(this.player.camera.fov);
        if (worldToScreen(view, at).depth <= 0) this.player.parallax.grab();
    };

    /** A moment the realm you are in shows its own way. */
    glimpsed = (what: string) => this.current?.glimpsed?.(what);

    /** What a quick-time event has coming (`wave`, `drones`, `beam`): the realm draws it, if it can. */
    threatened = (attack: AttackId) => this.current?.threatened?.(attack);

    /** Turn to something for a few seconds, unasked: unless something is being typed. */
    glance = (what: string, seconds?: number) => this.player.glance(what, seconds);

    step = (way: Step) => this.current?.step?.(way) ?? false;

    turn = (way: keyof typeof TURNS) => this.player.turn(TURNS[way]);

    /**
     * Build the world round where the camera stands: the ground spreads from the feet and
     * everything rises out of it, bottom up (`engine/effects/build.ts`).
     */
    materialise = () => {
        if (this.settings.reducedMotion || !this.hub || !this.player.ready) return;
        // round the feet, which are a person's height under the eyes
        const [x, y, z] = this.player.pose().position;
        this.buildIn.begin(this.current, [x, y - (this.current?.stature ?? 0) - 1, z]);
    };

    /** The way into the world: through the voxel tunnel, and the world built at its end. */
    warpIn = () => {
        if (this.settings.reducedMotion || !this.hub || !this.current) return;
        this.warp?.warpIn(this.current);
    };

    /** Turn the head to something in the street, as the story directs; nothing lets it be. */
    direct = (look: Regard | Vec3Tuple | undefined) => this.player.feet.direct(look);

    /** The street the signal runs along, or (with nothing) none. */
    setSignal = (from: string | undefined, to: string | undefined) => this.hub?.signal(from && to ? { from: from as never, to: to as never } : undefined);

    /** The opening is at `beat`: every realm takes it at once, or when it is built. */
    beat = (beat: BeatId | undefined) => {
        this.at = beat;
        this.walk.at(beat);
        this.hub?.era?.(eraAt(beat));
        for (const realm of this.realms.values()) if (isBeatable(realm)) realm.beat(beat);
        this.hush();
    };

    /** Until something stirs there is only the city: nothing of what hunts you is drawn. */
    private hush = () => {
        const quiet = (TUTORIAL as readonly string[]).includes(this.at ?? '');
        for (const realm of this.realms.values()) if (isQuiet(realm)) realm.quiet(quiet);
        this.huntRig?.quiet(quiet);
    };

    /** Calm, turning or angry: the city takes it at once, or when it is built. */
    setMood = (mood: Mood) => {
        this.turned = mood;
        this.hub?.mood?.(mood);
    };

    /** In the chase: the ways on offer now (none: none), each aimed at with a crosshair. */
    offer = (ways: readonly ChaseWay[] | undefined, tones: Readonly<Partial<Record<ChaseWay, readonly string[]>>> = {}) => {
        if (!ways) this.player.parallax.release();
        this.offered = ways;
        this.tones = tones;
        // the crew above point down the ways they advise
        if (this.street) this.street.parts.crew.points = crewPoints(ways, tones, WAY_AIMS);
    };

    /** How fast the world should run (1: as the clock on the wall; under reduced motion, always). */
    paced = (rate: number) => (this.frames.pace.want = this.settings.reducedMotion ? 1 : rate);

    /** Look at a ward of the city from where you stand, or (with nothing) at where you are. */
    cityView = (ward: string | undefined) => this.hub?.view(ward as never);

    /** Stand the visitor somewhere of the opening's, or (with nothing) let them go on into the hub. */
    setStation = (station: Stand | undefined) => {
        this.player.stand(station);
    };

    /** What the visitor looks at inside a realm of the opening's (nothing: back as it was). */
    glanceWithin = (thing: string | undefined, realm: string) => {
        const place = this.realms.find(realm);
        if (place && isFocusable(place)) place.focus('', thing ?? '');
    };

    /** The shell is looking at a directory (and maybe reading a file in it). */
    lookAt = ({ dir, file }: { dir: string; file: string | undefined }) => {
        const place = this.realms.find(realmOf(dir));
        if (place && isFocusable(place)) place.focus(dir, file);
    };

    /** The shell picked these out. */
    ping = ({ paths }: { paths: string[] }) => {
        for (const realm of this.realms.values()) if (isPingable(realm)) realm.ping(paths);
    };

    /** The crew member talking right now, for places they stand in. */
    speak = (who: string | undefined) => {
        for (const realm of this.realms.values()) if (isSpeaker(realm)) realm.speak(who);
    };

    /** The terminal is reaching for a destination, or has stopped. */
    aim = ({ to, strength }: { to: string | undefined; strength: number }) => {
        this.typed = to ? { to, strength } : undefined;
    };

    private tap = (at: ScreenPoint) => {
        const to = this.breachAt(at);
        if (to) this.events.emit('world.picked', { to });
    };

    /** The gate under a point on screen, when the hub is there to be clicked. */
    private breachAt = (at: ScreenPoint) => {
        if (!this.player.ready || this.intro.playing || this.jump || this.current !== this.hub) return undefined;
        if (this.player.feet.standing) return undefined;
        return this.hub!.pick(this.view(this.hub!.fov ?? BASE_FOV, true), at);
    };

    /** Open whichever door the pointer or the terminal is reaching for. */
    reach = () => {
        if (this.jump || this.current !== this.hub) {
            this.point('grab');
            return;
        }
        const hovered = this.pointer && !this.player.camera.dragging ? this.breachAt(this.pointer) : undefined;
        this.hub!.aim(hovered ? { to: hovered, strength: HOVER_STRENGTH } : this.typed);
        this.point(this.player.camera.dragging ? 'grabbing' : hovered ? 'pointer' : 'grab');
    };

    private point = (cursor: string) => {
        // the camera also sets this, so compare with what is showing
        if (!this.canvas.style || this.canvas.style.cursor === cursor) return;
        this.canvas.style.cursor = cursor;
    };

    onRegistered = () => this.renderer?.onRegistered();

    /**
     * One frame, from Babylon: what the profiler sees is the page's own time; the systems get it
     * clamped by the loop (`SYSTEMS` is the order they run in).
     */
    onUpdate = (wall: number) => {
        if (!this.player.ready || !this.current) return;
        this.perf.tick(wall);
        this.loop.advance(wall);
    };

    /** The names of the frame's systems, in the order they run. */
    systems = () => this.loop.frame.names();

    /** The wrist deck is to be held up, or let down. */
    wrist = (up: boolean, menu = false) => {
        this.player.raise(up);
        // in the menu the game is paused behind you: the world stands still while you choose
        this.frames.paused = menu;
    };

    /** Play the arrival from the top, wherever the camera is now. */
    playIntro = (options: { reduced?: boolean; onEnd?: () => void } = {}) => this.intro.play(options);

    /** Drop whatever the camera is doing and stand in `to` at once (the admin map's jumps). */
    reset = (to: string) => {
        const realm = this.realms.find(to);
        if (!realm || !this.player.ready || !this.current) return;
        this.intro.cancel();
        this.warp?.abort(this.player.pose());
        this.player.reset();
        this.props.onCover(0, [0, 0, 0]);
        for (const each of this.realms.values()) if (isWarpable(each)) each.chaos(0, [0, 0, 0], 0);
        this.show(realm);
        this.beat(undefined);
        this.player.home();
        this.player.camera.setFov(realm.fov ?? BASE_FOV);
        this.player.camera.setPose(realm.rig(0), 0);
        this.events.emit('world.arrived', { to });
    };

    /** A trip through a door is cut short: straight to the last moments of it. */
    skipJump = () => this.warp?.skip();

    skipIntro = () => this.intro.skip();

    get aspect() {
        const { clientWidth, clientHeight } = this.canvas;
        return clientWidth / clientHeight || 16 / 9;
    }

    /** What the camera sees (`exact`: the canvas's own shape, for placing things on it). */
    view = (fov: number, exact = false) => ({
        pose: this.player.pose(),
        fov,
        aspect: exact ? this.aspect : Math.max(0.5, (this.canvas.clientWidth || 16) / (this.canvas.clientHeight || 9)),
        // the lean of a run rolls the view: what is placed on it rolls with it
        roll: this.player.camera.roll
    });

    private show = (realm: Realm) => {
        this.current?.setActive(false);
        realm.setActive(true);
        this.current = realm;
        this.events.emit('world.shown', { realm, hub: realm === this.hub });
        this.huntRig?.relocate();
        applyTheme(this.scene, realm.theme);
    };

    /** Jump to a location. A request during a jump is queued and runs when it lands. */
    goTo = ({ to }: { from: string; to: string }) => {
        const destination = this.realms.find(to);
        if (!destination || !this.player.ready || !this.current) {
            logger.warn(`goTo: unknown location "${to}"`);
            return;
        }
        this.skipIntro();
        this.warp?.go(destination);
    };

    /** One frame of the trip; on landing, on to whatever was asked for meanwhile. */
    travel = (delta: number, intercepted: boolean) => {
        const next = this.warp!.advance(delta, intercepted);
        if (next) this.goTo({ from: this.current?.id ?? HUB_ID, to: next });
    };

    onExit = async () => {
        this.props.onCover(0, [0, 0, 0]);
        this.props.onWrist(undefined, 'off');
        this.disposeOwned();
        this.realms.clear();
        this.player.exit();
        this.current = undefined;
        this.huntRig = undefined;
        this.warp = undefined;
        this.hub = undefined;
    };
}
