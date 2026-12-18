/**
 * How the head and the lens answer the run: a look back at those after you, which turns the head
 * round and eases back (never a snap), and the lens widening through a run and the air. The host
 * asks each frame; the street says what is behind.
 */
import { towards } from '#lib/engine/cameras/head';
import type { Pose } from '#lib/engine/cameras/director';
import type { Settings } from '#lib/core/settings';
import type { Vec3Tuple } from '#lib/engine/shared/math';
import { glanceAt, GLANCE_BACK, MOMENT_HELD, POUNCE_HELD } from './glance';
import { easeFov, fovFor } from './rush';

/** Seconds the head takes to come round to what is behind it, and back (never a snap). */
const BACK_EASE = 0.65;

/** What the street says of what is behind you. */
export type Behind = {
    /** One pouncing on you: the head is held round on it until it is over. */
    pouncer: () => Vec3Tuple | undefined;
    /** One of the chase's moments, where it is. */
    moment: () => Vec3Tuple | undefined;
    /** The one to come for you. */
    chaser: () => Vec3Tuple | undefined;
};

/** What the head and the lens read of the world. */
export type ParallaxHost = {
    /** What is behind you (none while the street is not built). */
    behind(): Behind | undefined;
    /** Whether a move holds the eyes (a vault, a leap). */
    moving(): boolean;
    /** How far the run has got (for the lens). */
    rush(): Parameters<typeof fovFor>[1];
    /** Whether the visitor stands (the lens widens only then). */
    standing(): boolean;
};

export type ParallaxProps = { settings: Settings; host: ParallaxHost };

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
        const behind = this.props.host.behind();
        // one pouncing on you: the head is held round on it until it is over; else one of the
        // chase's moments, while no move holds the eyes
        const pouncer = settings.reducedMotion ? undefined : behind?.pouncer();
        const moment = pouncer || settings.reducedMotion || this.props.host.moving() ? undefined : behind?.moment();
        const wanted = pouncer ? POUNCE_HELD : moment ? MOMENT_HELD : (want ?? 0);
        back.now += (wanted - back.now) * (1 - Math.exp(-wall / BACK_EASE));
        const at = back.now > 0.001 ? (pouncer ?? moment ?? behind?.chaser()) : undefined;
        return at ? towards(rest, at, back.now) : rest;
    };

    /** At a run the lens widens, and kicks wider through the air (never under less motion). */
    stretch = (base: number, wall: number) => {
        const want = this.props.host.standing() && !this.props.settings.reducedMotion ? fovFor(base, this.props.host.rush()) : base;
        this.lens = this.lens === undefined ? want : easeFov(this.lens, want, wall);
        return this.lens;
    };
}
