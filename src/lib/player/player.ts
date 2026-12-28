/**
 * The visitor's body, the one thing the world host asks about "you": the camera and who has
 * charge of it (`CameraController`), the head (`HeadLook`, `Parallax`), the feet
 * (`CharacterController`), and the arms, legs and wrist deck (`ViewModel`). It composes them and
 * owns their teardown.
 *
 * It holds no handle to the world, a trip or the arrival: it hears what happens over the bus (a
 * realm is shown, a trip sets off and lands, the cinematic begins and ends) and says what it does
 * (`city.step`, `city.moved`, `city.gave`, `camera.left`). The host says only what a frame is
 * (`PlayerFrame`) as it runs the player's phases (`update`).
 */
import type { SceneContext } from '@babylonjs/lite';
import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
import type { Announces, Listens } from '#lib/core/messaging/channels';
import type { Settings } from '#lib/core/runtime/settings';
import type { Pose } from '#lib/engine/cameras/director';
import { bearing } from '#lib/engine/cameras/head';
import type { WorldEvents } from '#lib/engine/messages';
import type { Realm } from '#lib/engine/scene/realm';
import { BASE_FOV } from '#lib/engine/scene/transition';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { CityEvents } from '#lib/visit/city';
import { onFallingCar } from '#lib/visit/street';
import { CameraController } from '#lib/player/camera/world';
import { ontoCorners, type ArmActName, type DeckPower } from '#lib/player/body';
import type { ViewModel } from '#lib/player/body/world';
import { BRACE, type DodgeMove } from '#lib/player/cinema';
import { CharacterController, type BodyMove, type Stand } from '#lib/player/feet';
import { EASE_OMEGA, EASE_OMEGA_REDUCED, HeadCues, HeadLook, Locator, Parallax, settle, type GestureName, type Pursuit } from '#lib/player/head';
import type { PlayerEvents } from './messages';
import { PlayerParts } from './parts';

/** Seconds after landing for pointer-parallax to fade back in. */
const PARALLAX_EASE_IN = 0.8;
/** The most the visor zooms: how many times narrower the lens gets. */
const MAX_ZOOM = 2.6;

/** The height of the eyes where a place does not say. */
const STATURE = 6;

/** The size of the page's element laid onto the deck's screen. */
const DECK_SIZE = [420, 300] as const;

/** Where the wrist deck's screen is on the view (a CSS transform), or nowhere; and if it is on. */
export type WristListener = (at: string | undefined, power: DeckPower) => void;

/** What the player says over the bus. */
type Says = Pick<CityEvents, 'city.step' | 'city.moved' | 'city.gave'> & PlayerEvents;

/** What the player hears: which realm is shown, and what the camera is let in for. */
type Hears = Pick<WorldEvents, 'world.shown' | 'world.travelling' | 'world.arrived' | 'world.cinema'>;

export type PlayerProps = {
    /** What the visitor asked of the page. */
    settings: Settings;
    /** The bus: what is said and heard. */
    events: Announces<Says> & Listens<Hears>;
    /** The bus the cues are heard on (the head and arms do what happens): none, none heard. */
    heard?: object;
    canvas: HTMLCanvasElement;
    /** How far the visitor has been carried (the city's avatar): the arms swing with it too. */
    avatar: { readonly walked: number };
    /** The deck's screen moved, or powered on or off. */
    onWrist: WristListener;
    parts?: PlayerParts;
};

/** What a frame is, to the player: what the world is doing just now, said by the host each frame. */
export type PlayerFrame = {
    /** Seconds on the wall's clock, and on the world's (slowed in the chase). */
    wall: number;
    delta: number;
    /** The Watcher has the visitor locked (the feet may not be sent anywhere). */
    locked?: boolean;
    /** Nothing of you is drawn: the arrival, a trip, the way into the world. */
    hidden?: boolean;
    /** The wrecked car as it comes down and slides back, while it does: the feet ride it. */
    car?: { tilt: number; slid: Parameters<typeof onFallingCar>[2] };
    /** What is behind you in the chase, while the street is built. */
    pursuit?: Pursuit;
};

export type PlayerPhase = 'camera' | 'rig' | 'lens' | 'eyes' | 'arms';

export class Player extends Lifecycle {
    private readonly parts: PlayerParts;
    readonly camera: CameraController;
    readonly head: HeadLook;
    readonly parallax: Parallax;
    readonly feet: CharacterController;
    private readonly locator: Locator;
    /** The arms, legs and deck: there once the scene is. */
    body: ViewModel | undefined;
    /** The realm shown, as it was last said. */
    private shown: { realm: Realm; hub: boolean } | undefined;
    /** What this frame is: set as each phase begins, read by the feet and the head. */
    private frame: PlayerFrame | undefined;
    /** Seconds the shown realm's own view has run since the visitor was last put down (it begins its drift from here). */
    rigTime = 0;
    /** Shots asked for this frame: more than one is a sweep. */
    private firing = 0;
    /** Held up, asked for before the body was built. */
    private reading = false;
    /** Where the deck's emitter is on the view, in percent. */
    emitter: [number, number] = [84, 102];
    private deckAt: string | undefined;
    private deckPower: DeckPower = 'off';

    constructor(private readonly props: PlayerProps) {
        super();
        const { settings, events } = props;
        this.parts = props.parts ?? new PlayerParts();
        this.locator = new Locator();
        this.feet = this.parts.feet({
            settings,
            world: {
                inHub: () => !!this.shown?.hub,
                rig: () => this.shown!.realm.rig(this.rigTime),
                onCar: (at) => {
                    const car = this.frame?.car;
                    return car ? onFallingCar(at, car.tilt, car.slid) : at;
                }
            },
            body: {
                step: () => events.emit('city.step', {}),
                home: () => (this.rigTime = 0),
                moved: (move, seconds, way) => this.moved(move, seconds, way),
                // looking down at your hands: they come up and turn over
                hands: () => void (settings.reducedMotion || this.act('wake')),
                // down hard from a move: a shudder
                landed: () => void (settings.reducedMotion || this.head.gesture('shake')),
                gave: () => events.emit('city.gave', {}),
                passed: (node, bound) => events.emit('player.passed', { node, bound })
            }
        });
        this.camera = this.own(
            this.parts.cameraController({
                parts: this.parts,
                stance: this.feet.stance,
                canvas: props.canvas,
                hooks: {
                    stand: () => void this.camera.machine.send({ type: 'stand', station: this.feet.wanted }),
                    left: (mode) => events.emit('camera.left', { mode })
                }
            })
        );
        this.head = this.parts.head({ settings, world: { locate: this.locator.locate, camera: this.camera } });
        this.parallax = new Parallax({ settings, feet: this.feet, world: { behind: () => this.frame?.pursuit } });
        if (props.heard) this.own(new HeadCues({ events: props.heard, cued: this }));
        this.hear();
        this.camera.machine.start();
    }

    /** What happens in the world that the body answers: a realm shown, a trip, the arrival. */
    private hear = () => {
        const { events } = this.props;
        this.listen(events, 'world.shown', (shown) => this.show(shown));
        // a trip sets off: the camera is in its hands, until it lands
        this.listen(events, 'world.travelling', () => this.camera.machine.go('jumping'));
        this.listen(events, 'world.arrived', () => {
            if (!this.camera.machine.is('jumping')) return;
            this.camera.machine.go('resting');
            this.home();
        });
        // the arrival takes the camera, and your arms are built in whole again once it is over
        this.listen(events, 'world.cinema', ({ playing }) => {
            if (!playing) {
                this.camera.machine.go('resting');
                this.home();
            } else {
                if (!this.camera.machine.is('cinematic')) this.camera.machine.go('cinematic');
                this.body?.reset();
            }
        });
    };

    /** A realm is shown: looked at as it says, with nothing yet faced or glanced at. */
    private show = (shown: { realm: Realm; hub: boolean }) => {
        this.shown = shown;
        this.locator.shown(shown.realm);
        this.camera.setRealm(shown.realm);
        this.head.clear();
    };

    /** The machines of the body and the state that holds each, for the admin map. */
    machines = () => [
        { under: '', machine: this.camera.machine },
        { under: 'camera:resting', machine: this.feet.stance },
        ...Object.values(this.feet.feet).map((feet) => ({ under: '', machine: feet.machine }))
    ];

    /** Put the body in `scene`: the camera at `initial`, looked at as the realm shown says; the arms and deck built. */
    enter = (scene: SceneContext, shaders: ShaderLibrary, initial: Pose) => {
        this.body = this.own(this.parts.viewModel({ scene, shaders }));
        this.body.raise(this.reading);
        this.camera.enter(scene, initial, this.shown?.realm ?? {});
    };

    /** Let go of the scene: the camera and the arms are gone, and the camera rests. */
    exit = () => {
        this.body = undefined;
        this.camera.exit();
    };

    /** The camera and the body are in a scene. */
    get ready() {
        return this.camera.ready;
    }

    /** The camera's pose now. */
    pose = (): Pose => this.camera.pose();

    // --- the head

    /** What the prompt is about now, so only a new thing takes the eyes ahead. */
    private facedWhat: string | undefined;

    /** The line at the prompt is about something (or nothing now): turn to it, or let go. */
    face = (facing: { what: string | undefined; strength: number }) => {
        // typing a way: the eyes are wanted ahead
        if (facing.what && facing.what !== this.facedWhat) this.parallax.release();
        this.facedWhat = facing.what;
        this.head.face(facing);
    };

    /** Do what was typed with the head. */
    gesture = (name: GestureName) => this.head.gesture(name);

    /** Turn to something for a few seconds, unasked: unless something is being typed. */
    glance = (what: string, seconds?: number) => this.head.glance(what, seconds);

    /** Turn the head by so much, as if dragged. */
    turn = (radians: number) => this.camera.turn(radians);

    // --- the arms and legs

    /** Do something with your arms. */
    act = (name: ArmActName) => this.body?.act(name);

    /** The wrist deck is to be held up, or let down. */
    raise = (up: boolean) => {
        this.reading = up;
        this.body?.raise(up);
    };

    /**
     * The deck arm fires, at `at` on the view (in the unit square) or straight ahead; several in
     * one frame (`pkill`) sweep the pack.
     */
    fire = (at?: [number, number], pulse = false) => {
        // a pulse is one blast, however many it takes
        if (pulse && this.firing) return;
        this.parallax.recoil();
        this.body?.act(this.firing++ ? 'spray' : 'recoil', at);
    };

    /** Something thrown at you cleared: the body goes over it or under it, the eyes with it. */
    dodge = (move: DodgeMove, seconds: number) => {
        this.feet.dodge(move, seconds);
        // a duck has no legs of its own: they slide; a jump is straight up, the legs kicking (`hop`)
        this.moved(move === 'duck' ? 'slide' : move === 'vault' ? 'hop' : move, seconds, 'dodge');
    };

    /** The look back at the mouth begins and lasts `seconds`: the eyes flinch, stare and wrench back with it. */
    lookBack = (seconds: number) => this.feet.lookBack(seconds);

    /** A shot begins, its charge taking `charging` seconds: the eyes brace with it, kick as it fires and settle. */
    aim = (charging: number) => this.feet.aim(charging / BRACE);

    private moved = (move: BodyMove, seconds?: number, way?: string) => {
        this.body?.move(move, seconds);
        this.props.events.emit('city.moved', { move, seconds, way });
    };

    // --- the feet

    /** Stand the visitor somewhere of the opening's, or (with nothing) let them go on into the hub. */
    stand = (station: Stand | undefined) => {
        if (!this.feet.ask(station)) return;
        this.camera.machine.send({ type: 'stand', station });
        this.home();
    };

    /** Halt the street's walker where it next steps (the first walk's stops): it is on again with `resume`. */
    halt = () => this.feet.halt();

    /** The street's walker on its way again, to where it was going. */
    resume = () => this.feet.resume();

    /** The realm's own clock begins again, and the viewer's orbit is forgotten. */
    home = () => {
        this.rigTime = 0;
        this.camera.resetOrbit();
    };

    /** Drop all that holds the camera and stand at the realm's start (the admin map's jumps). */
    reset = () => {
        this.camera.machine.stop();
        this.feet.reset();
        this.camera.machine.start();
    };

    // --- a frame

    /**
     * The player's part of a frame, a phase at a time: the host runs them where each belongs among
     * its own systems (`SYSTEMS`), for each reads what the ones before it left.
     */
    update = (phase: PlayerPhase, frame: PlayerFrame) => {
        this.frame = frame;
        switch (phase) {
            case 'camera':
                return this.camera.update(frame.wall);
            case 'rig':
                return this.steer(frame);
            case 'lens':
                return this.stretch(frame);
            case 'eyes':
                return this.lookFrom();
            case 'arms':
                return this.moveArms(frame);
        }
    };

    /** Where the camera goes: walking, or resting on the realm's own rig. */
    private steer = ({ wall, delta, locked }: PlayerFrame) => {
        const { camera, feet } = this;
        const realm = this.shown!.realm;
        this.rigTime += delta;
        const walked = feet.guide(camera.machine.send, delta, !!locked);
        // leaning into a run's turns (never under less motion)
        camera.setRoll(walked && !this.props.settings.reducedMotion ? feet.lean : 0);
        const stature = realm.stature ?? STATURE;
        if (walked) camera.setPose(this.head.pose(this.parallax.lookingBack(walked, wall), wall, stature), realm.safe ? 1 : 0);
        // ease the viewer's control (orbit + parallax) back in after landing so the view doesn't pop
        else camera.setPose(this.head.pose(realm.rig(this.rigTime), wall, stature), Math.min(1, this.rigTime / PARALLAX_EASE_IN));
    };

    /** At a run the lens widens, and kicks wider through the air (never under less motion); zoomed in, it narrows. */
    private stretch = ({ wall, delta }: PlayerFrame) => {
        const next = settle(this.zoomed.amount, this.zoomed.speed, this.zoomed.goal, delta, this.props.settings.reducedMotion ? EASE_OMEGA_REDUCED : EASE_OMEGA);
        this.zoomed = { ...this.zoomed, amount: Math.max(0, next.value), speed: next.speed };
        const fov = this.parallax.stretch(this.shown!.realm.fov ?? BASE_FOV, wall);
        this.camera.setFov(2 * Math.atan(Math.tan(fov / 2) / this.zoom));
    };

    /** How far the visor is zoomed in on what is looked at: 0 (not) to 1 (all the way), where it is going and where it is. */
    private zoomed = { goal: 0, amount: 0, speed: 0 };

    /** Zoom the visor in on what is being looked at, easing there (`level` 0 to 1; 0 lets go). */
    zoomTo = (level: number) => void (this.zoomed.goal = Math.max(0, Math.min(1, level)));

    /** How many times the view is zoomed (1: not), as the visor says. */
    get zoom() {
        return 1 + this.zoomed.amount * (MAX_ZOOM - 1);
    }

    /** Tell the realm where the eyes are. */
    private lookFrom = () => {
        const head = this.camera.head();
        this.shown!.realm.seenFrom?.(head.position, head.target);
    };

    /** One frame of your own arms, and where that puts the deck's screen. */
    private moveArms = ({ delta, hidden }: PlayerFrame) => {
        const { canvas, settings, avatar } = this.props;
        const pose = this.camera.pose();
        const { yaw, pitch } = bearing(pose);
        const view = this.body?.update(delta, {
            eye: pose.position[1],
            width: canvas.clientWidth,
            height: canvas.clientHeight,
            walked: this.feet.walked + avatar.walked,
            yaw,
            trunk: this.feet.trunk,
            pitch,
            still: settings.reducedMotion,
            hidden: !!hidden,
            hands: this.feet.hands
        });
        this.firing = 0;
        if (view) {
            const [w, h] = [canvas.clientWidth, canvas.clientHeight];
            this.emitter = [(view.emitter[0] / w) * 100, (view.emitter[1] / h) * 100];
        }
        const at = view && ontoCorners(view.corners, ...DECK_SIZE);
        const power = view?.power ?? 'off';
        if (at === this.deckAt && power === this.deckPower) return;
        this.deckAt = at;
        this.deckPower = power;
        this.props.onWrist(at, power);
    };
}
