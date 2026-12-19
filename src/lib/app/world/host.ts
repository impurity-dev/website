import type { BeatId } from '#lib/content/beats';
import type { AttackId } from '#lib/content/attacks';
import type { Deed } from '#lib/kit/explore';
import { Registry } from '#lib/core/registry';
import type { Vec3Tuple } from '#lib/engine/shared/math';
import type { Mood } from '#lib/engine/effects/turn';
import type { Step } from '#lib/engine/scene/realm';
import type { GestureName } from '#lib/engine/cameras/gesture';
import { HUB_ID } from '#lib/content/locations';
import { realmOf } from '#lib/content/fs';
import { logger } from '#lib/core/logging';
import type { Mount } from '#lib/app/admin/graph';
import type { WatcherSnapshot } from '#lib/kit/watcher';
import { HostBase, type HostBaseProps } from './host-base';
import { CameraRig } from '#lib/engine/cameras/camera-rig';
import { watchPointer } from '#lib/engine/scene/pointer';
import type { ScreenPoint } from '#lib/engine/scene/framing';
import type { Aim } from '#lib/kit/shell';
import { FramePerf, pixelCap } from '#lib/engine/perf/frame-perf';
import { Renderer } from '#lib/engine/scene/renderer';
import { CityRealm } from '#lib/visit/city/metropolis/world';
import { StreetSet } from '#lib/visit/street/world';
import { applyTheme, isBeatable, isFocusable, isPingable, isQuiet, isSpeaker, isWarpable, type Realm } from '#lib/engine/scene/realm';
import { FrameSystems, SYSTEMS } from './frame-systems';
import { buildWorld, type WorldAssets } from './world-build';
import { worldToScreen } from '#lib/engine/scene/framing';
import { isChaseWay, LOOK_AT, onFallingCar, WAY_AIMS, WRECK_WAY, type ChaseWay, type Husk, type Regard } from '#lib/visit/street';
import { TUTORIAL } from '#lib/visit/story';
import { BASE_FOV } from '#lib/engine/scene/transition';
import { ViewModel, type DeckPower } from '#lib/engine/viewmodel/body';
import type { ArmActName } from '#lib/engine/viewmodel/acts';
import { ARM_DEEDS } from './cues';
import type { Avatar } from '#lib/visit/city/metropolis/index';
import type { Live } from '#lib/sims/system';
import type { DroneFleet, Outages } from '#lib/kit/watcher';
import { BuildIn } from './build-in';
import { Intro, type IntroListener } from './intro';
import { Parallax } from './parallax';
import { HeadLook } from './head-look';
import { HuntRig } from './hunt-rig';
import { eraAt } from './era';
import type { WorldParts } from './parts';
import { Hud, WAY, type MarkerListener, type VisorListener } from './hud';
import { Warp, type CoverListener } from './warp';
import { CharacterController, type StanceMachine, type Stand } from './character-controller';
import { CameraMachine } from './camera-machine';
import { withDefaults, type Resolved } from '#lib/core/props';
import type { GameLoop } from '#lib/core/game-loop';

export { SYSTEMS };
export type { CoverListener } from './warp';
export type { Visor } from './hud';
export type { Stand } from './character-controller';

const TURNS = { left: -Math.PI / 4, right: Math.PI / 4, around: Math.PI } as const;
/** How something in the street is named to the head. */
const STREET = 'street:';
/** How surely resting the pointer on a door reaches for it. */
const HOVER_STRENGTH = 0.75;

export type { IntroListener } from './intro';

/** Where the wrist deck's screen is on the view (a CSS transform), or nowhere; and if it is on. */
export type WristListener = (at: string | undefined, power: DeckPower) => void;

/** What has charge of the camera: the realm's own stand, a flight, or the arrival. */

/**
 * Owns every realm and the camera, and runs each frame. One realm is shown at a time. What
 * happens in a frame is done by its parts, each with one job: the head (`HeadLook`), the feet in
 * the opening (`CharacterController`), the arrival's build (`BuildIn`), trips between realms (`Warp`),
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
    /** What the street and the city are built from, loaded before the world is made (`app/loading.ts`). */
    assets: WorldAssets;
};

export type { WorldAssets } from './world-build';

const DEFAULTS = {
    onCover: (() => {}) as CoverListener,
    onIntro: (() => {}) as IntroListener,
    onMarkers: (() => {}) as MarkerListener,
    onVisor: (() => {}) as VisorListener,
    onWrist: (() => {}) as WristListener
} satisfies Partial<WorldHostProps>;

export class WorldHost extends HostBase {
    readonly props: Resolved<WorldHostProps, typeof DEFAULTS>;
    readonly hud: Hud;
    private readonly frames: FrameSystems;
    readonly buildIn = this.make(BuildIn);
    hub: CityRealm | undefined;
    /** How far the world has turned, as the story wants it; kept for a city not built yet. */
    private turned: Mood = 'angry';
    /** The beat the opening is at (none: not running), for realms built after it was told. */
    private at: string | undefined;
    readonly intro: Intro;
    camera: CameraRig | undefined;
    renderer: Renderer | undefined;
    /** What a frame costs, when asked to be measured (`FramePerf`). */
    readonly perf: FramePerf;
    /** The frame: its clamp, and its systems in the order `SYSTEMS` gives. */
    readonly loop: GameLoop;
    readonly avatar: Avatar;
    huntRig: HuntRig | undefined;
    viewModel: ViewModel | undefined;
    /** Held up, asked for before the world was built. */
    private reading = false;
    /** Shots asked for this frame: more than one is a sweep. */
    firing = 0;
    warp: Warp | undefined;
    private readonly realms = new Registry<Realm>({ what: 'realm' });
    current: Realm | undefined;
    rigTime = 0;
    /** The destination being typed in the terminal. */
    private typed: Aim | undefined;
    /** Where the mouse rests over the world. */
    private pointer: ScreenPoint | undefined;
    /** The street, for what its train is doing (the feet ride the wrecked car as it comes down). */
    street: StreetSet | undefined;
    /** The turned as processes, as the story has them (kept for a street not yet built). */
    private husked: readonly Husk[] = [];
    /** In the chase: the ways on offer, aimed at with crosshairs. */
    offered: readonly ChaseWay[] | undefined;
    /** The colours of those pointing down each of them. */
    tones: Readonly<Partial<Record<ChaseWay, readonly string[]>>> = {};

    readonly headLook = this.make(HeadLook, {
        make: this.make,
        world: this,
        settings: this.settings
    });

    readonly characterController = this.make(CharacterController, {
        make: this.make,
        world: this,
        step: () => this.events.emit('city.step', {}),
        home: () => (this.rigTime = 0),
        settings: this.settings,
        // up the wrecked car: where its floor is now, as it comes down and slides back
        onCar: (at) => {
            const train = this.street?.train;
            return train?.run === 'wrecking' ? onFallingCar(at, train.tilt, train.slid) : at;
        },
        // over what is vaulted, leapt, fallen from: legs and arms
        move: (move, seconds, way) => {
            this.viewModel?.move(move, seconds);
            if (way === WRECK_WAY && move === 'leap') this.street?.leaveCar();
            this.events.emit('city.moved', { move, seconds, way });
        },
        // looking down at your hands: they come up and turn over
        hands: () => void (this.settings.reducedMotion || this.armAct('wake')),
        // down hard from a move: a shudder
        land: () => void (this.settings.reducedMotion || this.headLook.gesture('shake')),
        // the falling car's roof, landed on: it gives way, and the car begins to slide back
        gives: () => this.street?.board()
    });

    /** The head turned back at those after you, and the lens widened by the run. */
    readonly parallax = this.make(Parallax, {
        settings: this.settings,
        host: {
            behind: () => {
                const street = this.street;
                return (
                    street && {
                        pouncer: street.pouncer,
                        moment: () => street.sight()?.at,
                        chaser: street.chaser
                    }
                );
            },
            moving: () => !!this.characterController.rush.move,
            rush: () => this.characterController.rush,
            standing: () => this.characterController.standing
        }
    });

    /** Where the visitor stands while the camera rests: inside `resting`, so only then. */
    readonly stance: StanceMachine = this.characterController.stance;

    /** The machines of the 3D world and the state that holds each, for the admin map. */
    machines = (): Mount[] => [
        { under: '', machine: this.mode },
        { under: 'camera:resting', machine: this.stance },
        ...Object.values(this.characterController.feet).map((feet): Mount => ({
            under: '',
            machine: feet.machine
        }))
    ];

    readonly mode = new CameraMachine({
        stance: this.stance,
        hooks: {
            stand: () => void this.mode.send({ type: 'stand', station: this.characterController.wanted }),
            endWarp: () => this.warp?.end(),
            clearIntro: () => this.intro.clear()
        }
    });

    constructor(props: WorldHostProps) {
        super(props);
        this.props = withDefaults(props, DEFAULTS);
        this.perf = props.parts.perf(props.scene);
        this.own(this.perf);
        this.loop = props.loop;
        this.loop.timeWith(this.perf.time);
        this.avatar = props.avatar;
        this.frames = this.make(FrameSystems, { host: this, events: this.events, settings: this.settings, canvas: this.canvas });
        this.frames.register();
        this.intro = this.make(Intro, {
            host: {
                hub: () => this.hub,
                camera: () => this.camera,
                current: () => this.current,
                warp: () => this.warp,
                viewModel: () => this.viewModel,
                huntRig: () => this.huntRig,
                show: this.show,
                view: (fov) => this.view(fov),
                rest: () => this.mode.go('resting'),
                homeRig: () => (this.rigTime = 0),
                cinema: () => {
                    if (!this.mode.is('cinematic')) this.mode.go('cinematic');
                },
                onCover: this.props.onCover,
                onIntro: this.props.onIntro,
                events: this.events
            }
        });
        this.hud = this.make(Hud, {
            events: this.events,
            listeners: { markers: this.props.onMarkers, visor: this.props.onVisor }
        });
        this.mode.start();
    }

    /** A press now may become a tap: not during the arrival or a trip. */
    get armed() {
        return !this.intro.playing && !this.jump;
    }

    /** The hub's world is the one shown (the feet only walk there). */
    get inHub() {
        return !!this.current && this.current === this.hub;
    }

    /** The shown realm's own view now, to walk home into. */
    rig = () => this.current!.rig(this.rigTime);

    /** Where a way's crosshair is, if `word` is one (what was named is text). */
    private wayAim = (word: string) => (isChaseWay(word) ? WAY_AIMS[word] : undefined);

    /** Where a named thing is, in the realm being looked about. */
    locate = (what: string) =>
        what.startsWith(WAY) ? this.wayAim(what.slice(WAY.length)) : what.startsWith(STREET) ? LOOK_AT[what.slice(STREET.length) as Regard] : this.current?.locate?.(what);

    /** Where the visitor stands in the opening, if they stand somewhere of its. */
    standing = () => this.characterController.stand();

    get location() {
        return this.current?.id;
    }

    get jump() {
        return this.warp?.trip;
    }

    onEnter = async () => {
        const { scene, canvas, shaders, voxels, make } = this;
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
                make,
                settings: this.settings,
                events: this.events,
                assets: this.props.assets,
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
        applyTheme(scene, hub.theme);

        this.huntRig = parts.huntRig({
            make,
            scene,
            shaders,
            fleet: this.props.fleet,
            onNear: (level) => this.events.emit('drones.near', { level })
        });
        this.own(this.huntRig);
        this.hush();
        this.viewModel = parts.viewModel({ make, scene, shaders });
        this.viewModel.raise(this.reading);
        this.own(this.viewModel);
        this.warp = parts.warp({
            make,
            scene,
            shaders,
            events: this.events,
            world: this,
            host: {
                show: this.show,
                hidden: () => this.huntRig?.hide(),
                setOff: () => this.mode.go('jumping'),
                land: () => {
                    this.mode.go('resting');
                    this.rigTime = 0;
                    this.camera!.resetOrbit();
                },
                cover: this.props.onCover,
                settings: this.settings
            }
        });
        this.own(this.warp);

        this.camera = parts.camera({ make, scene, initial: hub.rig(0) });
        this.camera.ceiling = hub.ceiling ?? Infinity;
        this.camera.firstPerson = hub.firstPerson ?? false;
        this.camera.attach(canvas);
        this.own(this.camera);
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
        if (facing.what) this.parallax.release();
        this.headLook.face(facing);
    };

    /** Do what was typed with the head. */
    gesture = (name: GestureName) => this.headLook.gesture(name);

    /** Do something with your arms. */
    armAct = (name: ArmActName) => this.viewModel?.act(name);

    /** Something done to a thing where you are: the realm shows it, and your arms do it. */
    acted = (deed: Deed) => {
        if (deed.verb === 'glance') this.parallax.glance();
        // grabbed: round at once to what has you
        if (deed.verb === 'strike' && deed.thing === 'grab') this.parallax.grab();
        // the deck: a target behind you gets a look back, so the shot is seen to land
        if (deed.verb === 'zap' && deed.detail !== undefined) {
            this.sight(deed.detail);
            this.fire(deed.detail);
        }
        const act = ARM_DEEDS[deed.verb]?.(deed.thing);
        if (act) this.armAct(act);
        this.current?.acted?.(deed);
    };

    /**
     * The deck arm fires at a target: aimed at where it is on the view (ahead, if it is not on
     * it); several in one go (`pkill`) sweep the pack.
     */
    private fire = (slot: number) => {
        const target = this.street?.targets().find((t) => t.slot === slot);
        let at: [number, number] | undefined;
        if (target && this.camera) {
            const seen = worldToScreen(this.view(this.camera.fov), target.at);
            if (seen.depth > 0) at = [(seen.at[0] + 1) / 2, (1 - seen.at[1]) / 2];
        }
        this.viewModel?.act(this.firing++ ? 'spray' : 'fire', at);
    };

    /** The turned as processes, as they are now. */
    husks = (list: readonly Husk[]) => {
        this.husked = list;
        this.street?.husks(list);
    };

    /** Look back at the process in `slot`, if it is behind the head. */
    private sight = (slot: number) => {
        const target = this.street?.targets().find((t) => t.slot === slot);
        if (!target || !this.camera || this.parallax.looking) return;
        const view = this.view(this.camera.fov);
        if (worldToScreen(view, target.at).depth <= 0) this.parallax.grab();
    };

    /** A moment the realm you are in shows its own way. */
    glimpsed = (what: string) => this.current?.glimpsed?.(what);

    /** What a quick-time event has coming (`wave`, `drones`, `beam`): the realm draws it, if it can. */
    threatened = (attack: AttackId) => this.current?.threatened?.(attack);

    /** Turn to something for a few seconds, unasked: unless something is being typed. */
    glance = (what: string, seconds?: number) => this.headLook.glance(what, seconds);

    step = (way: Step) => this.current?.step?.(way) ?? false;

    turn = (way: keyof typeof TURNS) => this.camera?.turn(TURNS[way]);

    /**
     * Build the world round where the camera stands: the ground spreads from the feet and
     * everything rises out of it, bottom up (`engine/effects/build.ts`).
     */
    materialise = () => {
        if (this.settings.reducedMotion || !this.hub || !this.camera) return;
        // round the feet, which are a person's height under the eyes
        const [x, y, z] = this.camera.pose().position;
        this.buildIn.begin(this.current, [x, y - (this.current?.stature ?? 0) - 1, z]);
    };

    /** The way into the world: through the voxel tunnel, and the world built at its end. */
    warpIn = () => {
        if (this.settings.reducedMotion || !this.hub || !this.current) return;
        this.warp?.warpIn(this.current);
    };

    /** Turn the head to something in the street, as the story directs; nothing lets it be. */
    direct = (look: Regard | Vec3Tuple | undefined) => this.characterController.direct(look);

    /** The street the signal runs along, or (with nothing) none. */
    setSignal = (from: string | undefined, to: string | undefined) => this.hub?.signal(from && to ? { from: from as never, to: to as never } : undefined);

    /** The opening is at `beat`: every realm takes it at once, or when it is built. */
    beat = (beat: BeatId | undefined) => {
        this.at = beat;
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
        if (!ways) this.parallax.release();
        this.offered = ways;
        this.tones = tones;
    };

    /** How fast the world should run (1: as the clock on the wall; under reduced motion, always). */
    paced = (rate: number) => (this.frames.pace.want = this.settings.reducedMotion ? 1 : rate);

    /** Look at a ward of the city from where you stand, or (with nothing) at where you are. */
    cityView = (ward: string | undefined) => this.hub?.view(ward as never);

    /** Stand the visitor somewhere of the opening's, or (with nothing) let them go on into the hub. */
    setStation = (station: Stand | undefined) => {
        if (!this.characterController.ask(station)) return;
        this.mode.send({ type: 'stand', station });
        this.rigTime = 0;
        this.camera?.resetOrbit();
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
        if (!this.camera || this.intro.playing || this.jump || this.current !== this.hub) return undefined;
        if (this.characterController.standing) return undefined;
        return this.hub!.pick(this.view(this.hub!.fov ?? BASE_FOV, true), at);
    };

    /** Open whichever door the pointer or the terminal is reaching for. */
    reach = () => {
        if (this.jump || this.current !== this.hub) {
            this.point('grab');
            return;
        }
        const hovered = this.pointer && !this.camera!.dragging ? this.breachAt(this.pointer) : undefined;
        this.hub!.aim(hovered ? { to: hovered, strength: HOVER_STRENGTH } : this.typed);
        this.point(this.camera!.dragging ? 'grabbing' : hovered ? 'pointer' : 'grab');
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
        if (!this.camera || !this.current) return;
        this.perf.tick(wall);
        this.loop.advance(wall);
    };

    /** The names of the frame's systems, in the order they run. */
    systems = () => this.loop.frame.names();

    /** The wrist deck is to be held up, or let down. */
    wrist = (up: boolean) => {
        this.reading = up;
        this.viewModel?.raise(up);
    };

    /** Play the arrival from the top, wherever the camera is now. */
    playIntro = (options: { reduced?: boolean; onEnd?: () => void } = {}) => this.intro.play(options);

    /** Drop whatever the camera is doing and stand in `to` at once (the admin map's jumps). */
    reset = (to: string) => {
        const realm = this.realms.find(to);
        if (!realm || !this.camera || !this.current) return;
        this.intro.cancel();
        this.warp?.abort(this.camera.pose());
        this.mode.stop();
        this.characterController.reset();
        this.mode.start();
        this.props.onCover(0, [0, 0, 0]);
        for (const each of this.realms.values()) if (isWarpable(each)) each.chaos(0, [0, 0, 0], 0);
        this.show(realm);
        this.beat(undefined);
        this.rigTime = 0;
        this.camera.setFov(realm.fov ?? BASE_FOV);
        this.camera.resetOrbit();
        this.camera.setPose(realm.rig(0), 0);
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
        pose: this.camera!.pose(),
        fov,
        aspect: exact ? this.aspect : Math.max(0.5, (this.canvas.clientWidth || 16) / (this.canvas.clientHeight || 9))
    });

    private show = (realm: Realm) => {
        this.current?.setActive(false);
        realm.setActive(true);
        this.current = realm;
        this.camera!.ceiling = realm.ceiling ?? Infinity;
        this.camera!.firstPerson = realm.firstPerson ?? false;
        this.headLook.clear();
        this.huntRig?.relocate();
        applyTheme(this.scene, realm.theme);
    };

    /** Jump to a location. A request during a jump is queued and runs when it lands. */
    goTo = ({ to }: { from: string; to: string }) => {
        const destination = this.realms.find(to);
        if (!destination || !this.camera || !this.current) {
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
        this.camera = undefined;
        this.current = undefined;
        this.huntRig = undefined;
        this.viewModel = undefined;
        this.warp = undefined;
        this.hub = undefined;
        if (!this.mode.is('resting')) this.mode.go('resting');
    };
}
