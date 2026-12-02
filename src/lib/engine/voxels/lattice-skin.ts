import {
	addToScene,
	createShaderMaterial,
	removeFromScene,
	setShaderFloat,
	setShaderUniform,
	setThinInstanceCount,
	setThinInstances,
	type Mesh,
	type SceneContext,
	type ShaderMaterial
} from '@babylonjs/lite';
import type { Rgb } from '$lib/content/locations';
import type { Vec3Tuple } from '../shared/math';
import { DisposableManager } from '../shared/disposable';
import type { ShaderManager } from '../shaders/manager';
import { packCells, type Cell } from './lattice';
import type { VoxelManager } from './manager';

/** The portal colours a skin can carry: `tint0..tint4`, each a colour and how reached for it is. */
export const TINTS = 5;

/**
 * Every cell that wears one skin, drawn as a single thin-instanced mesh: however many
 * spires and tendrils there are, they are one draw call. The shader moves them (see
 * `lattice.vertex.wgsl`); this only holds the cells and the few knobs the skin has.
 */
export class LatticeSkin {
	private readonly disposable = new DisposableManager();
	private readonly mesh: Mesh;
	private readonly material: ShaderMaterial;
	private readonly total: number;
	private time = 0;

	constructor({
		scene,
		shaders,
		voxelManager,
		cells,
		accent,
		name = 'lattice',
		sway = 14,
		lost = 1,
		ceiling = 290
	}: {
		scene: SceneContext;
		shaders: ShaderManager;
		voxelManager: VoxelManager;
		cells: readonly Cell[];
		accent: Rgb;
		name?: string;
		/** How far the far end of a structure drifts, in world units. */
		sway?: number;
		/** 0..1: how completely the far end gives itself to the fog. */
		lost?: number;
		/** The height at which a structure is wholly given to the fog. */
		ceiling?: number;
	}) {
		this.mesh = voxelManager.getVoxel(name);
		this.material = createShaderMaterial({
			name,
			...shaders.get('lattice'),
			attributes: ['position', 'normal'],
			uniforms: [
				'view',
				'viewProjection',
				'cameraPosition',
				{ name: 'time', type: 'f32' },
				{ name: 'sway', type: 'f32', defaultValue: sway },
				{ name: 'lost', type: 'f32', defaultValue: lost },
				{ name: 'chaos', type: 'f32', defaultValue: 0 },
				{ name: 'chaosFocus', type: 'vec3<f32>', defaultValue: [0, 0, 0] },
				{ name: 'ceiling', type: 'f32', defaultValue: ceiling },
				{ name: 'accent', type: 'vec4<f32>', defaultValue: [...accent, 1] },
				...Array.from({ length: TINTS }, (_, i) => ({
					name: `tint${i}`,
					type: 'vec4<f32>' as const,
					defaultValue: [0, 0, 0, 0]
				}))
			],
			backFaceCulling: true
		});
		this.mesh.material = this.material;
		const { matrices, count } = packCells(cells);
		this.total = count;
		setThinInstances(this.mesh, matrices, count);
		addToScene(scene, this.mesh);
		this.disposable.addSubscriber(() => removeFromScene(scene, this.mesh));
	}

	get count() {
		return this.total;
	}

	/** Colour and focus (0..1) of each portal, by the portal's number. */
	setTints = (tints: readonly [number, number, number, number][]) =>
		tints.slice(0, TINTS).forEach((t, i) => setShaderUniform(this.material, `tint${i}`, t));

	/** How far the skin is undone (0 whole, 1 gone), carried round `focus`. */
	setChaos = (amount: number, focus: Vec3Tuple) => {
		setShaderFloat(this.material, 'chaos', amount);
		setShaderUniform(this.material, 'chaosFocus', focus);
	};

	setAccent = (accent: Rgb) => setShaderUniform(this.material, 'accent', [...accent, 1]);

	setActive = (active: boolean) => setThinInstanceCount(this.mesh, active ? this.total : 0);

	update = (dt: number) => {
		this.time += dt;
		setShaderFloat(this.material, 'time', this.time);
	};

	dispose = () => this.disposable.dispose();
}
