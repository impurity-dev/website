/**
 * How the head and the lens answer the run: a look back at those after you, which turns the head
 * round and eases back (never a snap), and the lens widening through a run and the air. The host
 * asks each frame; the street says what is behind.
 */
import type { Pose } from '#lib/engine/cameras/director';
import type { Settings } from '#lib/core/runtime/settings';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { AIM_HELD, glanceAt, GLANCE_BACK, LOOKBACK_HELD, MOMENT_HELD, POUNCE_HELD } from './glance';
import { easeFov, fovFor, RECOIL_DIP } from '#lib/player/feet';
import { Follow } from './easing';

/** What the street says of what is behind you. */
/**
 * Room round what the deck is on: nearer than `near` (a pounce, a rush in your reach) the lens widens, by up to
 * `most` at no distance, so what you attack is not right in your face; it eases in and out with the lens.
 */
export const AIM_ROOM = { near: 8, most: 0.35 } as const;

/** Radians still to swing for the swing to be a long one (about 60 degrees). */
const SWING_FAR = 1;

export type Pursuit = {
    /** What the deck is on, from the charge to the end of the dissolve: the head holds the cursor on it. */
    aimed: () => Vec3Tuple | undefined;
    /** One pouncing on you: the head is held round on it until it is over. */
    pouncer: () => Vec3Tuple | undefined;
    /** One of the chase's moments, where it is. */
    moment: () => Vec3Tuple | undefined;
    /** The mouth after you, while the leg's look back at it plays: the head turns round to it, unless a shot or a pounce holds it. */
    lookback?: () => Vec3Tuple | undefined;
    /** The one to come for you. */
    chaser: () => Vec3Tuple | undefined;
};

export type ParallaxProps = {
    settings: Settings;
    /** The feet: whether a move holds the eyes, how far the run has got, whether the visitor stands. */
    feet: { readonly rush: Parameters<typeof fovFor>[1]; readonly standing: boolean; readonly lens: number };
    /** What is behind you: the street says (none while it is not built). */
    world: { behind(): Pursuit | undefined };
};

export class Parallax {
    /** A look back at those after you: how long into it. */
    private back: { t: number | undefined } = { t: undefined };
    /** The head swung onto what it looks at, on a spring: a new thing is swung to, never snapped to. */
    private readonly follow = new Follow();
    /** The lens now, easing toward what the run wants. */
    private lens: number | undefined;
    /** How much of a shot's recoil is left on the lens (1: just fired). */
    private kick = 0;
    /** How far away what the deck is on is (none: it is on nothing). */
    private aimFar: number | undefined;

    constructor(private readonly props: ParallaxProps) {}

    /** A look back begins, `after` seconds in (0: from the top). */
    glance = (after = 0) => {
        this.back.t = after;
    };

    /** The look is let go. */
    release = () => {
        this.back.t = undefined;
    };

    /** Whether a look back is in hand. */
    get looking() {
        return this.back.t !== undefined;
    }

    /** A look back begun as the shot is taken: the deck turns the head to what grabbed you. */
    grab = () => this.glance(GLANCE_BACK.after);

    /** `rest` turned toward those behind you, as far as a look back has got. */
    lookingBack = (rest: Pose, wall: number) => {
        const { settings } = this.props;
        const back = this.back;
        if (back.t !== undefined) back.t += wall;
        const want = back.t === undefined || settings.reducedMotion ? 0 : glanceAt(back.t);
        if (want === undefined) back.t = undefined;
        const behind = this.props.world.behind();
        // one pouncing on you: the head is held round on it until it is over; else one of the
        // chase's moments, while no move holds the eyes
        // over something you jump, the head goes straight up and down: nothing turns it aside (owner, 2026-12-26)
        const hopping = this.props.feet.rush.move === 'vault';
        const aimed = settings.reducedMotion || hopping ? undefined : behind?.aimed();
        this.aimFar = aimed && Math.hypot(aimed[0] - rest.position[0], aimed[1] - rest.position[1], aimed[2] - rest.position[2]);
        const pouncer = settings.reducedMotion || hopping ? undefined : behind?.pouncer();
        const moment = pouncer || settings.reducedMotion || !!this.props.feet.rush.move ? undefined : behind?.moment();
        // the look back at the mouth is a cinematic: held while a dodge is made, never against a shot or a pounce
        const mouth = settings.reducedMotion || this.props.feet.rush.move ? undefined : behind?.lookback?.();
        const wanted = hopping ? 0 : aimed ? AIM_HELD : pouncer ? POUNCE_HELD : mouth ? LOOKBACK_HELD : moment ? MOMENT_HELD : (want ?? 0);
        const at = wanted > 0 ? (aimed ?? pouncer ?? mouth ?? moment ?? behind?.chaser()) : undefined;
        // on the wall clock: slow motion does not hold the head's turn back
        return this.follow.step({ delta: wall, rest, at, amount: wanted, reduced: settings.reducedMotion });
    };

    /** The head is swinging a long way onto something (more than `SWING_FAR`): the world may slow while it comes round. */
    get swinging() {
        return this.follow.left > SWING_FAR;
    }

    /** A shot has left the deck: the lens dips, and comes back. */
    recoil = () => {
        this.kick = 1;
    };

    /** At a run the lens widens, and kicks wider through the air, and wider round something close the deck is on (never under less motion). */
    stretch = (base: number, wall: number) => {
        this.kick = Math.max(0, this.kick - wall / RECOIL_DIP.seconds);
        const room = this.aimFar === undefined ? 0 : AIM_ROOM.most * Math.max(0, 1 - this.aimFar / AIM_ROOM.near);
        const want = this.props.feet.standing && !this.props.settings.reducedMotion ? fovFor(base, this.props.feet.rush, this.kick, room, this.props.feet.lens) : base;
        this.lens = this.lens === undefined ? want : easeFov(this.lens, want, wall);
        return this.lens;
    };
}
