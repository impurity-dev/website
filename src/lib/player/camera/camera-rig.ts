import { construct, type Make } from '#lib/core/make';
import { createBankedFreeCamera, type BankedFreeCamera, type SceneContext, type Vec3 } from '@babylonjs/lite';
import { MAX_ELEVATION, MIN_ELEVATION, NO_ORBIT, lookPose, orbitPose, type Orbit, type Pose } from '#lib/engine/cameras/director';
import { framed } from '#lib/engine/cameras/head';
import { Lifecycle } from '#lib/core/lifecycle';

/** Babylon.js UniversalCamera defaults. */
export const CAMERA_NEAR = 1;
export const CAMERA_FAR = 10_000;
/** How far (world units) the view leans toward the pointer. */
export const PARALLAX = 1.6;
/** Radians of orbit per CSS pixel dragged. */
const DRAG_SPEED = 0.005;
export const MIN_ZOOM = 0.35;
export const MAX_ZOOM = 1.25;
/** Seconds for lean and orbit to catch up with input. */
const LAG = 0.25;

const toVec3 = ([x, y, z]: readonly number[]): Vec3 => ({ x, y, z });
const approach = (from: number, to: number, a: number) => from + (to - from) * a;

/**
 * The up of a view from `position` to `target` rolled by `roll` radians: + tips it to the right
 * (left-handed: with +z ahead, +x is to the right).
 */
export const rolledUp = (position: readonly number[], target: readonly number[], roll: number): [number, number, number] => {
    if (!roll) return [0, 1, 0];
    const [dx, dz] = [target[0] - position[0], target[2] - position[2]];
    const flat = Math.hypot(dx, dz) || 1;
    const [rx, rz] = [dz / flat, -dx / flat];
    return [rx * Math.sin(roll), Math.cos(roll), rz * Math.sin(roll)];
};

export type CameraRigProps = {
    /** Makes the parts this builds for itself; the default calls `new`. */
    make?: Make;
    scene: SceneContext;
    /** Where it starts. */
    initial: Pose;
};

/**
 * The camera. Realms and transitions decide the base pose; the viewer can drag to
 * orbit around what the base pose looks at and scroll to dolly in and out, and the
 * pointer adds a gentle parallax lean.
 */
/** The listeners one attachment to a canvas holds; `dispose` lets them go. */
type CanvasListenersProps = { canvas: HTMLCanvasElement };

class CanvasListeners extends Lifecycle {
    constructor(private readonly props: CanvasListenersProps) {
        super();
    }

    on = <K extends keyof HTMLElementEventMap>(type: K, handler: (event: HTMLElementEventMap[K]) => void, options?: AddEventListenerOptions) => {
        this.props.canvas.addEventListener(type, handler, options);
        this.ownSubscriber(() => this.props.canvas.removeEventListener(type, handler));
    };
}

export class CameraRig {
    protected readonly make: Make;
    public readonly camera: BankedFreeCamera;
    /** How far the view is rolled (radians; + tips it to the right): a runner leaning into a turn. */
    private roll = 0;
    /** Height the viewer's orbit may not rise above in the current realm. */
    ceiling = Infinity;
    /** The camera is the viewer's head: dragging turns it where it stands, and there is no dolly. */
    firstPerson = false;
    private canvas: HTMLCanvasElement | undefined;
    private pointer: [number, number] = [0, 0];
    private lean: [number, number] = [0, 0];
    private goal: Orbit = { ...NO_ORBIT };
    private orbit: Orbit = { ...NO_ORBIT };
    private drag: { id: number; x: number; y: number } | undefined;
    private level: Pose | undefined;

    constructor(props: CameraRigProps) {
        this.make = props.make ?? construct;
        const { scene, initial } = props;
        this.camera = createBankedFreeCamera(toVec3(initial.position), toVec3(initial.target));
        this.camera.speed = 0;
        this.camera.nearPlane = CAMERA_NEAR;
        this.camera.farPlane = CAMERA_FAR;
        scene.camera = this.camera;
    }

    get dragging() {
        return this.drag !== undefined;
    }

    /** What this attachment to a canvas holds: its listeners, each let go with it. */
    private attached: CanvasListeners | undefined;

    attach = (canvas: HTMLCanvasElement) => {
        this.detach();
        this.canvas = canvas;
        const { on: listen } = (this.attached = this.make(CanvasListeners, { canvas }));
        listen('pointerdown', this.onPointerDown);
        listen('pointermove', this.onPointerMove);
        listen('pointerup', this.onPointerUp);
        listen('pointercancel', this.onPointerUp);
        listen('pointerleave', this.onPointerLeave);
        listen('wheel', this.onWheel, { passive: false });
        canvas.style.cursor = 'grab';
        canvas.style.touchAction = 'none';
    };

    /**
     * Where the head is before the page's tip: what a flight or a glide must start from, or the
     * view would be tipped twice and drop as it set off.
     */
    head = (): Pose => (this.firstPerson && this.level) || this.pose();

    pose = (): Pose => {
        const { position: p, target: t } = this.camera;
        return { position: [p.x, p.y, p.z], target: [t.x, t.y, t.z] };
    };

    /**
     * Place the camera at `base`, swung by the viewer's orbit (weight `control`, 0..1)
     * and leaning toward the pointer.
     */
    setPose = (base: Pose, control = 1) => {
        const weighted: Orbit = {
            yaw: this.orbit.yaw * control,
            pitch: this.orbit.pitch * control,
            zoom: 1 + (this.orbit.zoom - 1) * control
        };
        if (this.firstPerson) return this.setHead(base, weighted);
        const { position, target } = control > 0 ? orbitPose(base, weighted) : base;

        // Lean sideways (perpendicular to the view on XZ) and up/down.
        const dx = target[0] - position[0];
        const dz = target[2] - position[2];
        const len = Math.hypot(dx, dz) || 1;
        const sx = dz / len;
        const sz = -dx / len;
        const [lx, ly] = this.lean;
        const k = PARALLAX * control;
        // authored poses may sit above the ceiling; only the viewer's control is held under it
        const top = control > 0 ? Math.max(this.ceiling, base.position[1]) : Infinity;
        this.camera.position.set(position[0] - sx * lx * k * 0.5, Math.min(top, position[1] - ly * k * 0.3), position[2] - sz * lx * k * 0.5);
        this.camera.target.set(target[0] + sx * lx * k, target[1] + ly * k, target[2] + sz * lx * k);
    };

    /**
     * The camera as the visitor's eyes: turned by their looking about, tipped by the fixed share
     * the page takes from the foot of the view, and never leaned or dollied.
     */
    private setHead = (base: Pose, { yaw, pitch }: Orbit) => {
        this.level = lookPose(base, { yaw, pitch, zoom: 1 });
        const { position, target } = framed(base, this.camera.fov, yaw, pitch);
        this.camera.position.set(...position);
        this.camera.target.set(...target);
        this.camera.upVector.set(...rolledUp(position, target, this.roll));
    };

    /** Roll the view by `roll` radians (+ tips it to the right), from the next pose on. */
    setRoll = (roll: number) => void (this.roll = roll);

    /** The viewer has turned their head from where the scene has it. */
    get lookedAway() {
        return Math.abs(this.goal.yaw) + Math.abs(this.goal.pitch) > 0.06;
    }

    /** Bring the head back to where the scene has it. */
    faceAhead = () => {
        this.goal = { ...NO_ORBIT };
    };

    /** Turn the head by so much, as if dragged. */
    turn = (radians: number) => {
        this.goal.yaw += radians;
    };

    get fov() {
        return this.camera.fov;
    }

    setFov = (fov: number) => {
        this.camera.fov = fov;
    };

    /** Forget the viewer's orbit (e.g. on arriving in a new realm). */
    resetOrbit = () => {
        this.goal = { ...NO_ORBIT };
        this.orbit = { ...NO_ORBIT };
    };

    update = (dt: number) => {
        const a = 1 - Math.exp(-dt / LAG);
        const target = this.drag ? [0, 0] : this.pointer;
        this.lean[0] = approach(this.lean[0], target[0], a);
        this.lean[1] = approach(this.lean[1], target[1], a);
        this.orbit.yaw = approach(this.orbit.yaw, this.goal.yaw, a);
        this.orbit.pitch = approach(this.orbit.pitch, this.goal.pitch, a);
        this.orbit.zoom = approach(this.orbit.zoom, this.goal.zoom, a);
    };

    dispose = () => this.detach();

    private onPointerDown = (event: PointerEvent) => {
        if (event.button !== 0) return;
        this.drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
        this.canvas?.setPointerCapture?.(event.pointerId);
        if (this.canvas) this.canvas.style.cursor = 'grabbing';
    };

    private onPointerMove = (event: PointerEvent) => {
        const rect = this.canvas!.getBoundingClientRect();
        this.pointer = [((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1, -(((event.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1)];
        if (!this.drag || event.pointerId !== this.drag.id) return;
        const dx = event.clientX - this.drag.x;
        const dy = event.clientY - this.drag.y;
        this.drag.x = event.clientX;
        this.drag.y = event.clientY;
        this.goal.yaw -= dx * DRAG_SPEED;
        this.goal.pitch = Math.min(MAX_ELEVATION, Math.max(MIN_ELEVATION - MAX_ELEVATION, this.goal.pitch + dy * DRAG_SPEED));
    };

    private onPointerUp = (event: PointerEvent) => {
        if (!this.drag || event.pointerId !== this.drag.id) return;
        this.canvas?.releasePointerCapture?.(event.pointerId);
        this.drag = undefined;
        if (this.canvas) this.canvas.style.cursor = 'grab';
    };

    private onPointerLeave = () => {
        this.pointer = [0, 0];
    };

    private onWheel = (event: WheelEvent) => {
        event.preventDefault();
        const factor = Math.exp(event.deltaY * 0.001);
        this.goal.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, this.goal.zoom * factor));
    };

    private detach = () => {
        this.attached?.dispose();
        this.attached = undefined;
        this.canvas = undefined;
        this.drag = undefined;
    };
}
