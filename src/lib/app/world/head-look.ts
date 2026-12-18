/**
 * The visitor's head: what it turns to as a line is typed (`face`), what it turns to unasked for
 * a while (`glance`), and what it does about the last thing typed (`gesture`). Each frame it
 * takes the pose the scene wants (`rest`) and turns and moves it. Only your arms are drawn: this is
 * how a typed thing is seen to be done.
 */
import { construct, type Make } from '#lib/core/make';
import { towards } from '#lib/engine/cameras/head';
import { HeadActor, moved as gestured, type GestureName } from '#lib/engine/cameras/gesture';
import type { Pose } from '#lib/engine/cameras/director';
import type { Vec3Tuple } from '#lib/engine/shared/math';
import { len3, sub3 } from '#lib/engine/voxels/shapes';
import type { Settings } from '#lib/core/settings';

/** Seconds for the head to come most of the way round to what is being typed. */
const FACE_LAG = 0.25;
/** A move of the feet, in a frame, that brings the head back to the way ahead. */
const SET_OFF = 0.08;
/** A turn made unasked: how long it is held, and how far round it comes. */
export const GLANCE_SECONDS = 3.5;
const GLANCE_STRENGTH = 0.85;

/** What the head has hold of: a thing, where it is, and how far round the head has come. */
export type Hold = { what: string; at: Vec3Tuple; amount: number };

/** What the head reads of the world around it, live. */
export type HeadLookWorld = {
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
    /** Makes the parts this builds for itself; the default calls `new`. */
    make?: Make;
};

export class HeadLook {
    protected readonly make: Make;

    /** What the prompt is about, and how sure the typing is. */
    private facing: { what: string; strength: number } | undefined;
    private faced: Hold | undefined;
    /** Something turned to unasked, for a while. */
    private glanced: { what: string; left: number } | undefined;
    /** Where the feet were last frame, to tell when they set off. */
    private stood: Vec3Tuple | undefined;
    private readonly headActor: InstanceType<typeof HeadActor>;

    constructor(private readonly props: HeadLookProps) {
        this.make = props.make ?? construct;
        this.headActor = this.make(HeadActor);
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
        const k = 1 - Math.exp(-delta / (this.props.settings.reducedMotion ? 0.05 : FACE_LAG));
        if (wanted && at) {
            const before = this.faced?.what === wanted.what ? this.faced.amount : 0;
            this.faced = { what: wanted.what, at, amount: before + (wanted.strength - before) * k };
        } else if (this.faced) {
            const amount = this.faced.amount * (1 - k);
            this.faced = amount < 0.01 ? undefined : { ...this.faced, amount };
        }
        const turned = this.faced ? towards(rest, this.faced.at, this.faced.amount) : rest;
        return gestured(turned, this.headActor.step(delta, this.props.settings.reducedMotion), stature);
    };
}
