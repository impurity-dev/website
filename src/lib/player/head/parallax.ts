/**
 * How the head and the lens answer the run: a look back at those after you, which turns the head
 * round and eases back (never a snap), and the lens widening through a run and the air. The host
 * asks each frame; the street says what is behind.
 */
import { towards } from '#lib/engine/cameras/head';
import type { Pose } from '#lib/engine/cameras/director';
import type { Settings } from '#lib/core/runtime/settings';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { glanceAt, GLANCE_BACK, MOMENT_HELD, POUNCE_HELD } from './glance';
import { easeFov, fovFor } from '#lib/player/feet';

/** Seconds the head takes to come round to what is behind it, and back (never a snap). */
const BACK_EASE = 0.65;

/** What the street says of what is behind you. */
export type Pursuit = {
    /** One pouncing on you: the head is held round on it until it is over. */
    pouncer: () => Vec3Tuple | undefined;
    /** One of the chase's moments, where it is. */
    moment: () => Vec3Tuple | undefined;
    /** The one to come for you. */
    chaser: () => Vec3Tuple | undefined;
};

export type ParallaxProps = {
    settings: Settings;
    /** The feet: whether a move holds the eyes, how far the run has got, whether the visitor stands. */
    feet: { readonly rush: Parameters<typeof fovFor>[1]; readonly standing: boolean };
    /** What is behind you: the street says (none while it is not built). */
    world: { behind(): Pursuit | undefined };
};

export class Parallax {
    /** A look back at those after you: how long into it, and how far round the head is. */
    private back: { t: number | undefined; now: number } = { t: undefined, now: 0 };
    /** The lens now, easing toward what the run wants. */
    private lens: number | undefined;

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
        const pouncer = settings.reducedMotion ? undefined : behind?.pouncer();
        const moment = pouncer || settings.reducedMotion || !!this.props.feet.rush.move ? undefined : behind?.moment();
        const wanted = pouncer ? POUNCE_HELD : moment ? MOMENT_HELD : (want ?? 0);
        back.now += (wanted - back.now) * (1 - Math.exp(-wall / BACK_EASE));
        const at = back.now > 0.001 ? (pouncer ?? moment ?? behind?.chaser()) : undefined;
        return at ? towards(rest, at, back.now) : rest;
    };

    /** At a run the lens widens, and kicks wider through the air (never under less motion). */
    stretch = (base: number, wall: number) => {
        const want = this.props.feet.standing && !this.props.settings.reducedMotion ? fovFor(base, this.props.feet.rush) : base;
        this.lens = this.lens === undefined ? want : easeFov(this.lens, want, wall);
        return this.lens;
    };
}
