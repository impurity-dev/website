/**
 * The visitor's body drawn in front of everything, in the view's own space (the `arms` shader):
 * the voxels are laid down once, and each frame only the placements are sent, of each arm's
 * forearm and hand and, when they are seen, each leg's thigh, shin and boot. As the arms come
 * into view they are built in, then the deck powers on (`ArmsPresence`). The arms act on what is
 * typed (`acts.ts`); legs and arms together move over what is vaulted, leapt, fallen from
 * (`legs.ts`).
 */
import { construct, type Make } from '#lib/core/make';
import { Lifecycle } from '#lib/core/lifecycle';
import {
    addToScene,
    createBox,
    createShaderMaterial,
    removeFromScene,
    setShaderFloat,
    setShaderUniform,
    setThinInstanceColors,
    setThinInstanceCount,
    setThinInstances,
    type Mesh,
    type SceneContext,
    type ShaderMaterial
} from '@babylonjs/lite';
import { BUILT } from '#lib/engine/effects/build';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import { FORM } from './form';
import { ArmActor, MOVING_ACTS, type ArmActName } from './acts';
import { LegActor, legPose, legShown, type LegMoveName, type LegParts } from './legs';
import { armVoxels, DETAIL, EMITTER, legVoxels, type ArmVoxel, type Side } from './model';
import { ArmsPresence, type DeckPower } from './presence';
import { ARM_VOXEL, armPose, onPage, pointing, armsLens, RUNNING, screenCorners, type ArmPose, type Body } from './pose';

/** The scene's units walked in one step. */
const STEP = 6;
/** The scene's units a second at a walk. */
const WALK = 20;
/** Seconds for the swing to take up and die away, and the trail of a turn to settle. */
const TAKE_UP = 0.12;
const TRAIL = 0.11;
/** The spring that lifts the deck: how quick (radians a second), and how little it overshoots. */
const SPRING = 9;
const DAMPING = 0.72;

export type ArmsFrame = {
    /** The view's size in pixels. */
    width: number;
    height: number;
    /** How far the feet have walked, in all. */
    walked: number;
    /** Which way the head faces. */
    yaw: number;
    pitch: number;
    /** How high the eyes are, in the world. */
    eye: number;
    /** Less motion: no swing, breath, trail or build, and the deck is simply there. */
    still: boolean;
    /** Nothing of you is drawn on the way between places. */
    hidden: boolean;
};

export type { DeckPower } from './presence';

export type ArmsView = {
    /** The corners of the deck's screen on the view, in pixels: top left, then clockwise. */
    corners: [number, number][];
    power: DeckPower;
    /** Where the deck's emitter is on the view, in pixels: what it fires leaves from here. */
    emitter: [number, number];
    /** A shot left the emitter this frame. */
    shot: boolean;
};

/** Seconds the emitter's flash takes to fade. */
const FLASH = 0.18;

type PartProps = {
    scene: SceneContext;
    shaders: ShaderLibrary;
    name: string;
    voxels: ArmVoxel[];
};

/** One part of one arm: a thin-instanced mesh of its voxels. */
class Part extends Lifecycle {
    private readonly mesh: Mesh;
    private readonly material: ShaderMaterial;
    private readonly colours: Float32Array;
    private readonly count: number;
    private shown = true;

    constructor(props: PartProps) {
        super();
        const { scene, shaders, name, voxels } = props;
        this.count = voxels.length;
        const matrices = new Float32Array(this.count * 16);
        this.colours = new Float32Array(this.count * 4);
        voxels.forEach(({ at, colour, open, glow, along }, i) => {
            const side = 1 / DETAIL;
            // how far along the arm it is rides in the matrix's free corner (the shader reads it)
            matrices.set([side, 0, 0, along, 0, side, 0, 0, 0, 0, side, 0, ...at, 1], i * 16);
            this.colours.set([...colour, glow ? 2 : open], i * 4);
        });
        this.mesh = createBox(scene.surface.engine, { size: 1 });
        this.mesh.name = name;
        this.mesh.pickable = false;
        // after the world and its glass: it is nearer than any of it
        this.mesh.renderOrder = 200;
        this.material = createShaderMaterial({
            name,
            ...shaders.get('arms'),
            attributes: ['position', 'normal'],
            uniforms: [
                { name: 'axisX', type: 'vec3<f32>', defaultValue: [ARM_VOXEL, 0, 0] },
                { name: 'axisY', type: 'vec3<f32>', defaultValue: [0, ARM_VOXEL, 0] },
                { name: 'axisZ', type: 'vec3<f32>', defaultValue: [0, 0, ARM_VOXEL] },
                { name: 'origin', type: 'vec3<f32>', defaultValue: [0, 0, -1] },
                { name: 'lens', type: 'vec2<f32>', defaultValue: [1, 1] },
                { name: 'formed', type: 'f32', defaultValue: BUILT },
                { name: 'formLength', type: 'f32', defaultValue: FORM.full.build },
                { name: 'power', type: 'f32', defaultValue: 2 },
                { name: 'shot', type: 'f32', defaultValue: 0 }
            ],
            backFaceCulling: true
        });
        this.mesh.material = this.material;
        setThinInstances(this.mesh, matrices, this.count);
        setThinInstanceColors(this.mesh, this.colours);
        addToScene(scene, this.mesh);
        this.ownSubscriber(() => removeFromScene(scene, this.mesh));
    }

    show = (shown: boolean) => {
        if (shown === this.shown) return;
        this.shown = shown;
        setThinInstanceCount(this.mesh, shown ? this.count : 0);
        // colours first synced at count 0 are marked sent with none: send them again
        if (shown) setThinInstanceColors(this.mesh, this.colours);
    };

    place = ({ origin, x, y, z }: ArmPose, lens: [number, number]) => {
        const sized = (v: readonly number[]) => v.map((n) => n * ARM_VOXEL);
        setShaderUniform(this.material, 'origin', origin);
        setShaderUniform(this.material, 'axisX', sized(x));
        setShaderUniform(this.material, 'axisY', sized(y));
        setShaderUniform(this.material, 'axisZ', sized(z));
        setShaderUniform(this.material, 'lens', lens);
    };

    /** Seconds into the build (or `BUILT`), how long its front takes, and the deck's power. */
    form = (formed: number, length: number, power: number) => {
        setShaderFloat(this.material, 'formed', formed);
        setShaderFloat(this.material, 'formLength', length);
        setShaderFloat(this.material, 'power', power);
    };

    /** How bright what is lit in it flares, for a shot (0 none). */
    flash = (shot: number) => setShaderFloat(this.material, 'shot', shot);
}

type LimbProps = {
    scene: SceneContext;
    shaders: ShaderLibrary;
    side: Side;
    /** Makes the parts of the limb; the default calls `new`. */
    make?: Make;
};

type ArmProps = LimbProps;

/** One arm: its forearm and its hand. */
class Arm extends Lifecycle {
    protected readonly make: Make;
    private readonly parts: { forearm: Part; hand: Part };

    constructor(props: ArmProps) {
        super();
        this.make = props.make ?? construct;
        const { scene, shaders, side } = props;
        const { forearm, hand } = armVoxels(side);
        this.parts = {
            forearm: this.make(Part, { scene, shaders, name: `arm-${side}`, voxels: forearm }),
            hand: this.make(Part, { scene, shaders, name: `hand-${side}`, voxels: hand })
        };
        this.own(this.parts.forearm);
        this.own(this.parts.hand);
    }

    show = (shown: boolean) => {
        this.parts.forearm.show(shown);
        this.parts.hand.show(shown);
    };

    place = (pose: { forearm: ArmPose; hand: ArmPose }, lens: [number, number]) => {
        this.parts.forearm.place(pose.forearm, lens);
        this.parts.hand.place(pose.hand, lens);
    };

    form = (formed: number, length: number, power: number) => {
        this.parts.forearm.form(formed, length, power);
        this.parts.hand.form(formed, length, power);
    };

    /** The deck's lights flare as it fires. */
    flash = (shot: number) => this.parts.forearm.flash(shot);
}

type LegProps = LimbProps;

/** One leg: its thigh, its shin and its boot. */
class Leg extends Lifecycle {
    protected readonly make: Make;
    private readonly parts: Record<keyof LegParts, Part>;

    constructor(props: LegProps) {
        super();
        this.make = props.make ?? construct;
        const { scene, shaders, side } = props;
        const voxels = legVoxels(side);
        this.parts = {
            thigh: this.make(Part, { scene, shaders, name: `thigh-${side}`, voxels: voxels.thigh }),
            shin: this.make(Part, { scene, shaders, name: `shin-${side}`, voxels: voxels.shin }),
            boot: this.make(Part, { scene, shaders, name: `boot-${side}`, voxels: voxels.boot })
        };
        for (const part of Object.values(this.parts)) this.own(part);
    }

    show = (shown: boolean) => {
        for (const part of Object.values(this.parts)) part.show(shown);
    };

    place = (pose: LegParts, lens: [number, number]) => {
        for (const key of ['thigh', 'shin', 'boot'] as const) this.parts[key].place(pose[key], lens);
    };

    form = (formed: number, length: number, power: number) => {
        for (const part of Object.values(this.parts)) part.form(formed, length, power);
    };
}

/** Units a second up or down the eyes go, falling flat out (and how much is a trip, not a fall). */
const FALLING = 12;
const PUT = 3;
/** Seconds for the sense of rising or falling to take up. */
const AIR_TAKE_UP = 0.15;

export type ViewModelProps = {
    /** Makes the parts this builds for itself; the default calls `new`. */
    make?: Make;
    scene: SceneContext;
    shaders: ShaderLibrary;
    /** Whether the arms are in view and the deck powered; a fresh one if none is handed in. */
    presence?: ArmsPresence;
    /** What the arms do; a fresh one if none is handed in. */
    actor?: ArmActor;
    /** What the legs do; a fresh one if none is handed in. */
    legActor?: LegActor;
};

export class ViewModel extends Lifecycle {
    protected readonly make: Make;
    private readonly left: Arm;
    private readonly right: Arm;
    private readonly presence: ArmsPresence;
    private time = 0;
    private walked: number | undefined;
    private phase = 0;
    private speed = 0;
    private heading: [number, number] | undefined;
    private sway: [number, number] = [0, 0];
    /** The deck lifted to be read: a spring, where and how fast. */
    private readonly lift = { at: 0, speed: 0, wanted: 0 };
    private readonly actor: ArmActor;
    private readonly legActor: LegActor;
    private readonly legs: Record<Side, Leg>;
    /** How high the eyes were, and how fast they rise (or fall), smoothed. */
    private eye: number | undefined;
    private rising = 0;
    /** Where an aimed act points, on the page (shares of its width and height). */
    private target: readonly [number, number] = [0.5, 0.45];
    private flare = 0;

    constructor(props: ViewModelProps) {
        super();
        this.make = props.make ?? construct;
        const { scene, shaders } = props;
        this.presence = props.presence ?? this.make(ArmsPresence);
        this.actor = props.actor ?? this.make(ArmActor);
        this.legActor = props.legActor ?? this.make(LegActor);
        this.left = this.make(Arm, { scene, shaders, side: 'left', make: this.make });
        this.own(this.left);
        this.right = this.make(Arm, { scene, shaders, side: 'right', make: this.make });
        this.own(this.right);
        this.legs = {
            left: this.make(Leg, { scene, shaders, side: 'left', make: this.make }),
            right: this.make(Leg, { scene, shaders, side: 'right', make: this.make })
        };
        this.own(this.legs.left);
        this.own(this.legs.right);
    }

    /** What the legs are doing. */
    get moving() {
        return this.legActor.state;
    }

    /**
     * The body moves: legs and arms together over what is vaulted, leapt, dropped from, slid under,
     * climbed; falling, the legs hang and the arms are flung up. The arms start their act when
     * the legs start the move (which may wait on the one under way), and keep to what they are
     * doing if it is of something typed (a shot is not cut off by a leap).
     */
    move = (name: LegMoveName, seconds?: number) => this.legActor.move(name, seconds);

    /** The arms go with a move the legs have just begun. */
    private follow = (begun: { name: LegMoveName; seconds: number } | undefined) => {
        if (!begun || begun.name === 'fall') return;
        const doing = this.actor.state;
        if (doing === 'still' || (MOVING_ACTS as readonly string[]).includes(doing)) this.actor.act(begun.name, undefined, begun.seconds);
    };

    /** Where the arms are in their coming into view. */
    get state() {
        return this.presence.state;
    }

    /** A new visit: the next time the arms are seen, the whole build again. */
    reset = () => this.presence.reset();

    /** Bring the deck up to be read, or let it down. */
    raise = (up: boolean) => (this.lift.wanted = up ? 1 : 0);

    /** Do something with the arms; an aimed act points at `at` on the page (shares of it). */
    act = (name: ArmActName, at?: readonly [number, number]) => {
        if (at) this.target = at;
        this.actor.act(name);
    };

    /**
     * One frame. Gives the corners of the deck's screen on the view, in pixels, for the page to
     * lay its words on, and whether the deck is on; nothing while the arms are not drawn.
     */
    update = (dt: number, frame: ArmsFrame): ArmsView | undefined => {
        const { width, height, still, hidden } = frame;
        this.stride(dt, frame);
        const forming = this.presence.update(dt, hidden, still);
        for (const part of [this.left, this.right, this.legs.left, this.legs.right]) part.form(forming.formed, forming.length, forming.power);
        this.left.show(!hidden);
        this.right.show(!hidden);
        // off between places: whatever the legs were doing is over
        if (hidden) this.legActor.clear();
        const going = this.legActor.step(dt);
        this.follow(this.legActor.began());
        if (hidden || !width || !height) {
            this.legs.left.show(false);
            this.legs.right.show(false);
            return undefined;
        }
        const aspect = width / height;
        const fov = armsLens(aspect);
        const move = this.actor.step(dt, still);
        const shot = this.actor.shot(dt);
        this.flare = shot ? 1 : Math.max(0, this.flare - dt / FLASH);
        this.left.flash(this.flare);
        const body: Body = {
            fov,
            aspect,
            phase: this.phase,
            pace: still ? 0 : this.speed,
            time: still ? 0 : this.time,
            sway: still ? [0, 0] : this.sway,
            raised: this.lift.at,
            act: { ...move, aim: pointing(this.target, fov, aspect) },
            air: still || this.legActor.state !== 'fall' ? 0 : this.rising
        };
        const t = Math.tan(fov / 2);
        const lens: [number, number] = [1 / (t * aspect), 1 / t];
        const left = armPose('left', body);
        this.left.place(left, lens);
        this.right.place(armPose('right', body), lens);
        for (const side of ['left', 'right'] as const) {
            const legBody = { move: still ? undefined : going };
            const pose = legPose(side, legBody, still);
            const seen = legShown(pose, legBody, fov, aspect);
            this.legs[side].show(seen);
            if (seen) this.legs[side].place(pose, lens);
        }
        const view = { fov, width, height };
        return {
            corners: screenCorners(left.forearm, view),
            power: forming.deck,
            emitter: onPage(left.forearm, [...EMITTER], view),
            shot
        };
    };

    private stride = (dt: number, { walked, yaw, pitch, eye, still }: ArmsFrame) => {
        this.time += dt;
        // how fast the eyes rise or fall; a jump of them in a frame is being put somewhere
        const climbed = this.eye === undefined ? 0 : eye - this.eye;
        this.eye = eye;
        const rate = dt > 0 && Math.abs(climbed) < PUT ? climbed / dt / FALLING : 0;
        const air = Math.max(-1, Math.min(1, rate));
        this.rising += (air - this.rising) * (1 - Math.exp(-dt / AIR_TAKE_UP));
        const step = this.walked === undefined ? 0 : Math.max(0, walked - this.walked);
        this.walked = walked;
        const speed = dt > 0 ? Math.min(RUNNING, step / dt / WALK) : 0;
        this.speed += (speed - this.speed) * (1 - Math.exp(-dt / TAKE_UP));
        this.phase += (step / STEP) * Math.PI;

        const [wasYaw, wasPitch] = this.heading ?? [yaw, pitch];
        this.heading = [yaw, pitch];
        const turned = Math.atan2(Math.sin(yaw - wasYaw), Math.cos(yaw - wasYaw));
        const keep = Math.exp(-dt / TRAIL);
        const hold = (v: number) => Math.max(-0.35, Math.min(0.35, v));
        // the yaw grows turning left in this world: the arms are left behind the other way
        this.sway = [hold((this.sway[0] - turned) * keep), hold((this.sway[1] + pitch - wasPitch) * keep)];

        for (const spring of [this.lift]) {
            if (still) {
                spring.at = spring.wanted;
                spring.speed = 0;
                continue;
            }
            // in small steps, so a long frame cannot set it ringing
            for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) {
                const h = Math.min(left, 1 / 120);
                const pull = SPRING * SPRING * (spring.wanted - spring.at) - 2 * DAMPING * SPRING * spring.speed;
                spring.speed += pull * h;
                spring.at += spring.speed * h;
            }
        }
    };
}
