import {
	addToScene,
	createBox,
	createShaderMaterial,
	removeFromScene,
	setShaderFloat,
	setThinInstanceCount,
	setThinInstances,
	type Mesh,
	type SceneContext,
	type ShaderMaterial
} from '@babylonjs/lite';
import type { Rgb } from '$lib/content/locations';
import { DisposableManager } from '$lib/engine/shared/disposable';
import { composeToArray, type Vec3Tuple } from '$lib/engine/shared/math';
import type { ShaderManager } from '$lib/engine/shaders/manager';
import { facingBasis } from '$lib/engine/voxels/font';

/** Gothic arch: half width, height where the jambs end, height of the vortex's eye. */
export type ArchShape = { halfWidth: number; spring: number; eye: number };

export const PORTAL_ARCH: ArchShape = { halfWidth: 3.6, spring: 7, eye: 7.5 };

/** Height of the arch's point. */
export const archApex = ({ halfWidth, spring }: ArchShape) => spring + halfWidth * Math.sqrt(3);

/** Same test as `insideArch` in arch.wgsl. */
export const insideArch = (u: number, v: number, { halfWidth: w, spring }: ArchShape) => {
	if (v < 0 || Math.abs(u) > w) return false;
	if (v <= spring) return true;
	return Math.hypot(u + w, v - spring) < 2 * w && Math.hypot(u - w, v - spring) < 2 * w;
};

/** Points along the arch's outline (jambs, then both arcs up to the point). */
export const archOutline = (arch: ArchShape, step: number, inset = 0): [number, number][] => {
	const w = arch.halfWidth - inset;
	const points: [number, number][] = [];
	for (let v = 0; v <= arch.spring; v += step) points.push([-w, v], [w, v]);
	// Each arc is centred on the opposite jamb's springing point, radius 2w (+ inset correction).
	const r = 2 * arch.halfWidth - inset;
	const sweep = Math.PI / 3;
	const steps = Math.max(2, Math.ceil((r * sweep) / step));
	for (let i = 0; i <= steps; i++) {
		const a = (i / steps) * sweep;
		const u = -arch.halfWidth + r * Math.cos(a);
		const v = arch.spring + r * Math.sin(a);
		points.push([u, v], [-u, v]);
	}
	return points;
};

/** Planar (u, v) cells filling the arch, for the vortex. */
export const vortexCells = (arch: ArchShape, step: number): [number, number][] => {
	const cells: [number, number][] = [];
	const apex = archApex(arch);
	for (let u = -arch.halfWidth; u <= arch.halfWidth; u += step) {
		for (let v = 0; v <= apex; v += step) if (insideArch(u, v, arch)) cells.push([u, v]);
	}
	return cells;
};

const VORTEX_CELL = 0.42;
/** Seconds to spin up when chosen, and to settle afterwards. */
const SPIN_UP = 0.25;

/** One portal's swirling vortex (its frame and label live in the hub's voxel field). */
export class PortalVortex {
	private readonly disposable = new DisposableManager();
	private readonly mesh: Mesh;
	private readonly material: ShaderMaterial;
	private readonly total: number;
	private time = 0;
	private energy = 0;
	private charging = false;
	private waking = 0;
	/** Turned and poured so far: integrated, so changing speed never makes them jump. */
	private spin = 0;
	private flow = 0;

	constructor({
		scene,
		shaders,
		id,
		sill,
		normal,
		accent,
		arch = PORTAL_ARCH
	}: {
		scene: SceneContext;
		shaders: ShaderManager;
		id: string;
		/** World point at the middle of the arch's sill. */
		sill: Vec3Tuple;
		/** Direction the portal faces. */
		normal: Vec3Tuple;
		accent: Rgb;
		arch?: ArchShape;
	}) {
		const { right } = facingBasis(normal);
		this.mesh = createBox(scene.surface.engine, { size: 1 });
		this.mesh.name = `portal-${id}`;
		this.mesh.pickable = false;
		this.material = createShaderMaterial({
			name: `portal-${id}`,
			...shaders.get('portal'),
			attributes: ['position', 'normal'],
			uniforms: [
				'view',
				'viewProjection',
				{ name: 'time', type: 'f32' },
				{ name: 'energy', type: 'f32' },
				{ name: 'power', type: 'f32', defaultValue: 1 },
				{ name: 'spin', type: 'f32' },
				{ name: 'flow', type: 'f32' },
				{ name: 'arch', type: 'vec3<f32>', defaultValue: [arch.halfWidth, arch.spring, arch.eye] },
				{ name: 'portalCentre', type: 'vec3<f32>', defaultValue: sill },
				{ name: 'portalRight', type: 'vec3<f32>', defaultValue: right },
				{ name: 'portalNormal', type: 'vec3<f32>', defaultValue: normal },
				{ name: 'accent', type: 'vec3<f32>', defaultValue: accent }
			]
		});
		this.mesh.material = this.material;

		const cells = vortexCells(arch, VORTEX_CELL);
		const matrices = new Float32Array(cells.length * 16);
		const s = VORTEX_CELL * 0.85;
		cells.forEach(([u, v], i) =>
			composeToArray([s, s, s], [0, 0, 0, 1], [u, v, 0], matrices, i * 16)
		);
		this.total = cells.length;
		setThinInstances(this.mesh, matrices, this.total);

		addToScene(scene, this.mesh);
		this.disposable.addSubscriber(() => removeFromScene(scene, this.mesh));
	}

	/** Spin the vortex up (the viewer is about to dive through) or let it settle. */
	charge = (on: boolean) => {
		this.charging = on;
	};

	/** Stir the vortex part of the way (0..1): it is being reached for. */
	wake = (level: number) => {
		this.waking = level;
	};

	get charged() {
		return this.energy;
	}

	/** Turn its light down (1 = normal). */
	setPower = (power: number) => setShaderFloat(this.material, 'power', power);

	setActive = (active: boolean) => setThinInstanceCount(this.mesh, active ? this.total : 0);

	update = (dt: number) => {
		this.time += dt;
		const step = dt / SPIN_UP;
		const target = Math.max(this.charging ? 1 : 0, this.waking);
		this.energy += Math.max(-step, Math.min(step, target - this.energy));
		this.spin += dt * (2.2 + this.energy * 7);
		this.flow += dt * (3 + this.energy * 6);
		setShaderFloat(this.material, 'spin', this.spin);
		setShaderFloat(this.material, 'flow', this.flow);
		setShaderFloat(this.material, 'time', this.time);
		setShaderFloat(this.material, 'energy', this.energy);
	};

	dispose = () => this.disposable.dispose();
}
