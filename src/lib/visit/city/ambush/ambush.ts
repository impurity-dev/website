/**
 * What can happen to you on the way. Walking toward an open stretch, you may find it watched:
 *
 *   quiet → near → challenged → stumbling → passing → quiet
 *
 * The eye goes its round over the stretch (looking, then away): moving inside it while it looks
 * raises a typed challenge; standing still is always safe, so you can `stop` and wait. A drone
 * dives the moment you are inside. Failing costs signal and either throws you back to the last
 * landmark (the eye) or leaves you reeling a moment (a drone); nothing is ever shut by it.
 *
 * Nothing here moves or draws anyone: it is told where the visitor is, and asks its host.
 */
import { UNSEEDED, type Draws } from '#lib/core/data/rng';
import { State, StateMachine, type Handlers } from '#lib/core/machine/state-machine';
import { exposure } from '#lib/visit/city/metropolis/index';
import { Sweep, SWEEP, type Sight, type Timing } from '#lib/kit/stealth';
import type { Ambush as Challenge } from '#lib/kit/watcher';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { zones as theZones, type Hunter, type Zone } from './zones';
import { Settings } from '#lib/core/runtime/settings';
import { withDefaults, type Resolved } from '#lib/core/lifecycle/props';

/** How far short of a watched stretch it is noticed. */
export const APPROACH = 34;
/** How far past that again you must be before the same stretch can be watched afresh. */
const AWAY = 6;
/*
 * How hard the walk is. Was (shared with `cd` trips): chance 0.35, sure every 4th, never twice
 * running, eye clear for 4.5 s, answer time and drone dive warning 1x the phrase's time.
 */
/** Chance that a stretch is watched, after the first of each hunter (always met). */
export const CHANCE = 0.6;
/** A stretch is always watched if the previous `GUARANTEE_EVERY - 1` were not. */
export const GUARANTEE_EVERY = 3;
/** The eye's round on the walk: the clear spell cut by a third (was 4.5 s). */
export const WALK_SWEEP: Timing = { ...SWEEP, clear: 3 };
/** Share of the usual time to type the answer, and the drone's dive warning (was 1). */
export const WINDOW = 2 / 3;

/** Whether the stretch after `since` unwatched ones is watched; undefined is the first of its hunter. */
const watched = (since: number | undefined, random: () => number) => since === undefined || since >= GUARANTEE_EVERY - 1 || random() < CHANCE;

/** Seconds of reeling after a drone has had you. */
export const STUMBLE = 1.6;
/** Seconds without moving before you count as standing still. */
const SETTLED = 0.25;

export const DRONE_PHRASES: readonly string[] = ['jam sensor', 'cut feed', 'blind iris', 'drop packets', 'null route'];
const EYE_PHRASES: readonly string[] = ['go dark', 'mask --signature', 'spoof --mac', 'scrub logs', 'sever uplink', 'hide pid', 'salt hash'];

export const LINES = {
    eyeFirst: [
        "[VESPER] Hold up. The eye is working that open stretch ahead. 'stop' short of it, and go when it looks away.",
        "[VESPER] If it catches you moving, type exactly what it throws at you. 'ghost' if you'd rather not be hunted."
    ],
    eye: ['[VESPER] Open stretch ahead, and it is watching.'],
    droneFirst: ['[ORIN] Something circling ahead. When it dives, type what it shows you, before it hits.', "[ORIN] Where there's something to get behind, 'hide' does it too."],
    drone: ['[ORIN] Drone ahead.'],
    away: ['[VESPER] It has looked away. Go.'],
    thrown: (to: string) => `it throws you back to ${to}.`,
    reeling: 'the drone clips you. you reel.'
} as const;

/** Where the visitor is, this tick. */
export type Walker = {
    at: Vec3Tuple;
    /** Going somewhere (a stopped or standing visitor is not). */
    going: boolean;
    /** Up on a tendril: a ride cannot be stopped, so nothing is noticed from one. */
    riding?: boolean;
};

export type Outcome = 'evaded' | 'escaped' | 'seen' | 'dropped';

export type Host = {
    /** Ask the Watcher to challenge. False if it may not just now. */
    raise: (challenge: Challenge) => boolean;
    hold: (on: boolean) => void;
    /** Back to the last landmark; answers with its name. */
    knockBack: () => string | undefined;
    say: (lines: readonly string[]) => void;
};

export type Snapshot = {
    /** The hunter of the stretch being come to, if any. */
    hunter: Hunter | undefined;
    sight: Sight;
    /** Whether the visitor is inside the stretch. */
    inside: boolean;
    /** Whether they are moving. */
    going: boolean;
    challenged: boolean;
};

type Watch = 'quiet' | 'near' | 'challenged' | 'stumbling' | 'passing';
type Input = { type: 'tick'; dt: number } | { type: 'outcome'; what: Outcome } | { type: 'call-off' };

const IDLE: Snapshot = {
    hunter: undefined,
    sight: 'clear',
    inside: false,
    going: false,
    challenged: false
};

const distance = (a: Vec3Tuple, b: Vec3Tuple) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** What the ambushes ask of the Watcher, read live. */
type Wardens = {
    /** The visitor went ghost: not hunted. */
    readonly ghost: boolean;
    /** The Watcher is leaving the visitor be: no stretch is worth warning of. */
    readonly sheltered: boolean;
};

/** What an ambush may be told of the world beyond its host. */
export type AmbushesProps = {
    host: Host;
    /** The Watcher, as far as the ambushes ask of it (read live): none watches no one. */
    watcher?: Wardens;
    /** What the visitor asked of the page: less motion means no clock. */
    settings: Settings;
    dice?: Draws;
    /** The stretches watched; the plan's own by default. */
    zones?: readonly Zone[];
};

const DEFAULTS = {
    watcher: { ghost: false, sheltered: false } as Wardens,
    dice: UNSEEDED,
    get zones() {
        return theZones();
    }
} satisfies Partial<AmbushesProps>;

type AmbushBody = { ambushes: Ambushes };

type AmbushQuietStateProps = AmbushBody;

/** Nothing in hand: each step, a stretch may be noticed. */
class AmbushQuietState extends State<Watch, Input> {
    readonly to = ['near'] as const;
    override on: Handlers<Watch, Input>;

    constructor(props: AmbushQuietStateProps) {
        super();
        this.on = { tick: () => props.ambushes.notice() };
    }
}

type AmbushNearStateProps = AmbushBody;

/** Near a watched stretch: the eye sweeps, and you may be seen in it. */
class AmbushNearState extends State<Watch, Input> {
    readonly to = ['quiet', 'challenged', 'passing'] as const;
    override on: Handlers<Watch, Input>;

    constructor(props: AmbushNearStateProps) {
        super();
        const { ambushes: a } = props;
        this.on = {
            tick: ({ dt }) => {
                const zone = a.current!;
                if (distance(a.walker.at, zone.at) - zone.radius > APPROACH + AWAY) {
                    a.leave();
                    return 'quiet';
                }
                const here = a.inside();
                // through it and out the other side
                if (a.wasInside && !here) return a.done();
                a.wasInside = here;
                if (zone.hunter === 'drone') return here && a.moving() ? a.challenge() : undefined;
                a.sweep.sights.send({ type: 'tick', dt });
                if (a.sweep.sight === 'clear' && !a.walker.going && !a.toldAway) {
                    a.toldAway = true;
                    a.host.say(LINES.away);
                }
                if (a.sweep.sight !== 'clear') a.toldAway = false;
                return here && a.moving() && a.sweep.seen ? a.challenge() : undefined;
            },
            'call-off': () => {
                a.leave();
                return 'quiet';
            }
        };
    }
}

type AmbushChallengedStateProps = AmbushBody;

/** Seen: the challenge is on, and its outcome decides what comes. */
class AmbushChallengedState extends State<Watch, Input> {
    readonly to = ['quiet', 'stumbling', 'passing'] as const;
    override on: Handlers<Watch, Input>;

    constructor(props: AmbushChallengedStateProps) {
        super();
        const { ambushes: a } = props;
        this.on = {
            outcome: ({ what }) => {
                if (what !== 'seen') {
                    a.host.hold(false);
                    return a.done();
                }
                if (a.current!.hunter === 'drone') {
                    a.host.say([LINES.reeling]);
                    a.reeling = STUMBLE;
                    return 'stumbling';
                }
                const to = a.host.knockBack();
                a.host.hold(false);
                if (to) a.host.say([LINES.thrown(to)]);
                return a.done();
            },
            tick: () => {},
            'call-off': () => {
                a.host.hold(false);
                a.leave();
                return 'quiet';
            }
        };
    }
}

type AmbushStumblingStateProps = AmbushBody;

/** Reeling from a drone's hit, for a moment. */
class AmbushStumblingState extends State<Watch, Input> {
    readonly to = ['quiet', 'passing'] as const;
    override on: Handlers<Watch, Input>;

    constructor(props: AmbushStumblingStateProps) {
        super();
        const { ambushes: a } = props;
        this.on = {
            tick: ({ dt }) => {
                a.reeling -= dt;
                if (a.reeling > 0) return;
                a.host.hold(false);
                return a.done();
            },
            'call-off': () => {
                a.host.hold(false);
                a.leave();
                return 'quiet';
            }
        };
    }
}

/** The stretch is dealt with: on with the walk, and the next one may be noticed. */
class AmbushPassingState extends State<Watch, Input> {
    readonly to = ['quiet'] as const;
    override on = { tick: () => 'quiet' as const };
}

type AmbushMachineProps = AmbushBody;

/** The watched stretches of the city, as the visitor walks into them. */
class AmbushMachine extends StateMachine<Watch, Input> {
    constructor(props: AmbushMachineProps) {
        super({
            id: 'ambush',
            initial: 'quiet',
            states: {
                quiet: new AmbushQuietState(props),
                near: new AmbushNearState(props),
                challenged: new AmbushChallengedState(props),
                stumbling: new AmbushStumblingState(props),
                passing: new AmbushPassingState()
            }
        });
    }
}

/** The watched stretches of the city, as the visitor walks into them: a machine, and what it shows. */
export class Ambushes {
    readonly machine: AmbushMachine;
    readonly sweep: InstanceType<typeof Sweep>;
    /** The stretch in hand. */
    current: Zone | undefined;
    /** Stretches looked over and found quiet, or already dealt with, until you are well away. */
    private readonly spent = new Set<string>();
    /** The first of each hunter is always met, and taught; then by the Watcher's own odds. */
    private readonly met = new Map<Hunter, number>();
    walker: Walker = { at: [0, 0, 0], going: false };
    private still = SETTLED;
    wasInside = false;
    toldAway = false;
    reeling = 0;
    private shown = IDLE;
    private readonly subscribers = new Set<(s: Snapshot) => void>();
    private readonly props: Resolved<AmbushesProps, typeof DEFAULTS>;

    readonly host: Host;

    constructor(props: AmbushesProps) {
        this.sweep = new Sweep({ timing: WALK_SWEEP });
        this.host = props.host;
        this.props = withDefaults(props, DEFAULTS);
        this.machine = new AmbushMachine({ ambushes: this });
        this.machine.start();
    }

    get zone() {
        return this.current;
    }

    snapshot = () => this.shown;

    subscribe = (run: (s: Snapshot) => void) => {
        this.subscribers.add(run);
        run(this.shown);
        return () => void this.subscribers.delete(run);
    };

    tick = (dt: number, next: Walker) => {
        this.still = distance(next.at, this.walker.at) > 0.05 ? 0 : this.still + dt;
        this.walker = { ...next, at: [...next.at] };
        // a ghost is not hunted: whatever was in hand is dropped
        if (this.props.watcher.ghost) this.machine.send({ type: 'call-off' });
        else this.machine.send({ type: 'tick', dt });
        this.show(this.machine.state);
    };

    /** How the challenge came out. */
    outcome = (what: Outcome) => {
        this.machine.send({ type: 'outcome', what });
        this.show(this.machine.state);
    };

    /** A new visit: nothing has been met. */
    reset = () => {
        this.machine.send({ type: 'call-off' });
        this.leave();
        this.spent.clear();
        this.met.clear();
        this.still = SETTLED;
        this.show(this.machine.state);
    };

    private publish = (next: Snapshot) => {
        const before = this.shown;
        if ((Object.keys(next) as (keyof Snapshot)[]).every((key) => next[key] === before[key])) return;
        this.shown = next;
        this.subscribers.forEach((run) => run(next));
    };

    moving = () => this.walker.going && this.still < SETTLED;

    inside = () => !!this.current && distance(this.walker.at, this.current.at) < this.current.radius;

    private show = (state: Watch) => {
        const zone = this.current;
        const eye = zone?.hunter === 'eye';
        exposure.at = eye ? zone!.at : undefined;
        exposure.radius = eye ? zone!.radius : 0;
        exposure.line = eye ? zone!.line : [];
        exposure.sight = eye ? this.sweep.sight : 'clear';
        exposure.since = eye ? this.sweep.since : 0;
        this.publish(
            zone
                ? {
                      hunter: zone.hunter,
                      sight: exposure.sight,
                      inside: this.inside(),
                      going: this.walker.going,
                      challenged: state === 'challenged'
                  }
                : IDLE
        );
    };

    leave = () => {
        this.current = undefined;
        this.sweep.stop();
    };

    /** Is there a stretch just ahead that is to be watched this time? */
    notice = (): Watch | void => {
        if (this.props.watcher.sheltered) return;
        for (const candidate of this.props.zones) {
            const away = distance(this.walker.at, candidate.at) - candidate.radius;
            if (away > APPROACH + AWAY) this.spent.delete(candidate.id);
            if (
                this.current ||
                away > APPROACH ||
                this.spent.has(candidate.id) ||
                !this.moving() ||
                this.walker.riding ||
                // the first crossing is clear: a held-back stretch waits until another has been met
                (candidate.later && this.met.size === 0)
            )
                continue;
            const since = this.met.get(candidate.hunter);
            const isWatched = watched(since, this.props.dice.next);
            this.met.set(candidate.hunter, isWatched ? 0 : since! + 1);
            if (!isWatched) {
                this.spent.add(candidate.id);
                continue;
            }
            this.current = candidate;
            const first = since === undefined;
            if (candidate.hunter === 'eye') {
                // it is just turning your way as you come up: walking straight in will not do
                this.sweep.start();
                while (this.sweep.sight === 'clear') this.sweep.sights.send({ type: 'tick', dt: 0.1 });
                this.toldAway = false;
                this.host.say(first ? LINES.eyeFirst : LINES.eye);
            } else this.host.say(first ? LINES.droneFirst : LINES.drone);
            this.wasInside = false;
        }
        return this.current ? 'near' : undefined;
    };

    challenge = (): Watch | void => {
        const zone = this.current!;
        const eye = zone.hunter === 'eye';
        const raised = this.host.raise({
            source: zone.hunter,
            phrases: eye ? EYE_PHRASES : DRONE_PHRASES,
            also: !eye && zone.cover ? ['hide', 'skip'] : ['skip'],
            timed: !this.props.settings.reducedMotion,
            window: WINDOW
        });
        if (!raised) return;
        this.host.hold(true);
        return 'challenged';
    };

    done = (): Watch => {
        this.spent.add(this.current!.id);
        this.leave();
        return 'passing';
    };
}
