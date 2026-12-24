/**
 * The visitor's head: what it turns to as a line is typed (`face`), what it turns to unasked for
 * a while (`glance`), and what it does about the last thing typed (`gesture`). Each frame it
 * takes the pose the scene wants (`rest`) and turns and moves it. Only your arms are drawn: this is
 * how a typed thing is seen to be done.
 */
import { towards } from '#lib/engine/cameras/head';
import { HeadActor, moved as gestured, type GestureName } from '#lib/player/head/gesture';
import type { Pose } from '#lib/engine/cameras/director';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { len3, sub3 } from '#lib/engine/voxels/shapes';
import type { Settings } from '#lib/core/runtime/settings';
import { LOOK_SECONDS, LOOK_SECONDS_REDUCED, smoother } from '#lib/player/head/easing';

/** A move of the feet, in a frame, that brings the head back to the way ahead. */
const SET_OFF = 0.08;
/** A turn made unasked: how long it is held, and how far round it comes. */
const GLANCE_SECONDS = 3.5;
const GLANCE_STRENGTH = 0.85;

/** What the head has hold of: a thing, where it is, and how far round the head has come. */
export type Hold = { what: string; at: Vec3Tuple; amount: number };

/** What the head reads of the world around it, live. */
type HeadLookWorld = {
    /** Where a named thing is, in the realm being looked about. */
    locate: (what: string) => Vec3Tuple | undefined;
    /** The camera the head turns: the eyes go back to the way ahead, unless the viewer drags it. */
    readonly camera: { readonly dragging: boolean; faceAhead: () => void } | undefined;
};

/** What the HeadLook needs of the world around it. */
export type HeadLookProps = {
    world: HeadLookWorld;
    /** What the visitor asked of the page. */
    settings: Settings;
};

export class HeadLook {
    /** What the prompt is about, and how sure the typing is. */
    private facing: { what: string; strength: number } | undefined;
    private faced: Hold | undefined;
    /** How far round the look has come, 0 to 1 (its curve is `smoother`). */
    private ramp = 0;
    /** How far round the thing last looked at was to be held. */
    private strength = 0;
    /** Something turned to unasked, for a while. */
    private glanced: { what: string; left: number } | undefined;
    /** Where the feet were last frame, to tell when they set off. */
    private stood: Vec3Tuple | undefined;
    private readonly headActor: InstanceType<typeof HeadActor>;

    constructor(private readonly props: HeadLookProps) {
        this.headActor = new HeadActor();
    }

    /** The line at the prompt is about something (or nothing now): turn to it, or let go. */
    face = ({ what, strength }: { what: string | undefined; strength: number }) => {
        if (what && what !== this.facing?.what) this.props.world.camera?.faceAhead();
        this.facing = what ? { what, strength } : undefined;
    };

    /** Turn to something for a few seconds, unasked, unless something is being typed. */
    glance = (what: string, seconds = GLANCE_SECONDS) => (this.glanced = { what, left: seconds });

    /** Do what was typed with the head. */
    gesture = (name: GestureName) => this.headActor.start(name);

    /** What a line being typed has the head hold, if it has come round to it. */
    held = (): Hold | undefined => (this.facing ? this.faced : undefined);

    /** A new place: nothing faced, nothing glanced at, no movement under way. */
    clear = () => {
        this.stood = undefined;
        this.faced = undefined;
        this.ramp = 0;
        this.glanced = undefined;
        this.headActor.clear();
    };

    /** Where the head is this frame: the pose the scene wants, come round to what is faced. */
    pose = (rest: Pose, delta: number, stature: number): Pose => {
        // setting off somewhere puts the eyes back on the way
        const moved = this.stood && len3(sub3(rest.position, this.stood)) > SET_OFF;
        if (moved && !this.props.world.camera?.dragging) this.props.world.camera?.faceAhead();
        if (moved) this.headActor.release();
        if (this.glanced && (this.glanced.left -= delta) <= 0) this.glanced = undefined;
        const wanted = this.facing ?? (this.glanced && { what: this.glanced.what, strength: GLANCE_STRENGTH });
        this.stood = [...rest.position];
        const at = wanted && this.props.world.locate(wanted.what);
        // a look comes round on a smooth curve (`smoother`): a new thing waits for the last to let go, never jumps to it
        const rate = delta / (this.props.settings.reducedMotion ? LOOK_SECONDS_REDUCED : LOOK_SECONDS);
        const same = wanted && at && (!this.faced || this.faced.what === wanted.what);
        // (a new thing, or none, lets the last go three times as fast as it came: the prompt comes first)
        this.ramp = Math.max(0, Math.min(1, this.ramp + (same ? rate : -rate * (wanted ? 3 : 1))));
        // once the head has come all the way round it stays: letters typed after that never pull it away and back
        if (same && (this.ramp < 1 || !this.faced)) this.strength = wanted.strength;
        if (same) this.faced = { what: wanted.what, at, amount: this.strength * smoother(this.ramp) };
        else if (this.faced) this.faced = this.ramp <= 0 ? undefined : { ...this.faced, amount: this.strength * smoother(this.ramp) };
        const turned = this.faced ? towards(rest, this.faced.at, this.faced.amount) : rest;
        return gestured(turned, this.headActor.step(delta, this.props.settings.reducedMotion), stature);
    };
}
