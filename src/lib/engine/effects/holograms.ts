/**
 * Holograms: sheets of moving light hung in the air, each in its colour, added over whatever is
 * behind. Not blocks (they are light); the `holo` shader draws what is on them.
 */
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
import type { ShaderManager } from '../shaders/manager';
import { DisposableManager } from '../shared/disposable';
import type { Vec3Tuple } from '../shared/math';

export type Hologram = {
	/** Its middle. */
	at: Vec3Tuple;
	/** The way it looks (a step on the ground). */
	facing: readonly [number, number];
	wide: number;
	high: number;
	tint: Rgb;
};

/** Each as a matrix: across it, up it and out of it, its colour in the spare row. */
export const hologramMatrices = (holograms: readonly Hologram[]) => {
	const matrices = new Float32Array(holograms.length * 16);
	holograms.forEach(({ at, facing, wide, high, tint }, i) => {
		const n = Math.hypot(facing[0], facing[1]);
		const [fx, fz] = [facing[0] / n, facing[1] / n];
		matrices.set([fx * 0.05, 0, fz * 0.05, tint[0]], i * 16);
		matrices.set([0, high, 0, tint[1]], i * 16 + 4);
		matrices.set([-fz * wide, 0, fx * wide, tint[2]], i * 16 + 8);
		matrices.set([at[0], at[1], at[2], 1], i * 16 + 12);
	});
	return matrices;
};

export class Holograms {
	private readonly disposable = new DisposableManager();
	private readonly mesh: Mesh;
	private readonly material: ShaderMaterial;
	private readonly count: number;
	private time = 0;

	constructor({
		scene,
		shaders,
		name,
		holograms
	}: {
		scene: SceneContext;
		shaders: ShaderManager;
		name: string;
		holograms: readonly Hologram[];
	}) {
		this.mesh = createBox(scene.surface.engine, { size: 1 });
		this.mesh.name = name;
		this.mesh.pickable = false;
		this.mesh.renderOrder = 180;
		this.material = createShaderMaterial({
			name,
			...shaders.get('holo'),
			attributes: ['position', 'normal'],
			uniforms: ['view', 'viewProjection', { name: 'time', type: 'f32' }],
			needAlphaBlending: true,
			blendMode: 'additive',
			depthWrite: false,
			backFaceCulling: true
		});
		this.mesh.material = this.material;
		this.count = holograms.length;
		setThinInstances(this.mesh, hologramMatrices(holograms), this.count);
		addToScene(scene, this.mesh);
		this.disposable.addSubscriber(() => removeFromScene(scene, this.mesh));
	}

	setActive = (active: boolean) => setThinInstanceCount(this.mesh, active ? this.count : 0);

	update = (dt: number) => {
		this.time += dt;
		setShaderFloat(this.material, 'time', this.time);
	};

	dispose = () => this.disposable.dispose();
}
