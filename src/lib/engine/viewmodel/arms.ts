/**
 * The visitor's arms drawn in front of everything, in the view's own space (the `arms` shader):
 * the voxels are laid down once, and each frame only the placements are sent, of each arm's
 * forearm and hand. As they come into view they are built in, then the deck powers on
 * (`ArmsPresence`).
 */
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
import { BUILT } from '../effects/build';
import type { ShaderManager } from '../shaders/manager';
import { DisposableManager } from '../shared/disposable';
import { FORM } from './form';
import { ArmActor, type ArmActName } from './acts';
import { armVoxels, DETAIL, EMITTER, type ArmVoxel, type Side } from './model';
import { ArmsPresence, type DeckPower } from './presence';
import {
	ARM_VOXEL,
	armPose,
	onPage,
	pointing,
	armsLens,
	RUNNING,
	screenCorners,
	type ArmPose,
	type Body
} from './pose';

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

/** One part of one arm: a thin-instanced mesh of its voxels. */
class Part {
	private readonly disposable = new DisposableManager();
	private readonly mesh: Mesh;
	private readonly material: ShaderMaterial;
	private readonly colours: Float32Array;
	private readonly count: number;
	private shown = true;

	constructor(scene: SceneContext, shaders: ShaderManager, name: string, voxels: ArmVoxel[]) {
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
		this.disposable.addSubscriber(() => removeFromScene(scene, this.mesh));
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

	dispose = () => this.disposable.dispose();
}

/** One arm: its forearm and its hand. */
class Arm {
	private readonly disposable = new DisposableManager();
	private readonly parts: { forearm: Part; hand: Part };

	constructor(scene: SceneContext, shaders: ShaderManager, side: Side) {
		const { forearm, hand } = armVoxels(side);
		this.parts = {
			forearm: new Part(scene, shaders, `arm-${side}`, forearm),
			hand: new Part(scene, shaders, `hand-${side}`, hand)
		};
		this.disposable.add(this.parts.forearm);
		this.disposable.add(this.parts.hand);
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

	dispose = () => this.disposable.dispose();
}

export class ViewArms {
	private readonly disposable = new DisposableManager();
	private readonly left: Arm;
	private readonly right: Arm;
	private readonly presence = new ArmsPresence();
	private time = 0;
	private walked: number | undefined;
	private phase = 0;
	private speed = 0;
	private heading: [number, number] | undefined;
	private sway: [number, number] = [0, 0];
	/** The deck lifted to be read: a spring, where and how fast. */
	private readonly lift = { at: 0, speed: 0, wanted: 0 };
	private readonly actor = new ArmActor();
	/** Where an aimed act points, on the page (shares of its width and height). */
	private target: readonly [number, number] = [0.5, 0.45];
	private flare = 0;

	constructor({ scene, shaders }: { scene: SceneContext; shaders: ShaderManager }) {
		this.left = new Arm(scene, shaders, 'left');
		this.disposable.add(this.left);
		this.right = new Arm(scene, shaders, 'right');
		this.disposable.add(this.right);
	}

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
		for (const arm of [this.left, this.right])
			arm.form(forming.formed, forming.length, forming.power);
		this.left.show(!hidden);
		this.right.show(!hidden);
		if (hidden || !width || !height) return undefined;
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
			act: { ...move, aim: pointing(this.target, fov, aspect) }
		};
		const t = Math.tan(fov / 2);
		const lens: [number, number] = [1 / (t * aspect), 1 / t];
		const left = armPose('left', body);
		this.left.place(left, lens);
		this.right.place(armPose('right', body), lens);
		const view = { fov, width, height };
		return {
			corners: screenCorners(left.forearm, view),
			power: forming.deck,
			emitter: onPage(left.forearm, [...EMITTER], view),
			shot
		};
	};

	private stride = (dt: number, { walked, yaw, pitch, still }: ArmsFrame) => {
		this.time += dt;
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
		this.sway = [
			hold((this.sway[0] - turned) * keep),
			hold((this.sway[1] + pitch - wasPitch) * keep)
		];

		for (const spring of [this.lift]) {
			if (still) {
				spring.at = spring.wanted;
				spring.speed = 0;
				continue;
			}
			// in small steps, so a long frame cannot set it ringing
			for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) {
				const h = Math.min(left, 1 / 120);
				const pull =
					SPRING * SPRING * (spring.wanted - spring.at) - 2 * DAMPING * SPRING * spring.speed;
				spring.speed += pull * h;
				spring.at += spring.speed * h;
			}
		}
	};

	dispose = () => this.disposable.dispose();
}
