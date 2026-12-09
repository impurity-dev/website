/**
 * The visitor's arms drawn in front of everything, in the view's own space (the `arms` shader):
 * the voxels are laid down once, and each frame only the two arms' placements are sent.
 */
import {
	addToScene,
	createBox,
	createShaderMaterial,
	removeFromScene,
	setShaderUniform,
	setThinInstanceColors,
	setThinInstanceCount,
	setThinInstances,
	type Mesh,
	type SceneContext,
	type ShaderMaterial
} from '@babylonjs/lite';
import type { ShaderManager } from '../shaders/manager';
import { DisposableManager } from '../shared/disposable';
import { armVoxels, DETAIL, type Side } from './model';
import { ARM_VOXEL, armPose, RUNNING, screenCorners, type ArmPose, type Body } from './pose';

/** The scene's units walked in one step. */
const STEP = 6;
/** The scene's units a second at a walk. */
const WALK = 20;
/** Seconds for the swing to take up and die away, the trail of a turn to settle, and a lift. */
const TAKE_UP = 0.12;
const TRAIL = 0.11;
const LIFT = 0.45;

export type ArmsFrame = {
	fov: number;
	width: number;
	height: number;
	/** How far the feet have walked, in all. */
	walked: number;
	/** Which way the head faces. */
	yaw: number;
	pitch: number;
	/** Less motion: no swing, breath or trail, and the deck is simply there. */
	still: boolean;
	/** Nothing of you is drawn on the way between places. */
	hidden: boolean;
};

class Arm {
	private readonly disposable = new DisposableManager();
	private readonly mesh: Mesh;
	private readonly material: ShaderMaterial;
	private readonly colours: Float32Array;
	private readonly count: number;
	private shown = true;

	constructor(scene: SceneContext, shaders: ShaderManager, side: Side) {
		const voxels = armVoxels(side);
		this.count = voxels.length;
		const matrices = new Float32Array(this.count * 16);
		this.colours = new Float32Array(this.count * 4);
		voxels.forEach(({ at, colour, open, glow }, i) => {
			const side = 1 / DETAIL;
			matrices.set([side, 0, 0, 0, 0, side, 0, 0, 0, 0, side, 0, ...at, 1], i * 16);
			this.colours.set([...colour, glow ? 2 : open], i * 4);
		});
		this.mesh = createBox(scene.surface.engine, { size: 1 });
		this.mesh.name = `arm-${side}`;
		this.mesh.pickable = false;
		// after the world and its glass: it is nearer than any of it
		this.mesh.renderOrder = 200;
		this.material = createShaderMaterial({
			name: `arm-${side}`,
			...shaders.get('arms'),
			attributes: ['position', 'normal'],
			uniforms: [
				{ name: 'axisX', type: 'vec3<f32>', defaultValue: [ARM_VOXEL, 0, 0] },
				{ name: 'axisY', type: 'vec3<f32>', defaultValue: [0, ARM_VOXEL, 0] },
				{ name: 'axisZ', type: 'vec3<f32>', defaultValue: [0, 0, ARM_VOXEL] },
				{ name: 'origin', type: 'vec3<f32>', defaultValue: [0, 0, -1] },
				{ name: 'lens', type: 'vec2<f32>', defaultValue: [1, 1] }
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

	dispose = () => this.disposable.dispose();
}

export class ViewArms {
	private readonly disposable = new DisposableManager();
	private readonly left: Arm;
	private readonly right: Arm;
	private time = 0;
	private walked: number | undefined;
	private phase = 0;
	private pace = 0;
	private heading: [number, number] | undefined;
	private sway: [number, number] = [0, 0];
	private lift = 0;
	private wanted = false;

	constructor({ scene, shaders }: { scene: SceneContext; shaders: ShaderManager }) {
		this.left = new Arm(scene, shaders, 'left');
		this.disposable.add(this.left);
		this.right = new Arm(scene, shaders, 'right');
		this.disposable.add(this.right);
	}

	/** Bring the deck up to be read, or let it down. */
	raise = (up: boolean) => (this.wanted = up);

	/**
	 * One frame. Gives the corners of the deck's screen on the view, in pixels, for the page to
	 * lay its words on; nothing while the arms are not drawn.
	 */
	update = (dt: number, frame: ArmsFrame) => {
		const { fov, width, height, still, hidden } = frame;
		this.stride(dt, frame);
		this.left.show(!hidden);
		this.right.show(!hidden);
		if (hidden || !width || !height) return undefined;
		const body: Body = {
			fov,
			aspect: width / height,
			phase: this.phase,
			pace: still ? 0 : this.pace,
			time: still ? 0 : this.time,
			sway: still ? [0, 0] : this.sway,
			raised: this.lift
		};
		const t = Math.tan(fov / 2);
		const lens: [number, number] = [1 / (t * body.aspect), 1 / t];
		const left = armPose('left', body);
		this.left.place(left, lens);
		this.right.place(armPose('right', body), lens);
		return screenCorners(left, { fov, width, height });
	};

	private stride = (dt: number, { walked, yaw, pitch, still }: ArmsFrame) => {
		this.time += dt;
		const step = this.walked === undefined ? 0 : Math.max(0, walked - this.walked);
		this.walked = walked;
		const speed = dt > 0 ? Math.min(RUNNING, step / dt / WALK) : 0;
		this.pace += (speed - this.pace) * (1 - Math.exp(-dt / TAKE_UP));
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

		const to = this.wanted ? 1 : 0;
		const most = still ? 1 : dt / LIFT;
		this.lift += Math.max(-most, Math.min(most, to - this.lift));
	};

	dispose = () => this.disposable.dispose();
}
