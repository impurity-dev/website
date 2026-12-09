import {
	addToScene,
	createBox,
	createShaderMaterial,
	removeFromScene,
	setShaderFloat,
	setShaderUniform,
	setShaderVector3,
	setThinInstanceCount,
	setThinInstances,
	type Mesh,
	type SceneContext,
	type ShaderMaterial
} from '@babylonjs/lite';
import type { WatcherSnapshot } from './watcher';
import type { BeamShape } from '$lib/engine/effects/beam';
import { add3, len3, scale3, sub3 } from '$lib/engine/voxels/shapes';
import { DisposableManager } from '$lib/engine/shared/disposable';
import { composeToArray, type Vec3Tuple } from '$lib/engine/shared/math';
import type { ShaderManager } from '$lib/engine/shaders/manager';
import {
	EYE_SCALE,
	IN_YOUR_PATH,
	irisOffset,
	PERCHES,
	placeEye,
	screenToWorld,
	searchPoint,
	type ScreenPoint,
	type View
} from '$lib/engine/scene/framing';
import type { HostEye } from '$lib/engine/scene/realm';
import { AT_REST, easeMood, eyeMood, type EyeMood } from './eye-mood';

export enum EyePart {
	Ring = 0,
	Socket = 1,
	Iris = 2,
	Pupil = 3,
	Lid = 4,
	Tendril = 5
}

export type EyeVoxel = {
	part: EyePart;
	/** Eye radii (beam: x = angle fraction, y = spread fraction). */
	p: Vec3Tuple;
	size: number;
	seed: number;
};

const STEP = 0.065;
const IRIS_RADIUS = 0.33;
const SOCKET_RADIUS = 0.74;
const TENDRILS = 16;

/** Every block of the eye, in a unit-radius local frame facing +Z. */
export const generateEyeVoxels = (random: () => number = Math.random): EyeVoxel[] => {
	const voxels: EyeVoxel[] = [];
	const add = (part: EyePart, x: number, y: number, z: number, size = STEP * 0.92) =>
		voxels.push({ part, p: [x, y, z], size, seed: random() });

	const cells = Math.ceil(1 / STEP);
	for (let i = -cells; i <= cells; i++) {
		for (let j = -cells; j <= cells; j++) {
			const [x, y] = [i * STEP, j * STEP];
			const r = Math.hypot(x, y);
			if ((r > 0.9 && r <= 1.02) || (r > SOCKET_RADIUS && r <= 0.82)) add(EyePart.Ring, x, y, 0);
			if (r <= SOCKET_RADIUS) {
				add(EyePart.Socket, x, y, -0.06);
				add(EyePart.Lid, x, y, 0.2);
			}
		}
	}
	// a finer grid for the iris and its slit
	const fine = STEP * 0.7;
	const reach = Math.ceil(IRIS_RADIUS / fine);
	for (let i = -reach; i <= reach; i++) {
		for (let j = -reach; j <= reach; j++) {
			const [x, y] = [i * fine, j * fine];
			if (Math.hypot(x, y) > IRIS_RADIUS) continue;
			add(EyePart.Iris, x, y, 0.05, fine * 0.95);
			if (Math.hypot(x / 0.07, y / (IRIS_RADIUS * 0.86)) <= 1) add(EyePart.Pupil, x, y, 0.11, fine);
		}
	}
	// roots reaching out of the rim into whatever it forms from
	for (let t = 0; t < TENDRILS; t++) {
		let angle = (t / TENDRILS) * Math.PI * 2 + random() * 0.3;
		const length = 6 + Math.floor(random() * 9);
		const bend = (random() - 0.5) * 0.12;
		for (let k = 0; k < length; k++) {
			angle += bend;
			const r = 1.08 + k * 0.085;
			const thickness = STEP * 1.5 * (1 - (k / length) * 0.7);
			add(EyePart.Tendril, Math.cos(angle) * r, Math.sin(angle) * r, -k * 0.03, thickness);
		}
	}
	return voxels;
};

/** Part and seed ride in the matrix's spare fourth row. */
export const packEye = (voxels: readonly EyeVoxel[]) => {
	const matrices = new Float32Array(voxels.length * 16);
	voxels.forEach(({ part, p, size, seed }, i) => {
		const o = i * 16;
		composeToArray([size, size, size], [0, 0, 0, 1], p, matrices, o);
		matrices[o + 3] = part;
		matrices[o + 7] = seed;
	});
	return { matrices, count: voxels.length };
};

/** Seconds a drawn eye takes to form once it is let be seen. */
const FORMING = 2.5;

export type EyeFrame = {
	snapshot: WatcherSnapshot | undefined;
	view: View;
	host?: HostEye;
};

/**
 * Draws the Watcher in whichever realm is showing. It hangs in front of the camera and
 * eases between moods; where a realm has its own eye, this only casts that eye's beam.
 */
export class WatcherEye {
	private readonly disposable = new DisposableManager();
	private readonly mesh: Mesh;
	private readonly material: ShaderMaterial;
	private readonly total: number;
	private time = 0;
	private current: EyeMood = AT_REST;
	private visible = false;
	/** How far a drawn host eye has formed: all of it, unless it has been put away. */
	private formed = 1;

	constructor({ scene, shaders }: { scene: SceneContext; shaders: ShaderManager }) {
		this.mesh = createBox(scene.surface.engine, { size: 1 });
		this.mesh.name = 'watcher';
		this.mesh.pickable = false;
		const vector = (name: string) => ({ name, type: 'vec3<f32>' as const });
		const scalar = (name: string) => ({ name, type: 'f32' as const });
		this.material = createShaderMaterial({
			name: 'watcher',
			...shaders.get('watcher'),
			attributes: ['position', 'normal'],
			uniforms: [
				'view',
				'viewProjection',
				scalar('time'),
				vector('eyeCentre'),
				vector('eyeRight'),
				vector('eyeUp'),
				vector('eyeNormal'),
				scalar('eyeSize'),
				{ name: 'gaze', type: 'vec2<f32>' },
				scalar('pupil'),
				scalar('assemble'),
				scalar('lid'),
				scalar('body')
			]
		});
		this.mesh.material = this.material;

		const { matrices, count } = packEye(generateEyeVoxels());
		this.total = count;
		setThinInstances(this.mesh, matrices, count);
		addToScene(scene, this.mesh);
		this.disposable.addSubscriber(() => removeFromScene(scene, this.mesh));
		setThinInstanceCount(this.mesh, 0);
	}

	get mood() {
		return this.current;
	}

	/** Put it out of the world altogether; it forms again when next it is let be seen. */
	hide = () => {
		this.current = AT_REST;
		this.formed = 0;
		this.visible = false;
		setThinInstanceCount(this.mesh, 0);
	};

	update = (dt: number, { snapshot, view, host }: EyeFrame): BeamShape | undefined => {
		this.time += dt;
		const wanted = eyeMood(snapshot);
		this.current = easeMood(this.current, wanted, dt);
		// a drawn host eye hangs in the world all the time, half open at rest
		const drawn = host?.drawn === true;
		this.formed = Math.min(1, this.formed + dt / FORMING);
		const mood = drawn
			? { ...this.current, assemble: this.formed, lid: Math.max(this.current.lid, 0.45) }
			: this.current;

		// another host's eye is already in the world, with nothing of ours to draw
		const visible = drawn || (host ? mood.beam : mood.assemble) > 0.02;
		if (visible !== this.visible) {
			this.visible = visible;
			setThinInstanceCount(this.mesh, visible ? this.total : 0);
		}
		if (!visible) return undefined;

		const intercepting = snapshot?.kind === 'intercept';
		const perch = intercepting
			? IN_YOUR_PATH
			: PERCHES[(snapshot?.appearance ?? 0) % PERCHES.length];
		const screen = host?.screen ?? perch;
		const placement =
			host?.placement ?? placeEye(view, perch, intercepting ? EYE_SCALE.intercept : EYE_SCALE.idle);

		const look = searchPoint(this.time);
		// when it stares, the beam falls just short of the lens rather than filling it
		const target: ScreenPoint = [
			look[0] * (1 - mood.stare),
			look[1] * (1 - mood.stare) - 0.45 * mood.stare
		];
		const depth = Math.hypot(...view.pose.target.map((v, i) => v - view.pose.position[i]));
		// a distant host eye reaches further toward the camera, or its beam is too small to see
		const reach = depth * (host ? 0.65 : 1) * (1 - 0.75 * mood.stare);
		const beamEnd = screenToWorld(view, target, Math.max(6, reach));

		const { material } = this;
		setShaderFloat(material, 'time', this.time);
		setShaderVector3(material, 'eyeCentre', placement.centre);
		setShaderVector3(material, 'eyeRight', placement.right);
		setShaderVector3(material, 'eyeUp', placement.up);
		setShaderVector3(material, 'eyeNormal', placement.normal);
		setShaderFloat(material, 'eyeSize', placement.size);
		setShaderUniform(material, 'gaze', irisOffset(screen, look, mood.stare));
		setShaderFloat(material, 'pupil', 1.35 - 0.8 * mood.stare);
		setShaderFloat(material, 'assemble', mood.assemble);
		setShaderFloat(material, 'lid', mood.lid);
		setShaderFloat(material, 'body', host && !drawn ? 0 : 1);

		if (mood.beam <= 0.02) return undefined;
		const apex = add3(placement.centre, scale3(placement.normal, placement.size * 0.3));
		return {
			apex,
			tip: beamEnd,
			radius: Math.max(2.5, len3(sub3(beamEnd, apex)) * 0.13),
			power: mood.beam * 0.75
		};
	};

	dispose = () => this.disposable.dispose();
}
