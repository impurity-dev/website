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
import { breathe } from '#lib/core/time';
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
import { arcadeFrame, StreetSet } from '#lib/visit/street/world';
import { applyTheme, isBeatable, isFocusable, isPingable, isQuiet, isSpeaker, isWarpable, type Realm } from '#lib/engine/scene/realm';
import { buildRealm, REALMS, type Fought } from './realms';
import { bearing } from '#lib/engine/cameras/head';
import { riseBearing } from '#lib/kit/audio';
import { worldToScreen } from '#lib/engine/scene/framing';
import { lostOf } from './danger';
import { passBegins, isChaseWay, isChaser, LOOK_AT, onFallingCar, WAY_AIMS, WRECK, WRECK_WAY, type ChaseWay, type Husk, type Regard } from '#lib/visit/street';
import { TUTORIAL } from '#lib/visit/story';
import type { Pose } from '#lib/engine/cameras/director';
import { BASE_FOV, INTERCEPT } from '#lib/engine/scene/transition';
import { ViewModel, type DeckPower } from '#lib/engine/viewmodel/body';
import type { ArmActName } from '#lib/engine/viewmodel/acts';
import { ARM_DEEDS } from './cues';
import { ontoCorners } from '#lib/engine/viewmodel/pose';
import type { Avatar, Scenery } from '#lib/visit/city/metropolis/index';
import type { CityRealmProps } from '#lib/visit/city/metropolis/world';
import type { StreetCubes } from '#lib/visit/street';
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

export type { CoverListener } from './warp';
export type { Visor } from './hud';
export type { Stand } from './character-controller';

/** Seconds after landing for pointer-parallax to fade back in. */
const PARALLAX_EASE_IN = 0.8;
/** The height of the eyes where a place does not say. */
const STATURE = 6;
const TURNS = { left: -Math.PI / 4, right: Math.PI / 4, around: Math.PI } as const;
/** How something in the street is named to the head. */
const STREET = 'street:';
/** How surely resting the pointer on a door reaches for it. */
const HOVER_STRENGTH = 0.75;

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
/** Seconds for the world to come most of the way to the pace the story sets (into slow motion and out). */
const PACE_EASE = 0.25;
/**
 * A pace this slow is the world all but stopped (one standing in your way): your own arms keep
 * real time then, and come down to rest instead of hanging mid-stride across what is ahead.
 */
const STOPPED = 0.1;

export type { IntroListener } from './intro';

/** Where the wrist deck's screen is on the view (a CSS transform), or nowhere; and if it is on. */
export type WristListener = (at: string | undefined, power: DeckPower) => void;

/** The size of the page's element laid onto the deck's screen. */
const DECK_SIZE = [420, 300] as const;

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

/** What the world's sets are made of, handed in once it has all loaded. */
export type WorldAssets = {
    cubes: StreetCubes;
    scenery: Scenery;
    stone: CityRealmProps['stone'];
};

const DEFAULTS = {
    onCover: (() => {}) as CoverListener,
    onIntro: (() => {}) as IntroListener,
    onMarkers: (() => {}) as MarkerListener,
    onVisor: (() => {}) as VisorListener,
    onWrist: (() => {}) as WristListener
} satisfies Partial<WorldHostProps>;

export class WorldHost extends HostBase {
    private readonly props: Resolved<WorldHostProps, typeof DEFAULTS>;
    private readonly hud: Hud;
    private readonly buildIn = this.make(BuildIn);
    hub: CityRealm | undefined;
    /** How far the world has turned, as the story wants it; kept for a city not built yet. */
    private turned: Mood = 'angry';
    /** The beat the opening is at (none: not running), for realms built after it was told. */
    private at: string | undefined;
    private readonly intro: Intro;
    camera: CameraRig | undefined;
    private renderer: Renderer | undefined;
    /** What a frame costs, when asked to be measured (`FramePerf`). */
    readonly perf: FramePerf;
    /** The frame: its clamp, and its systems in the order `SYSTEMS` gives. */
    private readonly loop: GameLoop;
    private readonly avatar: Avatar;
    private huntRig: HuntRig | undefined;
    private viewModel: ViewModel | undefined;
    /** Held up, asked for before the world was built. */
    private reading = false;
    /** Shots asked for this frame: more than one is a sweep. */
    private firing = 0;
    /** Where the deck's emitter is on the view, in percent. */
    private emitter: [number, number] = [84, 102];
    private deckAt: string | undefined;
    private deckPower: DeckPower = 'off';
    private warp: Warp | undefined;
    private readonly realms = new Registry<Realm>({ what: 'realm' });
    current: Realm | undefined;
    private rigTime = 0;
    /** The destination being typed in the terminal. */
    private typed: Aim | undefined;
    /** Where the mouse rests over the world. */
    private pointer: ScreenPoint | undefined;
    /** The street, for what its train is doing (the feet ride the wrecked car as it comes down). */
    private street: StreetSet | undefined;
    /** The turned as processes, as the story has them (kept for a street not yet built). */
    private husked: readonly Husk[] = [];
    /** In the chase: the ways on offer, aimed at with crosshairs. */
    private offered: readonly ChaseWay[] | undefined;
    /** The colours of those pointing down each of them. */
    private tones: Readonly<Partial<Record<ChaseWay, readonly string[]>>> = {};
    /** How fast the world runs: what the story wants, and where it has eased to. */
    private pace = { want: 1, now: 1 };
    /** How far the wrecked car had come down last frame, to feel it land. */
    private tilt = 0;

    private readonly headLook = this.make(HeadLook, {
        make: this.make,
        world: this,
        settings: this.settings
    });

    private readonly characterController = this.make(CharacterController, {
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
    private readonly parallax = this.make(Parallax, {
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
        this.registerSystems();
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

    private get jump() {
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

        // Each realm is built in one go, so let the page paint between them: the identity scan
        // is animating over this and must not freeze.
        // the street you arrive in stands in the city's world: made here, handed to the city
        const { cubes, scenery, stone } = this.props.assets;
        const street = await parts.street({
            scene,
            shaders,
            voxels,
            make,
            settings: this.settings,
            cubes
        });
        this.street = street;
        street.husks(this.husked);
        const arcade = parts.arcade({
            scene,
            shaders,
            voxels,
            make,
            frame: arcadeFrame,
            settings: this.settings,
            onLap: (lap) => this.events.emit('arcade.lapped', lap)
        });
        const hub = await parts.city({
            scene,
            shaders,
            voxels,
            make,
            districts: [street, arcade],
            settings: this.settings,
            engine: this.props.live,
            body: this.props.avatar,
            time: this.perf.time,
            stone,
            built: scenery
        });
        this.realms.put(hub.id, hub);
        this.own(hub);
        hub.setActive(true);
        await breathe();
        const fought = (place: string) => (r: Fought) => this.events.emit('place.fought', { place, ...r });
        for (const def of REALMS) {
            const realm = buildRealm(def, { scene, shaders, voxels, make, settings: this.settings }, fought);
            this.realms.put(realm.id, realm);
            this.own(realm);
            realm.setActive(false);
            await breathe();
        }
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
    paced = (rate: number) => (this.pace.want = this.settings.reducedMotion ? 1 : rate);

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
    private reach = () => {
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
    private registerSystems = () => {
        const { add } = this.loop.frame;
        const playing = () => !this.frame.arriving;
        const walking = () => !this.frame.arriving && !this.jump;
        const run: Record<(typeof SYSTEMS)[number], [(wall: number) => void, (() => boolean)?]> = {
            camera: [(wall) => this.camera!.update(wall)],
            pace: [this.keepPace],
            landed: [this.landed],
            services: [() => this.props.services.tick(this.frame.delta)],
            arrival: [() => this.intro.advance(this.frame.delta), () => this.frame.arriving],
            watch: [this.noticeWatcher, playing],
            rig: [this.steer, playing],
            fit: [() => this.current!.fit?.(this.aspect), playing],
            spectacle: [this.spectacle, playing],
            lens: [this.stretch, walking],
            emerge: [this.emerge, playing],
            pointer: [this.reach, playing],
            builder: [() => this.buildIn.step(this.current, this.frame.delta), walking],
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
        this.frame.arriving = this.intro.playing;
    };

    /** What the Watcher is doing: the picture tears as signal goes, and time drags in its sight. */
    private noticeWatcher = () => {
        const snapshot = this.props.watcher.snapshot();
        this.frame.snapshot = snapshot;
        if (snapshot) this.street?.strain(lostOf(snapshot.integrity));
        this.frame.held = !!snapshot?.encounter && !!this.jump && !this.jump.swapped;
    };

    /** Where the camera goes: on a trip, or walking, or resting on the realm's own rig. */
    private steer = (wall: number) => {
        const { delta, snapshot } = this.frame;
        const camera = this.camera!;
        if (this.jump) {
            this.travel(wall, !!snapshot?.encounter);
            return;
        }
        this.rigTime += delta;
        const walked = this.characterController.guide(this.mode.send, delta, snapshot?.phase === 'locked');
        // under a roof (the arcade) the head may be turned by hand while standing
        // leaning into a run's turns (never under less motion)
        camera.setRoll(walked && !this.settings.reducedMotion ? this.characterController.lean : 0);
        if (walked) camera.setPose(this.headed(this.parallax.lookingBack(walked, wall), wall), this.current!.safe ? 1 : 0);
        // ease the viewer's control (orbit + parallax) back in after landing so the view doesn't pop
        else camera.setPose(this.headed(this.current!.rig(this.rigTime), wall), Math.min(1, this.rigTime / PARALLAX_EASE_IN));
    };

    /** At a run the lens widens, and kicks wider through the air (never under less motion). */
    private stretch = (wall: number) => {
        this.camera!.setFov(this.parallax.stretch(this.current!.fov ?? BASE_FOV, wall));
    };

    /** Tell the realm where the eyes are. */
    private lookFrom = () => {
        const head = this.camera!.head();
        this.current!.seenFrom?.(head.position, head.target);
    };

    private runWorld = () => {
        const { delta, held } = this.frame;
        this.current!.update(held ? delta * INTERCEPT.worldRate : delta);
    };

    private runSky = () => {
        const { delta } = this.frame;
        this.renderer?.setSky(!this.current!.noSky?.());
        if (this.renderer?.setCalm(this.current!.calm?.() ?? 0, delta, this.settings.reducedMotion)) this.events.emit('world.lightning', {});
    };

    /** What is heard of the world: trains going by, ground rising, the eye lurking. */
    private hear = () => {
        this.hearTrains();
        this.hearGround();
        if (this.current === this.hub && this.street?.lurking(this.frame.delta)) this.events.emit('city.lurked', {});
    };

    private runRealmWatch = () => {
        const { snapshot, delta } = this.frame;
        if (snapshot) this.current!.watch?.(snapshot, delta);
    };

    private runHunt = () => this.hunted(this.frame.delta, this.frame.snapshot);

    /** Arms move on the world's clock, unless it is stopped: then on the wall's. */
    private armTime = (wall: number) => (!this.frame.arriving && this.pace.want < STOPPED ? wall : this.frame.delta);

    /** The wrist deck is to be held up, or let down. */
    wrist = (up: boolean) => {
        this.reading = up;
        this.viewModel?.raise(up);
    };

    /** Where the passing train was last frame, so each is heard once. */
    private trainWas: number | undefined;

    /** A train going by the street is told of, once, as it comes near. */
    private hearTrains = () => {
        const train = this.street?.train;
        const now = this.current === this.hub && train?.run === 'running' ? train.offset : undefined;
        if (passBegins(this.trainWas, now)) this.events.emit('city.trainPassed', { from: -Math.sign(now!) });
        this.trainWas = now;
    };

    /** Ground coming up out of the water, told with the side it is on. */
    private hearGround = () => {
        if (this.current !== this.hub || !this.camera) return;
        for (const rose of this.hub?.rose?.() ?? []) {
            const { yaw } = bearing(this.camera.pose());
            const pan = riseBearing([this.avatar.at[0], this.avatar.at[2]], yaw, rose.at);
            this.events.emit('city.rose', {
                way: rose.way,
                distance: rose.distance,
                rise: rose.rise,
                pan
            });
        }
    };

    /** One frame of your own arms, and where that puts the deck's screen. */
    private moveArms = (delta: number) => {
        const camera = this.camera!;
        const pose = camera.pose();
        const { yaw, pitch } = bearing(pose);
        const view = this.viewModel?.update(delta, {
            eye: pose.position[1],
            width: this.canvas.clientWidth,
            height: this.canvas.clientHeight,
            walked: this.characterController.walked + this.avatar.walked,
            yaw,
            pitch,
            still: this.settings.reducedMotion,
            hidden: this.intro.playing || !!this.jump || !!this.warp?.emerging
        });
        this.firing = 0;
        if (view) {
            const [w, h] = [this.canvas.clientWidth, this.canvas.clientHeight];
            this.emitter = [(view.emitter[0] / w) * 100, (view.emitter[1] / h) * 100];
        }
        const at = view && ontoCorners(view.corners, ...DECK_SIZE);
        const power = view?.power ?? 'off';
        if (at === this.deckAt && power === this.deckPower) return;
        this.deckAt = at;
        this.deckPower = power;
        this.props.onWrist(at, power);
    };

    /** One frame of the way into the world, if on it: its tunnel round the head. */
    private emerge = (wall: number) => {
        const camera = this.camera!;
        const way = this.warp?.emerge(wall, camera.pose(), this.current!.fov ?? BASE_FOV);
        if (!way) return;
        camera.setFov(way.fov);
        if (way.arrived) this.materialise();
    };

    /** The head's pose this frame, from the pose the scene wants. */
    private headed = (rest: Pose, delta: number) => this.headLook.pose(rest, delta, this.current!.stature ?? STATURE);

    /** The eye and the drones look for you, unless the realm is safe or the world is flying apart. */
    private hunted = (delta: number, snapshot: WatcherSnapshot | undefined) => {
        const realm = this.current!;
        const view = this.view(this.camera!.fov);
        const apart = this.jump?.plan.portal && this.jump.elapsed > 0.25 && !this.jump.swapped;
        if (realm.safe || apart || this.warp?.emerging) this.huntRig?.rest(delta, view);
        else this.huntRig?.update(delta, { realm, hub: realm === this.hub, snapshot, view });
    };

    /** Labels and the visor, for what is shown: nothing while travelling. */
    private overlay = () => {
        const realm = this.current!;
        const travelling = !!this.jump || this.intro.playing || !!this.warp?.emerging;
        // nothing to click while on the way in to the hub
        const quiet = travelling || (this.characterController.standing && realm === this.hub);
        this.hud.label(this.view(realm.fov ?? BASE_FOV, true), {
            markers: quiet ? [] : (realm.markers?.() ?? [])
        });
        this.hud.regard({
            view: this.view(this.camera!.fov),
            held: travelling ? undefined : this.headLook.held(),
            sights: realm.sights?.(),
            looking: !travelling && this.camera!.lookedAway && (!this.characterController.standing || !!realm.safe),
            regard: (key, strength) => realm.regard?.(key, strength),
            aims: travelling || realm !== this.hub ? [] : (this.offered ?? []).map((word) => ({ word, at: WAY_AIMS[word], tones: this.tones[word] })),
            shots: travelling || realm !== this.hub ? [] : (this.street?.shot() ?? []),
            from: this.emitter,
            targets:
                travelling || realm !== this.hub
                    ? []
                    : (this.street?.targets() ?? []).map(({ pid, slot, at }) => ({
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
        const street = this.street;
        if (!street) return;
        street.spectate(wall);
    };

    /** The wrecked car hitting the ground: felt, if you are on it or near. */
    private landed = () => {
        const train = this.street?.train;
        const tilt = train?.run === 'wrecking' ? train.tilt : 0;
        const down = WRECK.angle - 1e-4;
        if (this.tilt < down && tilt >= down && this.characterController.standing) this.headLook.gesture('jolt');
        this.tilt = tilt;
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

    private get aspect() {
        const { clientWidth, clientHeight } = this.canvas;
        return clientWidth / clientHeight || 16 / 9;
    }

    /** What the camera sees (`exact`: the canvas's own shape, for placing things on it). */
    private view = (fov: number, exact = false) => ({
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
    private travel = (delta: number, intercepted: boolean) => {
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
