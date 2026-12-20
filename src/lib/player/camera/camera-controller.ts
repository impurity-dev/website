/**
 * The one main camera, and who has charge of it. It hosts the Babylon camera (`CameraRig`) and
 * the machine that says what holds it now (`CameraMachine`: the realm's own stand, a flight, the
 * arrival). Nothing else touches the camera: a realm is asked for a pose, never given the
 * camera. Made when the player is, so the machine is there before the scene is; the rig is made
 * on `enter`, when there is a scene to put it in.
 */
import type { SceneContext } from '@babylonjs/lite';
import { construct, type Make } from '#lib/core/make';
import { Lifecycle } from '#lib/core/lifecycle';
import type { Part } from '#lib/core/state-machine';
import type { Pose } from '#lib/engine/cameras/director';
import { CameraMachine, type CameraHooks } from './camera-machine';
import type { CameraRig, CameraRigProps } from './camera-rig';

/** Makes the Babylon camera; a test hands in a fake. */
export type CameraParts = { rig(props: CameraRigProps): CameraRig };

/** What a realm says of how it is looked at. */
export type CameraRealm = { ceiling?: number; firstPerson?: boolean; fov?: number };

export type CameraControllerProps = {
    make?: Make;
    parts: CameraParts;
    /** Where the visitor stands while the camera rests: held inside `resting`. */
    stance: Part;
    hooks: CameraHooks;
    canvas: HTMLCanvasElement;
};

export class CameraController extends Lifecycle {
    /** What holds the camera: resting, a jump, the cinematic. */
    readonly machine: CameraMachine;
    private rig: CameraRig | undefined;
    private readonly make: Make;

    constructor(private readonly props: CameraControllerProps) {
        super();
        this.make = props.make ?? construct;
        this.machine = new CameraMachine({ stance: props.stance, hooks: props.hooks });
    }

    /** Whether the camera is in a scene yet. */
    get ready() {
        return !!this.rig;
    }

    /** Put the camera in `scene`, at `initial`, looked at as `realm` says. */
    enter = (scene: SceneContext, initial: Pose, realm: CameraRealm) => {
        const rig = this.props.parts.rig({ make: this.make, scene, initial });
        this.rig = rig;
        this.setRealm(realm);
        rig.attach(this.props.canvas);
        this.own(rig);
        return rig;
    };

    /** Let go of the camera: a new entry makes another. */
    exit = () => {
        this.rig = undefined;
        if (!this.machine.is('resting')) this.machine.go('resting');
    };

    /** The realm shown is looked at so: how high the orbit may go, whether it is the head. */
    setRealm = ({ ceiling, firstPerson }: CameraRealm) => {
        if (!this.rig) return;
        this.rig.ceiling = ceiling ?? Infinity;
        this.rig.firstPerson = firstPerson ?? false;
    };

    /** One frame of the viewer's lean and orbit catching up (`wall` seconds). */
    update = (wall: number) => this.rig?.update(wall);

    /** Where the head is before the page's tip: what a flight or a glide starts from. */
    head = (): Pose => this.rig!.head();

    pose = (): Pose => this.rig!.pose();

    /** Place the camera at `base`, swung by the viewer's orbit (weight `control`, 0..1). */
    setPose = (base: Pose, control = 1) => this.rig?.setPose(base, control);

    setRoll = (roll: number) => this.rig?.setRoll(roll);

    get fov() {
        return this.rig!.fov;
    }

    setFov = (fov: number) => this.rig?.setFov(fov);

    /** Forget the viewer's orbit (arriving somewhere new). */
    resetOrbit = () => this.rig?.resetOrbit();

    /** Turn the head by so much, as if dragged. */
    turn = (radians: number) => this.rig?.turn(radians);

    /** Bring the head back to where the scene has it. */
    faceAhead = () => this.rig?.faceAhead();

    /** Whether the viewer is dragging the view. */
    get dragging() {
        return !!this.rig?.dragging;
    }

    /** The viewer has turned their head from where the scene has it. */
    get lookedAway() {
        return !!this.rig?.lookedAway;
    }
}
