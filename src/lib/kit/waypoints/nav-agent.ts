/**
 * A walker on a waypoint mesh: it holds where it is, the way it is going and how far along it is;
 * a machine says whether it is standing at a waypoint, going along a hop or halted part way
 * along one. Telling it a place starts it off (`go`); it stops where it is when told; it arrives
 * when the way is done. Nothing here draws or reads the keyboard: whatever place it is in draws
 * it, and the shell tells it. The city's visitor, the street's, the arcade's and the chase's are
 * all one of these, on a mesh of their own (`table.ts`).
 */
import { State, StateMachine, type Handlers, type Part } from '#lib/core/machine/state-machine';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { lengthOfLeg, pointAt, remaining, secondsFor, turnedAbout, upTo, type Leg, type Speeds } from './waypoint-legs';
import type { NavMesh } from './nav-mesh';

/**
 * Where it is, on the mesh: standing at a waypoint, going along a hop from one to the next, or
 * halted part of the way along one. The machine's state is the place; what moves it is an event
 * (set off, pass a waypoint, arrive, halt, be put somewhere).
 */
type Spot = `at:${string}` | `along:${string}>${string}` | `halted:${string}>${string}`;

type Input =
    /** Set off (or turn about on the way) into a hop, from a waypoint, a hop or a halt. */
    | { type: 'set-off'; into: Spot }
    /** Passed a waypoint on the way: on along the next hop. */
    | { type: 'pass'; into: Spot }
    /** Stopped part of the way along a hop. */
    | { type: 'halt'; into: Spot }
    /** Reached the waypoint the journey was for. */
    | { type: 'arrive'; at: string }
    /** Carried to a waypoint, with no walk. */
    | { type: 'place'; at: string }
    /** The gait changes with the leg it is on (the hop's own machine takes these). */
    | GaitInput;

/** How it goes along a hop: on its feet, or carried. */
type Gait = 'walking' | 'riding';
type GaitInput = { type: 'ride' } | { type: 'walk' };

/** Something that happened at a waypoint, for whatever listens (the city's events, the sound). */
export type Passage = { kind: 'departed' | 'passed' | 'arrived' | 'placed'; node: string };

/** What it is called while idle, walking or riding: what is drawn by. */
export type Stance = 'idle' | 'walking' | 'riding';

export type Told = { ok: true; seconds: number; to: string } | { ok: false; error: string };

/** Distance between footfalls, walking and running. */
const STRIDE = { walk: 5.5, run: 8 } as const;

/** One hop of a journey, or the part of one still to go (or already gone). */
type Segment = { from: string; to: string; legs: Leg[]; length: number };
const segment = (from: string, to: string, legs: Leg[]): Segment => ({
    from,
    to,
    legs,
    length: legs.reduce((n, leg) => n + lengthOfLeg(leg), 0)
});
const turned = (s: Segment): Segment => segment(s.to, s.from, turnedAbout(s.legs));

const at = (id: string): Spot => `at:${id}`;
const along = (from: string, to: string): Spot => `along:${from}>${to}`;
const halted = (from: string, to: string): Spot => `halted:${from}>${to}`;

/** What a traveller needs to know of the place it is in. */
export type Ground = {
    /** Its name, for the machine's path (`avatar`, `street`...). */
    id: string;
    navMesh: NavMesh;
    /** Where the feet stand at a waypoint, and what the eyes rest on there. */
    waypoint: (id: string) => { at: Vec3Tuple; look: Vec3Tuple };
    /** The waypoint a word names, if one. */
    find: (word: string) => string | undefined;
    /** What a waypoint is called to the visitor, for what is said of it. */
    called?: (id: string) => string;
    start: string;
    speeds: Speeds;
};

const common = { place: (e: { at: string }) => at(e.at) };

type WalkerAtStateProps = { id: string; navMesh: NavMesh };

/** Standing at a waypoint: it may set off along any hop from it. */
class WalkerAtState extends State<Spot, Input> {
    readonly to: readonly Spot[];
    override on: Handlers<Spot, Input> = { ...common, 'set-off': (e) => e.into };

    constructor(props: WalkerAtStateProps) {
        super();
        const { id, navMesh } = props;
        this.to = [...navMesh.waypoints.map(at), ...navMesh.neighbours(id).map((n) => along(id, n))];
    }
}

type WalkerAlongStateProps = { from: string; to: string; navMesh: NavMesh; gait: GaitMachine };

/** Going along a hop; the gait runs inside it. */
class WalkerAlongState extends State<Spot, Input> {
    readonly to: readonly Spot[];
    override readonly child: Part;
    override on: Handlers<Spot, Input> = { ...common, 'set-off': (e) => e.into, pass: (e) => e.into, halt: (e) => e.into, arrive: (e) => at(e.at) };

    constructor(props: WalkerAlongStateProps) {
        super();
        const { from, to, navMesh, gait } = props;
        this.child = gait;
        this.to = [...navMesh.waypoints.map(at), along(from, to), halted(from, to), ...navMesh.neighbours(to).map((c) => along(to, c))];
    }
}

type WalkerHaltedStateProps = { from: string; to: string; navMesh: NavMesh };

/** Stopped part of the way along a hop: on again, or back. */
class WalkerHaltedState extends State<Spot, Input> {
    readonly to: readonly Spot[];
    override on: Handlers<Spot, Input> = { ...common, 'set-off': (e) => e.into };

    constructor(props: WalkerHaltedStateProps) {
        super();
        const { from, to, navMesh } = props;
        this.to = [...navMesh.waypoints.map(at), along(from, to), along(to, from)];
    }
}

type WalkerMachineProps = { id: string; navMesh: NavMesh; gait: GaitMachine; start: string };

/** The machine of the mesh: a state for each waypoint and each hop (and a halt on it). */
class WalkerMachine extends StateMachine<Spot, Input> {
    constructor(props: WalkerMachineProps) {
        const { id, navMesh, gait, start } = props;
        const states: Record<string, State<Spot, Input>> = {};
        for (const waypoint of navMesh.waypoints) {
            states[at(waypoint)] = new WalkerAtState({ id: waypoint, navMesh });
            for (const n of navMesh.neighbours(waypoint)) {
                states[along(waypoint, n)] = new WalkerAlongState({ from: waypoint, to: n, navMesh, gait });
                states[halted(waypoint, n)] = new WalkerHaltedState({ from: waypoint, to: n, navMesh });
            }
        }
        super({ id, initial: at(start), states: states as Record<Spot, State<Spot, Input>> });
    }
}

const aim = (from: Vec3Tuple, point: Vec3Tuple) => Math.atan2(point[0] - from[0], point[2] - from[2]);

class GaitWalkingState extends State<Gait, GaitInput> {
    readonly to = ['riding'] as const;
    override on = { ride: () => 'riding' as const };
}

/** A ride cannot be left half way: it carries on to its end. */
class GaitRidingState extends State<Gait, GaitInput> {
    readonly to = ['walking'] as const;
    override on = { walk: () => 'walking' as const };
}

/** Inside every `along:` state of a walker: on its feet, or carried. */
export class GaitMachine extends StateMachine<Gait, GaitInput> {
    constructor() {
        super({ id: 'gait', initial: 'walking', states: { walking: new GaitWalkingState(), riding: new GaitRidingState() } });
    }
}

export type NavAgentProps = {
    ground: Ground;
};

/** A walker on a ground's waypoint mesh (see the top of this file). */
export class NavAgent {
    readonly machine: WalkerMachine;
    private readonly gait = new GaitMachine();
    private readonly navMesh: NavMesh;
    private readonly speeds: Speeds;
    private readonly start: string;

    private here: Vec3Tuple;
    private facing: number;
    private standingAt: string | undefined;
    /** The journey: its hops in turn, the legs of them all, and how far along each ends. */
    private journey: Segment[] = [];
    private legs: Leg[] = [];
    private ends: number[] = [];
    private part = 0;
    private travelled = 0;
    private total = 0;
    private goal: string | undefined;
    private runs = false;
    /** How much faster than its usual pace it goes (hurrying home, reduced motion). */
    rate = 1;
    /** How far it has walked on its feet in all, for the steps and the bob of the eyes. */
    private feet = 0;
    /** Where it was going, if it stopped between waypoints. */
    private stranded: { to: string } | undefined;
    /** Phase of the walk cycle, in radians. */
    private cycle = 0;
    private sinceStep = 0;
    /** The last waypoint passed or stood at: where it is put back if it is knocked back. */
    private lastSafe: string;
    /** Something has it frozen where it is, on its way or not. */
    private frozen = false;
    private readonly arrivals = new Set<(node: string) => void>();
    private readonly steps = new Set<() => void>();
    private readonly watchers = new Set<(at: Passage) => void>();

    private readonly ground: Ground;

    constructor(props: NavAgentProps) {
        const { ground } = props;
        this.ground = ground;
        const { navMesh, speeds, start } = ground;
        [this.navMesh, this.speeds, this.start] = [navMesh, speeds, start];
        this.machine = new WalkerMachine({ id: ground.id, navMesh, gait: this.gait, start });
        this.machine.start();
        this.standingAt = start;
        this.lastSafe = start;
        this.here = [...ground.waypoint(start).at];
        this.facing = aim(this.here, ground.waypoint(start).look);
    }

    get at() {
        return this.here;
    }
    get heading() {
        return this.facing;
    }
    /** The last waypoint it passed or stood at. */
    get safe() {
        return this.lastSafe;
    }
    /** Where it is going, or was going when it stopped. */
    get bound() {
        return this.goal ?? this.stranded?.to;
    }
    get held() {
        return this.frozen;
    }
    /** The waypoint it is standing at, or nothing while it is on its way. */
    get node() {
        return this.standingAt;
    }
    get target() {
        return this.goal;
    }
    get state(): Stance {
        return this.machine.state.startsWith('along:') ? this.gait.state : 'idle';
    }
    get phase() {
        return this.cycle;
    }
    get running() {
        return this.runs;
    }
    /** How fast it is going, 0 (standing) to 1 (running). */
    get pace() {
        if (this.state === 'idle' || this.frozen) return 0;
        return this.state === 'riding' ? 0.3 : this.runs ? 1 : 0.55;
    }
    /** How far it has walked on its feet, in all. */
    get walked() {
        return this.feet;
    }

    /** Freeze it where it is, or let it go on. */
    hold = (on: boolean) => void (this.frozen = on);

    /** Change pace on the way. */
    setRunning = (run: boolean) => void (this.runs = run);

    /** Turn toward a point. */
    face = (point: Vec3Tuple) => {
        this.facing = aim(this.here, point);
    };

    private nameOf = (id: string) => this.ground.called?.(id) ?? id;

    private announce = (kind: Passage['kind'], place: string) => {
        for (const run of this.watchers) run({ kind, node: place });
    };

    /** Lay a journey out: its hops, where each ends along the whole. */
    private lay = (hops: Segment[]) => {
        this.journey = hops;
        this.legs = hops.flatMap((h) => h.legs);
        let run = 0;
        this.ends = hops.map((h) => (run += h.length));
        this.total = run;
        this.travelled = 0;
        this.part = 0;
    };

    private arrive = () => {
        const done = this.goal!;
        this.standingAt = done;
        this.lastSafe = done;
        this.stranded = undefined;
        this.here = [...this.ground.waypoint(done).at];
        this.legs = [];
        this.journey = [];
        this.goal = undefined;
        this.machine.send({ type: 'arrive', at: done });
        // it stops where it is, looking at what the place is for
        this.face(this.ground.waypoint(done).look);
        this.announce('arrived', done);
        for (const run of this.arrivals) run(done);
    };

    /** The hops of a way from one waypoint to another, if there is one. */
    private hopsBetween = (from: string, to: string): Segment[] | undefined => {
        const path = this.navMesh.itinerary(from, to);
        return path && this.navMesh.hopsAlong(path).map((h) => segment(h.from, h.to, h.legs));
    };

    /**
     * Set off for a waypoint, by name or id. `via` names waypoints to pass on the way, in order,
     * for when one of several ways between two places is the one wanted.
     */
    go = (where: string, run = false, via: readonly string[] = []): Told => {
        const goal = this.ground.find(where);
        if (!goal) return { ok: false, error: `no place called '${where}'` };
        if (this.state === 'riding') return { ok: false, error: 'wait: you are on a ride' };
        if (this.standingAt === goal) return { ok: false, error: `you are already at ${this.nameOf(goal)}` };
        const { journey, part, travelled, ends } = this;
        let way: Segment[] | undefined;
        const between = !this.standingAt && journey.length;
        if (this.standingAt) {
            const stops = [this.standingAt, ...via, goal];
            const hops = stops.slice(1).map((to, i) => this.hopsBetween(stops[i], to));
            way = hops.every((h) => h) ? hops.flatMap((h) => h!) : undefined;
        } else if (between) {
            // on to where it was going, or back to where it came from, whichever is shorter
            const [first, last] = [journey[0].from, journey[journey.length - 1].to];
            const gone = journey.slice(0, part + 1).map((h, i) => {
                const within = i === part ? travelled - (ends[i - 1] ?? 0) : h.length;
                return within >= h.length ? h : segment(h.from, h.to, upTo(h.legs, within));
            });
            const ahead = journey.slice(part).map((h, i) => {
                if (i) return h;
                const within = travelled - (ends[part - 1] ?? 0);
                return segment(h.from, h.to, remaining(h.legs, within));
            });
            const [forward, back] = [this.hopsBetween(last, goal), this.hopsBetween(first, goal)];
            const options = [forward ? [...ahead, ...forward] : undefined, back ? [...gone.map(turned).reverse(), ...back] : undefined].filter((hops): hops is Segment[] => !!hops);
            way = options.sort((a, b) => a.reduce((n, h) => n + h.length, 0) - b.reduce((n, h) => n + h.length, 0))[0];
        }
        if (!way) return { ok: false, error: `there is no way to ${this.nameOf(goal)} on foot yet` };
        const departing = this.standingAt;
        this.lay(way);
        this.goal = goal;
        this.runs = run;
        this.standingAt = undefined;
        this.stranded = undefined;
        this.machine.send({ type: 'set-off', into: along(way[0].from, way[0].to) });
        if (departing) this.announce('departed', departing);
        return { ok: true, seconds: secondsFor(this.legs, this.speeds, run), to: goal };
    };

    /** Stop where it is, if it is on the ground; a ride goes on to its end. */
    stop = (facingOn = false): boolean => {
        if (this.state !== 'walking' || !this.goal) return false;
        const next = this.ground.waypoint(this.goal);
        this.stranded = { to: this.goal };
        this.goal = undefined;
        const hop = this.journey[this.part];
        this.machine.send({ type: 'halt', into: halted(hop.from, hop.to) });
        this.standingAt = undefined;
        // something on the way is being watched: keep looking at it, not up at where you were bound
        if (!facingOn) this.face(next.look);
        return true;
    };

    /** Put it at a waypoint with no walk (carried there); `tell` is false for a new visit's start. */
    place = (id: string, tell = true) => {
        this.standingAt = id;
        this.lastSafe = id;
        this.frozen = false;
        this.here = [...this.ground.waypoint(id).at];
        this.legs = [];
        this.journey = [];
        this.goal = undefined;
        this.stranded = undefined;
        this.machine.send({ type: 'place', at: id });
        this.face(this.ground.waypoint(id).look);
        if (tell) this.announce('placed', id);
    };

    /** Back to where a visit begins. */
    reset = () => this.place(this.start, false);

    step = (dt: number) => {
        if (!this.goal || this.frozen) return;
        const riding = this.state === 'riding';
        const { speeds } = this;
        const speed = (riding ? speeds.ride : this.runs ? speeds.run : speeds.walk) * this.rate;
        this.travelled += speed * dt;
        if (!riding) this.feet += speed * dt;
        const where = pointAt(this.legs, this.travelled);
        const moved = Math.hypot(where.at[0] - this.here[0], where.at[2] - this.here[2]);
        this.here = where.at;
        // on past a waypoint: the next hop of the journey
        while (this.part < this.journey.length - 1 && this.travelled >= this.ends[this.part]) {
            const passed = this.journey[this.part].to;
            this.part++;
            this.lastSafe = passed;
            const hop = this.journey[this.part];
            this.machine.send({ type: 'pass', into: along(hop.from, hop.to) });
            this.announce('passed', passed);
        }
        // it turns to face the way it goes, not all at once
        if (moved > 0.001) {
            let turn = where.heading - this.facing;
            while (turn > Math.PI) turn -= Math.PI * 2;
            while (turn < -Math.PI) turn += Math.PI * 2;
            this.facing += turn * Math.min(1, dt * 9);
        }
        // the gait follows the leg it is on
        if (where.kind === 'ride') this.machine.send({ type: 'ride' });
        else if (riding) this.machine.send({ type: 'walk' });
        this.cycle += (speed * dt) / (this.runs ? 2.2 : 1.7);
        if (where.kind !== 'ride') {
            this.sinceStep += speed * dt;
            const stride = this.runs ? STRIDE.run : STRIDE.walk;
            if (this.sinceStep >= stride) {
                this.sinceStep -= stride;
                for (const run of this.steps) run();
            }
        }
        if (where.done || this.travelled >= this.total) this.arrive();
    };

    /** Told of every waypoint it sets off from, passes or reaches. Returns what stops listening. */
    onWaypoint = (run: (at: Passage) => void) => {
        this.watchers.add(run);
        return () => void this.watchers.delete(run);
    };
    /** Told whenever it reaches a waypoint. Returns what stops listening. */
    onArrive = (run: (node: string) => void) => {
        this.arrivals.add(run);
        return () => void this.arrivals.delete(run);
    };
    /** Told at each footfall. */
    onStep = (run: () => void) => {
        this.steps.add(run);
        return () => void this.steps.delete(run);
    };
}
