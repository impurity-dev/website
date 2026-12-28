/**
 * The visitor's feet in the hub's world during the opening: where they are asked to stand (a
 * spot of the street, a station of the approach) and walking there along the way, at a walker's
 * pace, a rise and fall with each step; and, when let go, walking home into the harbour.
 *
 * A machine (`stance`: home, standing, returning), held by the camera's while it rests. Each
 * frame it is asked where the eyes are (`guide`); with nowhere to take them it says nothing,
 * and the realm's own view has them.
 */
import { Cinema, type DodgeMove, type Hand } from '#lib/player/cinema';
import { bearing, looking, stride, towards, turnBetween, type Gait } from '#lib/engine/cameras/head';
import { limitedTurn, MAX_TURN, Ramp, Spring, TURN_ACCEL } from '#lib/player/feet/chase';
import type { Pose } from '#lib/engine/cameras/director';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { State, StateMachine, type Handlers } from '#lib/core/machine/state-machine';
import { add3, sub3 } from '#lib/engine/voxels/shapes';
import { NavAgent, groundOf } from '#lib/kit/waypoints';
import { Gaze, lookGoal } from '#lib/player/head';
import { DUCK, STATIONS } from '#lib/visit/later/world';
import { EYES, SHORE_LAYOUT } from '#lib/visit/later';
import {
    fallingAt,
    fallingRoll,
    FALL_START,
    PART,
    plungeMove,
    isRun,
    LOOK_AT,
    LANDS,
    moveOn,
    type ChaseWay,
    wordOfRun,
    leadOf,
    LEAD,
    parkourAt,
    PARKOUR,
    stretchAt,
    stretchRates,
    ridingAt,
    HANDS,
    RUN_PACE,
    runEnds,
    standAt,
    STREET_EYES,
    STREET_LAYOUT,
    WRECK_WAY,
    type MoveKind,
    type Regard,
    type Stand as Wading
} from '#lib/visit/street';
import { ARCADE_GROUND, arcadeStandAt, isArcadeStand, OUTSIDE, type ArcadeStand } from './arcade-ground';
import type { Settings } from '#lib/core/runtime/settings';

/** What the body does as it goes: a move of a way of the chase, or falling off the edge. */
export type BodyMove = Exclude<MoveKind, 'run'> | 'fall' | 'hop';

/** A stand: a station of the approach, a stand of the street, or a spot in the arcade. */
export type Stand = number | Wading | ArcadeStand;

/** While the camera rests: following the realm's own view, standing somewhere, or coming home. */
export type Stance = 'home' | 'standing' | 'returning';

export type StanceInput =
    /** Stand at `station`, or (with none) go on into the hub. */
    | { type: 'stand'; station: Stand | undefined }
    /** One frame of walking. */
    | { type: 'glide'; delta: number; ducked: boolean };

/** Going to a place, the head comes round to it over the last of the way: from this far off (units), up to this much (0..1) of the way round. */
const APPROACH = { from: 36, most: 0.9 } as const;
/** How the head comes round while walking from stand to stand. */
const WADE = { speed: 80, turn: 3.5 } as const;
/**
 * How a run feels (plan 05, owner 2026-12-21: the first alley rundown, leg 3's `shotengai`/`arches`,
 * is the reference every other run is brought to): one table for every way and turn of the chase.
 * `lean` (owner, 2026-12-10: Mirror's Edge): radians of roll for each radian a second the view turns
 * (`k`) and for each radian the way turns ahead of you (`ahead`, where the eyes lead), at most `most`,
 * easing over `ease` seconds; `turn`: the head comes round hard and settles fast, as a runner's does
 * (`MAX_TURN`, its change held to `TURN_ACCEL`); `lead`: how far on the eyes go into a corner
 * (`LEAD`); `corner`: what the reference reaches at each of its corners, which every corner of every
 * way must reach too (`character-controller.test.ts` measures it): lean for each radian of the
 * corner (up to `most`), the share of the corner the head has turned as the feet reach it, and the
 * seconds the head takes to settle after.
 */
export const RUN_FEEL = {
    lean: { k: 0.06, ahead: 0.12, most: 0.12, ease: 0.15 },
    turn: { speed: 80, turn: MAX_TURN, settle: 0.35, accel: TURN_ACCEL },
    lead: LEAD,
    /** How far the eyes rise and fall with each stride at a run (a small step, damped), and how fast it is damped. */
    bob: { most: 0.12, settle: 0.12 },
    corner: { lean: 0.12, lead: 0.12, settle: 1.2 }
} as const;

/** Leaning into a turn on a run: `RUN_FEEL.lean`. */
export const LEAN = RUN_FEEL.lean;

/** Running a way of the chase: `RUN_FEEL.turn`. */
const RUNNING = RUN_FEEL.turn;
/** Walking: units a second, the length of a step, and how much the eyes rise with it. */
const PACE = 20;
const STRIDE = 6;
const BOB = 0.28;
/** Seconds of the feet's steps on a way of the chase (a run covers a stride in a few). */
const SLICE = 1 / 240;
/** Seconds the eyes take to come down and up again on landing from a move, and how far down. */
/** The height of a tread of a stair or a rung, and how far the eyes bob with each. */
const TREAD = 0.75;
const TREAD_BOB = 0.16;
const LANDING = { seconds: 0.7, down: 1.3 } as const;

/** How far the eyes are down, `t` seconds after landing: quickly down, then slowly up. */
export const landingDip = (t: number) => {
    if (!(t >= 0 && t < LANDING.seconds)) return 0;
    const k = t / LANDING.seconds;
    return -LANDING.down * Math.sin(Math.PI * Math.sqrt(k)) * (1 - k * 0.3);
};
/** The longest the walk home to the harbour takes, however far out you are (skipping, say). */
const HOMEWARD = 8;

/** Where the eyes are at a stand, and what they rest on. */
const standOf = (stand: Stand): Pose => {
    if (typeof stand === 'number') return STATIONS[stand];
    return isArcadeStand(stand) ? arcadeStandAt(stand) : standAt(stand);
};

/** The ground a stand is on: the street's waypoints, or the causeway's. */
type Ground = 'street' | 'shore' | 'arcade';

/**
 * Where a stand is on its ground (`kit/waypoints`): the waypoint to walk to, the ones to pass on
 * the way (a way of the chase is one of several between two ends), where it begins if you are not
 * there already, whether it is run, and the eyes over the feet.
 */
type Along = {
    ground: Ground;
    goal: string;
    via?: string[];
    from?: string;
    run?: boolean;
    eyes: number;
};

/** The causeway's places, by the number of the station of the approach. */
const STATION_IDS = ['buoy', 'hull', 'pylon', 'wheel'] as const;

/** The waypoint each stand is on: the street's for its spots, the causeway's for the approach's. */
const alongTo = (stand: Stand): Along => {
    // the run along the causeway (T7g): station to station at a run
    if (typeof stand === 'number') return { ground: 'shore', goal: STATION_IDS[stand], run: true, eyes: EYES };
    if (isArcadeStand(stand)) return { ground: 'arcade', goal: stand.slice('arcade:'.length), eyes: STREET_EYES };
    // a way of the chase: run from where its leg begins to where it ends, by its own middle
    if (isRun(stand)) {
        const { from, to } = runEnds(stand);
        return { ground: 'street', goal: to, via: [stand], from, run: true, eyes: STREET_EYES };
    }
    // falling never walks (the walker follows the fall): where the fall begins, near enough
    return { ground: 'street', goal: stand === 'falling' ? 'mouth' : stand, eyes: STREET_EYES };
};
const HOME: Along = { ground: 'shore', goal: 'harbour', eyes: EYES };

/** What the feet read of the world around them, live. */
type FeetWorld = {
    /** Whether the hub's world is the one shown (the feet only walk there). */
    inHub: () => boolean;
    /** The realm's own view, to walk home into. */
    rig: () => Pose;
    /** Where a point of the way up the wrecked car is now, carried as it comes down. */
    onCar: (at: Vec3Tuple) => Vec3Tuple;
};

/** What the feet make the body do as it goes (the player answers: arms, head, the buses). */
type FeetBody = {
    /** A foot came down. */
    step: () => void;
    /** Home again: the realm's own view and the viewer's control take over. */
    home: () => void;
    /** The body does something as it goes, taking so long: vaults, leaps, falls. */
    moved: (move: BodyMove, seconds?: number, way?: string) => void;
    /** On the way in: the moment you look down at your hands. */
    hands: () => void;
    /** Down from a move, on your feet: felt. */
    landed: () => void;
    /** What a move lands on gives way under it (the falling car's roof). */
    gave: () => void;
    /** The street's walker passed a stand, bound for another (the first walk keeps its marks by it). */
    passed: (node: string, bound: string | undefined) => void;
};

/** What the CharacterController needs of what is around it. */
export type CharacterControllerProps = {
    world: FeetWorld;
    body: FeetBody;
    /** What the visitor asked of the page. */
    settings: Settings;
};

export class CharacterController {
    /** Where they are standing; none = the hub's own view. */
    station: Stand | undefined;
    /** Where they have been asked to stand, which holds through a flight. */
    private requested: Stand | undefined;
    /** What the story has the head turned to, in the street. */
    directed: Regard | Vec3Tuple | undefined;
    /** How the head comes round to it, and lets go. */
    readonly gaze = new Gaze();
    /** The feet, one on each ground, and which of them is the one walking. */
    readonly feet: Record<Ground, NavAgent>;
    ground: Ground | undefined;
    /** The stand the feet were last sent to, so they are sent once. */
    sent: Stand | undefined;
    /** Whether the walk home has set off. */
    homing = false;
    /** The pose being walked toward, carried from frame to frame. */
    glide: Pose | undefined;
    /** What this frame's walking made of the eyes, if anything. */
    guided: Pose | undefined;
    /** Seconds into the ride in, while standing in the train as it brings you in. */
    riding = 0;
    /** Seconds into the fall, while falling off the edge past the shutter. */
    falling = 0;
    /** The move the body is in during the fall (`plungeMove`). */
    plunged: ReturnType<typeof plungeMove>;
    /** Which stretch of the way being run the feet are on. */
    private stretch = 0;
    /** Seconds since the feet came down from a move (the eyes dip and come up again). */
    private landed = Infinity;
    /** How far a move's look draws the eyes, ramped so a move's start or end never snaps them. */
    private readonly drawn = new Ramp();
    /** What the last move looked at, kept while its weight ramps back out. */
    private looked: Vec3Tuple | undefined;
    /** How far a move has lifted the eyes, carried through every change of move. */
    private readonly raised = new Spring({ settle: 0.2 });
    /** The feet's height last frame, and how fast they rise (a spring: stairs ease in and out). */
    private height = 0;
    private readonly climbing = new Spring({ settle: 0.25 });
    /** The run's stride in the eyes, damped. */
    private readonly bobbed = new Spring({ settle: RUN_FEEL.bob.settle });
    /** How fast the head turned last frame (radians a second), so its turning can only build. */
    private turned = 0;
    /** How fast the head tipped up or down last frame (radians a second): tipping builds and fades the same way. */
    private tipped = 0;
    /** How hard the feet are going now: at a run (on a way of the chase), and the move under way, if any. */
    rush: { running: boolean; move: MoveKind | undefined } = { running: false, move: undefined };
    /** How far the head leans into a run's turn now (radians of roll; + to the right). */
    lean = 0;
    /** The lean of the head's own turning, before the fall's rocking is added to it. */
    turnLean = 0;
    /** How far the way turns ahead of the feet on a run, radians (+: toward a rising yaw), where the eyes lead. */
    private ahead = 0;
    /** Which way the body faces as it runs (a yaw): the legs stay on it as the head turns away. */
    trunk = 0;
    /** A dodge under way (something thrown at you) is a cinematic: the eyes' part of it is read here. */
    private readonly cinema = new Cinema();
    /** How the head points and tilts through it now. */
    private dodgeShown = { pitch: 0, roll: 0, lens: 0 };

    /** The lens share the cinema under way asks of the lens (the shot's push in and kick out). */
    get lens() {
        return this.dodgeShown.lens;
    }

    readonly stance: StanceMachine;

    constructor(readonly props: CharacterControllerProps) {
        const speeds = { walk: PACE, run: RUN_PACE, ride: PACE };
        this.feet = {
            street: new NavAgent({
                ground: groundOf(STREET_LAYOUT, { id: 'street-feet', start: 'carriage', speeds })
            }),
            shore: new NavAgent({
                ground: groundOf(SHORE_LAYOUT, { id: 'shore-feet', start: 'buoy', speeds })
            }),
            arcade: new NavAgent({
                ground: groundOf(ARCADE_GROUND, { id: 'arcade-feet', start: OUTSIDE, speeds })
            })
        };
        this.stance = new StanceMachine({ body: this });
        // the street's walker tells the marks it goes by; the first walk (`visit/street/folk/walk.ts`) keeps them
        this.feet.street.onWaypoint(({ kind, node }) => {
            if (kind === 'passed') this.props.body.passed(node, this.feet.street.target);
        });
    }

    /** Whether the walker is to be halted where it next steps (so never from inside its own step). */
    private halting = false;

    /** Halt the street's walker, where it stands, and keep the eyes where they are; the walk is on again with `resume`. */
    halt = () => void (this.halting = true);

    /** The street's walker on its way again, to where it was bound. */
    resume = () => {
        this.halting = false;
        const feet = this.feet.street;
        const to = feet.bound;
        if (to && feet.target === undefined) feet.go(to, false);
    };

    /** How far the feet have walked, on all their grounds. */
    get walked() {
        return Object.values(this.feet).reduce((all, feet) => all + feet.walked, 0);
    }

    /** Where they have been asked to stand, if anywhere (it holds through a flight). */
    get wanted() {
        return this.requested;
    }

    /** Standing somewhere of the opening's, rather than following the hub's own view. */
    get standing() {
        return this.stance.is('standing');
    }

    /** Forget where they were and were asked to be, so the next stand is not walked to. */
    reset = () => {
        this.requested = this.station = this.directed = this.ground = this.sent = undefined;
        this.gaze.clear();
        this.glide = this.guided = undefined;
    };

    /** The pose of where they stand now, while standing. */
    stand = (): Pose | undefined => (this.stance.is('standing') && this.station !== undefined ? standOf(this.station) : undefined);

    /** Asked to stand somewhere (or nowhere). True if that is a change. */
    ask = (station: Stand | undefined) => {
        if (station === this.requested) return false;
        this.requested = station;
        return true;
    };

    /** Turn the head to something of the opening's (by name, or where it is); nothing lets it be. */
    direct = (look: Regard | Vec3Tuple | undefined) => (this.directed = look);

    /**
     * Walk for one frame, if there is somewhere to walk (`send` hands the glide to the machine
     * that holds the stance). The eyes, before the head turns them, or nothing.
     */
    guide = (send: (input: StanceInput) => void, delta: number, ducked: boolean) => {
        this.guided = undefined;
        send({ type: 'glide', delta, ducked });
        return this.guided;
    };

    /** Put the feet at a waypoint of a ground, with no walk. */
    putAt = (ground: Ground, waypoint: string) => {
        this.ground = ground;
        this.feet[ground].rate = 1;
        this.feet[ground].place(waypoint);
    };

    /**
     * Walk toward a place along the waypoints: the feet on the ground at a walking pace, a rise and
     * fall with each step, eyes ahead while going and on what the place is for once there. `stand`
     * is sent for once (none: the walk home, already on its way). True once there.
     */
    walkTo = (stand: Stand | undefined, { ground, goal, via, from, run, eyes: over }: Along, delta: number, there: (eyes: Vec3Tuple) => Pose, place?: Pose) => {
        const feet = this.feet[ground];
        if (stand !== undefined && stand !== this.sent) {
            // put on another ground (from the street to the water, say): you are where you are put
            if (this.ground !== ground) this.putAt(ground, from ?? goal);
            else if (from && feet.node !== from) this.putAt(ground, from);
            this.sent = stand;
            this.stretch = -1;
            feet.go(goal, run, via);
        }
        this.ground = ground;
        const reduced = this.props.settings.reducedMotion;
        if (this.halting && ground === 'street') {
            this.halting = false;
            feet.stop(true);
        }
        const word = typeof stand === 'string' && isRun(stand) ? wordOfRun(stand) : undefined;
        const [moving, before] = [feet.target !== undefined, feet.walked];
        if (word && moving) {
            // through a move the feet slow to its time, so the body goes over the thing as they do:
            // in slices, so the slowing starts where the move does, not a step past it
            const rates = stretchRates(word);
            for (let left = delta; left > 1e-9; left -= SLICE) {
                feet.rate = (rates[Math.max(0, this.stretch)] ?? 1) * (reduced ? 4 : 1);
                feet.step(Math.min(SLICE, left));
                this.moving(word, feet.at);
            }
        } else {
            if (stand !== undefined) feet.rate = reduced ? 4 : 1;
            feet.step(delta);
        }
        this.landed += delta;
        // up the wrecked car as it falls: the feet go with its floor
        const at = stand === `run:${WRECK_WAY}` ? this.props.world.onCar(feet.at) : feet.at;
        const steps = feet.walked / STRIDE;
        if (Math.floor(steps) !== Math.floor(before / STRIDE)) this.props.body.step();
        const parkour = word && moving && !reduced ? parkourAt(word, feet.at, Math.max(0, this.stretch)) : undefined;
        const dodge = this.dodging(delta);
        this.rush = { running: !!word && moving, move: parkour?.move?.kind ?? this.dodgeKind() };
        // up or down stairs and rungs: the eyes rise with each tread, easing in, never snapped
        const rise = (at[1] - this.height) / (delta || 1);
        this.height = at[1];
        const vertical = this.climbing.step(delta > 0 ? rise : 0, delta);
        const treading = moving && !reduced && (parkour?.move?.kind === 'climb' || (!parkour?.move && Math.abs(vertical) > 3));
        const step = treading
            ? Math.abs(Math.sin((feet.walked / TREAD) * Math.PI)) * TREAD_BOB
            : moving && !reduced && !parkour?.move
              ? Math.abs(Math.sin(steps * Math.PI)) * (word ? RUN_FEEL.bob.most : BOB)
              : 0;
        // at a run the stride is a small step, damped: never the walk's bob, never a jolt at each foot
        const bob = word && !reduced ? this.bobbed.step(step, delta) : step;
        const dip = reduced ? 0 : landingDip(this.landed);
        const lift = this.raised.step(reduced ? 0 : (parkour?.lift ?? 0) + dodge, delta);
        const eyes: Vec3Tuple = [at[0], at[1] + over + bob + lift + dip, at[2]];
        // on a run, toward a point a little way on along the way: into a corner before it comes
        const lead = word && moving && !reduced && this.cinema.move !== 'vault' ? leadOf(word, feet.at, Math.max(0, this.stretch)) : undefined;
        const toward = lead && Math.hypot(lead[0] - feet.at[0], lead[2] - feet.at[2]);
        const [dx, dz] = lead && toward && toward > 1 ? [(lead[0] - feet.at[0]) / toward, (lead[2] - feet.at[2]) / toward] : [Math.sin(feet.heading), Math.cos(feet.heading)];
        this.trunk = Math.atan2(dz, dx);
        this.ahead = lead ? turnBetween(Math.atan2(Math.cos(feet.heading), Math.sin(feet.heading)), Math.atan2(dz, dx)) : 0;
        // coming down, the head nods with the knees
        const ahead: Pose = {
            position: eyes,
            target: [eyes[0] + dx * 40, eyes[1] + 1.5 + dip * 6 + this.pitched() + this.dodgeShown.pitch, eyes[2] + dz * 40]
        };
        if (parkour?.look) this.looked = parkour.look;
        const drawn = this.drawn.step(parkour?.look ? parkour.weight : 0, delta);
        // going to a place, the head turns to it more and more as it nears, never all at once on arriving
        const near = place && !word && !reduced ? Math.max(0, Math.min(1, 1 - Math.hypot(at[0] - place.position[0], at[2] - place.position[2]) / APPROACH.from)) : 0;
        const leaning = near * near * (3 - 2 * near) * APPROACH.most;
        const wanted: Pose = moving ? (this.looked && drawn > 0 ? towards(ahead, this.looked, drawn) : leaning > 0 ? towards(ahead, place!.target, leaning) : ahead) : there(eyes);
        // on a way of the chase, and standing at its end (the intersection), the head turns as a runner's does
        this.follow({ ...wanted, position: eyes }, delta, word && !reduced ? RUNNING : WADE);
        return !moving;
    };

    /**
     * On a way of the chase: on coming to a new stretch of it, a move begun there is told (with
     * its time), and one just over lands you.
     */
    private moving = (word: ChaseWay, at: Vec3Tuple) => {
        const now = stretchAt(word, at, Math.max(0, this.stretch));
        if (now === this.stretch) return;
        const was = this.stretch < 0 ? undefined : moveOn(word, this.stretch);
        // every move begun since, even on a stretch passed over within one step
        const begun = (PARKOUR[word] ?? []).filter((m) => m.at > this.stretch && m.at <= now);
        this.stretch = now;
        if (was && moveOn(word, now) !== was && LANDS.has(was.kind)) {
            this.landed = 0;
            this.props.body.landed();
        }
        for (const move of begun) {
            this.props.body.moved(move.kind, move.seconds, word);
            if (move.breaks) this.props.body.gave();
        }
    };

    /** Something thrown cleared by a move: up over it, down under it, or low out of its way (nothing under reduced motion). */
    dodge = (kind: DodgeMove, seconds: number) => {
        if (!this.props.settings.reducedMotion) this.cinema.play(kind, seconds);
    };

    /** The shot is charged, fired and recoiled from: the eyes brace, kick and settle over `seconds` (nothing under reduced motion). */
    aim = (seconds: number) => {
        if (!this.props.settings.reducedMotion) this.cinema.play('aim', seconds);
    };

    /** The head is wrenched round to the mouth behind you: the eyes flinch, stare and wrench back over `seconds` (nothing under reduced motion). */
    lookBack = (seconds: number) => {
        if (!this.props.settings.reducedMotion) this.cinema.play('look', seconds);
    };

    /** What the rush's lens sees of a dodge under way: a hop is a vault, any way under it a slide. */
    private dodgeKind = () => {
        const on = this.cinema.move;
        return on === 'vault' ? 'vault' : on === 'slide' || on === 'duck' ? 'slide' : undefined;
    };

    /** Both hands as the dodge under way has them (none: the arms do what they were doing). */
    hands: { left: Hand; right: Hand } | undefined;

    /** How far the eyes are lifted (or dropped) by the dodge under way, `delta` seconds on. */
    private dodging = (delta: number) => {
        const frame = this.cinema.step(delta);
        this.hands = frame.hands ? { left: frame.left, right: frame.right } : undefined;
        this.dodgeShown = { pitch: frame.pitch, roll: frame.roll, lens: frame.lens };
        return frame.lift;
    };

    /** Going down stairs the head tips down, up them a little up: from how fast the feet rise. */
    private pitched = () => Math.max(-6, Math.min(2, this.climbing.value * 0.4));

    /** `to` with the head's turning allowed to build and fade only so fast, never to snap. */
    private eased = (from: Pose, to: Pose, delta: number): Pose => {
        if (!(delta > 0)) return to;
        const [a, b] = [bearing(from), bearing(to)];
        const rate = limitedTurn(this.turned, turnBetween(a.yaw, b.yaw) / delta, delta);
        this.turned = rate;
        this.tipped = limitedTurn(this.tipped, (b.pitch - a.pitch) / delta, delta);
        return looking(to.position, a.yaw + rate * delta, a.pitch + this.tipped * delta, b.reach);
    };

    /** The eyes are where the feet put them; only the head comes round, never faster than a head does. */
    follow = (wanted: Pose, delta: number, gait: Gait = WADE) => {
        const from = this.glide ?? wanted;
        const moved = sub3(wanted.position, from.position);
        const carried: Pose = { position: wanted.position, target: add3(from.target, moved) };
        const strode = stride(carried, wanted, delta, gait);
        this.glide = this.eased(carried, strode, delta);
        // on a run, the head leans into the turn (yaw falling: turning right, a lean to the right)
        const turning = delta > 0 ? turnBetween(bearing(from).yaw, bearing(this.glide).yaw) / delta : 0;
        const want = gait === RUNNING ? Math.max(-LEAN.most, Math.min(LEAN.most, -turning * LEAN.k - this.ahead * LEAN.ahead)) : 0;
        this.turnLean += (want - this.turnLean) * (1 - Math.exp(-delta / LEAN.ease));
        this.lean = this.turnLean + this.dodgeShown.roll;
        this.guided = this.glide;
    };
}

type StanceProps = { body: CharacterController };

/** At home in the harbour, where the realm's own view has the eyes. */
class StanceHomeState extends State<Stance, StanceInput> {
    readonly to = ['standing'] as const;
    override on: Handlers<Stance, StanceInput>;
    private readonly body: CharacterController;

    constructor(props: StanceProps) {
        super();
        const { body } = props;
        this.body = body;
        this.on = {
            stand: ({ station }) => {
                body.station = station;
                if (station === 'carriage') body.riding = 0;
                if (station === 'falling') [body.falling, body.plunged] = [0, undefined];
                return station === undefined ? undefined : 'standing';
            }
        };
    }

    override enter(from: Stance | undefined) {
        const { body } = this;
        if (!from) return;
        body.glide = undefined;
        body.props.body.home();
    }
}

/** Standing where the opening put them, walking there. */
class StanceStandingState extends State<Stance, StanceInput> {
    readonly to = ['returning'] as const;
    override on: Handlers<Stance, StanceInput>;
    private readonly body: CharacterController;

    constructor(props: StanceProps) {
        super();
        const { body } = props;
        this.body = body;
        this.on = {
            stand: ({ station }) => {
                if (station === 'carriage' && body.station !== 'carriage') body.riding = 0;
                if (station === 'falling' && body.station !== 'falling') [body.falling, body.plunged] = [0, undefined];
                body.station = station;
                return station === undefined ? 'returning' : undefined;
            },
            // ducking while it looks
            glide: ({ delta, ducked }) => {
                if (!body.props.world.inHub()) return;
                // on the train coming in: the eyes go where it carries them, and the feet are
                // at its door on the way, for when you step off
                if (body.station === 'carriage') {
                    const before = body.riding;
                    body.riding += delta;
                    if (before < HANDS.at && body.riding >= HANDS.at) body.props.body.hands();
                    if (body.sent !== 'carriage') body.putAt('street', 'carriage');
                    body.sent = 'carriage';
                    body.follow(ridingAt(body.riding), delta);
                    return;
                }
                // off the edge: the eyes go where the fall takes them
                if (body.station === 'falling') {
                    body.falling += delta;
                    // the body does what the part of the fall asks: runs, climbs, leaps, falls
                    const move = plungeMove(body.falling);
                    if (move !== body.plunged) {
                        body.plunged = move;
                        if (move) body.props.body.moved(move, move === 'leap' ? PART.jump : undefined);
                    }
                    body.sent = undefined;
                    body.ground = undefined;
                    const reduced = body.props.settings.reducedMotion;
                    // its start a run down the alley, turning as every run does (`RUN_FEEL`)
                    body.follow(fallingAt(body.falling), delta, reduced || body.falling >= FALL_START ? undefined : RUNNING);
                    // and rocking on the edge
                    body.lean = reduced ? 0 : body.turnLean + fallingRoll(body.falling);
                    return;
                }
                const stand = standOf(body.station!);
                const along = alongTo(body.station!);
                // in and out of the arcade is on foot, through its door
                if (body.ground === 'arcade' && along.ground === 'street') {
                    const inside = body.feet.arcade;
                    if (inside.node !== OUTSIDE || inside.target !== undefined) {
                        const out: Along = {
                            ground: 'arcade',
                            goal: OUTSIDE,
                            eyes: STREET_EYES
                        };
                        body.walkTo(`arcade:${OUTSIDE}` as Stand, out, delta, () => body.glide!);
                        return;
                    }
                    body.putAt('street', 'door');
                }
                if (body.ground === 'street' && along.ground === 'arcade') {
                    const outside = body.feet.street;
                    if (outside.node !== 'door' || outside.target !== undefined) {
                        const to: Along = {
                            ground: 'street',
                            goal: 'door',
                            eyes: STREET_EYES
                        };
                        body.walkTo('door', to, delta, () => body.glide!);
                        return;
                    }
                    body.putAt('arcade', OUTSIDE);
                }
                body.walkTo(
                    body.station!,
                    along,
                    delta,
                    (eyes) => {
                        const low: Pose = {
                            position: add3(eyes, [0, ducked && body.station ? -DUCK : 0, 0]),
                            target: stand.target
                        };
                        // straight to it, eased in and out by the angle, never snapped (`Gaze`)
                        const to = body.directed && (typeof body.directed === 'string' ? LOOK_AT[body.directed] : body.directed);
                        const goal = to ? lookGoal(low, to, typeof body.directed === 'string') : low;
                        return body.gaze.step({ delta, goal, ahead: low, engaged: !!to, reduced: body.props.settings.reducedMotion });
                    },
                    stand
                );
            }
        };
    }

    // on coming to the way, wherever you were put
    override enter() {
        const { body } = this;
        body.glide = undefined;
        body.sent = undefined;
        body.ground = undefined;
    }

    override exit(to: Stance | undefined) {
        const { body } = this;
        if (to === undefined) body.glide = undefined;
    }
}

/** Let go: walking home along the causeway. */
class StanceReturningState extends State<Stance, StanceInput> {
    readonly to = ['standing', 'home'] as const;
    override on: Handlers<Stance, StanceInput>;
    private readonly body: CharacterController;

    constructor(props: StanceProps) {
        super();
        const { body } = props;
        this.body = body;
        this.on = {
            stand: ({ station }) => {
                body.station = station;
                return station === undefined ? undefined : 'standing';
            },
            // on along the way into the harbour, where the city's own view takes over
            glide: ({ delta }) => {
                if (!body.props.world.inHub()) return;
                if (!body.glide || !body.ground) return 'home';
                // only the causeway leads home: the street is shut in
                if (body.ground !== 'shore') return 'home';
                const feet = body.feet.shore;
                if (!body.homing) {
                    body.homing = true;
                    // as fast as it takes to be home in time, worked out once, then held
                    const told = feet.go(HOME.goal);
                    feet.rate = (told.ok ? Math.max(1, told.seconds / HOMEWARD) : 1) * (body.props.settings.reducedMotion ? 4 : 1);
                }
                const arrived = body.walkTo(undefined, HOME, delta, () => body.props.world.rig());
                if (arrived) return 'home';
            }
        };
    }

    override enter() {
        const { body } = this;
        body.homing = false;
    }

    override exit(to: Stance | undefined) {
        const { body } = this;
        if (to === undefined) body.glide = undefined;
    }
}

/** Where the visitor stands while the camera rests: home, standing, returning. */
export class StanceMachine extends StateMachine<Stance, StanceInput> {
    constructor(props: StanceProps) {
        super({
            id: 'stance',
            initial: 'home',
            states: { home: new StanceHomeState(props), standing: new StanceStandingState(props), returning: new StanceReturningState(props) }
        });
    }
}
