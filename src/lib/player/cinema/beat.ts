/**
 * One beat of a cinematic, as a state of a machine (owner, 2026-12-26: "our beats should all be in just
 * state machines with proper transitions, not a different data structure"). A beat is a `State`: it says
 * which beat it goes to (`to`), runs its share of the move's seconds on the wall's clock, eases the eyes and
 * both hands from the pose the last beat left them in to its own, and when its time is up moves on, handing
 * its pose to the next (the move carries it, the next `enter`s with it).
 */
import { moveTo, State, type Handlers } from '#lib/core/machine/state-machine';

/** What one hand does (view units: right, up, ahead; the forearm turned across and up; the back to the eyes; the wrist bent). */
export type Hand = { shift: [number, number, number]; turn: [number, number]; aim: number; face: number; flex: number };

/** The eyes and both hands at one moment of a move. */
export type Pose = {
    /** How far the eyes are raised (+) or dropped (-). */
    lift: number;
    /** How far the point looked at moves up (+) or down (-), and the lean of the world (radians). */
    pitch: number;
    roll: number;
    /** The lens: a share of it wider (+) or narrower (-), as a push in or a kick out. */
    lens: number;
    left: Hand;
    right: Hand;
};

export type CinemaInput =
    /** A move begins, taking `seconds`. */
    | { type: 'play'; seconds: number }
    /** Time passes, on the wall's clock. */
    | { type: 'tick'; dt: number }
    /** Cut off. */
    | { type: 'clear' };

/** Every state takes the pose the one before left, to ease from. */
export type BeatParams<S extends string> = { [K in S]: { from: Pose } };

/** What every beat of the move under way shares: how long it takes, and where the eyes and hands are now. */
export type Playing = { seconds: number; pose: Pose };

export const hand = (shift: [number, number, number] = [0, 0, 0], turn: [number, number] = [0, 0], flex = 0, face = 0): Hand => ({ shift, turn, aim: 0, face, flex });
export const pose = (lift: number, pitch: number, roll: number, left: Hand = hand(), right: Hand = hand(), lens = 0): Pose => ({ lift, pitch, roll, lens, left, right });
export const REST: Pose = pose(0, 0, 0);

const smooth = (x: number) => {
    const k = Math.min(1, Math.max(0, x));
    return k * k * (3 - 2 * k);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const mixHand = (a: Hand, b: Hand, k: number): Hand => ({
    shift: [mix(a.shift[0], b.shift[0], k), mix(a.shift[1], b.shift[1], k), mix(a.shift[2], b.shift[2], k)],
    turn: [mix(a.turn[0], b.turn[0], k), mix(a.turn[1], b.turn[1], k)],
    aim: mix(a.aim, b.aim, k),
    face: mix(a.face, b.face, k),
    flex: mix(a.flex, b.flex, k)
});
const mixPose = (a: Pose, b: Pose, k: number): Pose => ({
    lift: mix(a.lift, b.lift, k),
    pitch: mix(a.pitch, b.pitch, k),
    roll: mix(a.roll, b.roll, k),
    lens: mix(a.lens, b.lens, k),
    left: mixHand(a.left, b.left, k),
    right: mixHand(a.right, b.right, k)
});

type IdleStateProps<S extends string> = { playing: Playing; first: S };

/** Between moves: a `play` begins the first beat. */
export class IdleState<S extends string> extends State<S, CinemaInput, BeatParams<S>> {
    readonly to: readonly S[];
    override on: Handlers<S, CinemaInput>;

    constructor(private readonly props: IdleStateProps<S>) {
        super();
        const { playing, first } = props;
        this.to = [first];
        this.on = {
            play: ({ seconds }) => {
                playing.seconds = Math.max(0.05, seconds);
                return moveTo(first, { from: REST });
            }
        };
    }

    override enter() {
        this.props.playing.pose = REST;
    }
}

type BeatStateProps<S extends string> = { playing: Playing; share: number; pose: Pose; next: S; idle: S };

/** One beat: it eases to its pose over its share of the move, then the next begins (`next`: none, the move is over). */
export class BeatState<S extends string> extends State<S, CinemaInput, BeatParams<S>> {
    readonly to: readonly S[];
    override on: Handlers<S, CinemaInput>;
    private from: Pose = REST;
    private elapsed = 0;

    constructor(private readonly props: BeatStateProps<S>) {
        super();
        const { playing, share, next, idle } = props;
        this.to = next === idle ? [idle] : [next, idle];
        this.on = {
            tick: ({ dt }) => {
                this.elapsed += dt;
                const k = this.elapsed / (share * playing.seconds);
                playing.pose = mixPose(this.from, this.props.pose, smooth(k));
                return k >= 1 ? moveTo(next, { from: playing.pose }) : undefined;
            },
            clear: () => idle
        };
    }

    override enter(_from: S | undefined, params: { from: Pose }) {
        this.from = params?.from ?? REST;
        this.elapsed = 0;
        this.props.playing.pose = this.from;
    }
}
