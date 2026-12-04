import {
	addToScene,
	createBox,
	createShaderMaterial,
	removeFromScene,
	setShaderFloat,
	setThinInstanceColors,
	setThinInstanceCount,
	setThinInstances,
	type Mesh,
	type SceneContext,
	type ShaderMaterial
} from '@babylonjs/lite';
import { DisposableManager } from '$lib/engine/shared/disposable';
import { translationToArray } from '$lib/engine/shared/math';
import type { ShaderManager } from '$lib/engine/shaders/manager';
import { CITADEL, footprintUniforms, shelfHeight, shoreDistance } from './citadel';
import { applyStorm, STORM_UNIFORMS, type StormState } from './storm';

export const SPRAY_COUNT = 6000;
export const SPRAY_VOXEL_SIZE = 0.45;
/** Rock height the sea has to reach to break here. */
const BREAK_HEIGHT = 1;

/**
 * Where the surf breaks going out from footing `f` along `angle`, if it does before
 * running into another footing's rock.
 */
const waterline = (f: (typeof CITADEL.footprint)[number], angle: number) => {
	const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
	for (let r = f.radius + 0.5; r < f.radius + CITADEL.shelf.reach; r += 0.5) {
		const x = f.x + dx * r;
		const z = f.z + dz * r;
		if (shoreDistance(x, z) <= 0) return undefined;
		if ((shelfHeight(Math.round(x), Math.round(z)) ?? -Infinity) <= BREAK_HEIGHT) return [x, z];
	}
	return undefined;
};

/**
 * Fixed spray emitters where the sea meets the rock. The GPU animates them;
 * the CPU only decides where each one lives and its per-particle parameters, packed into
 * the instance colour stream as (outward normal x, outward normal z, seed, speed lane).
 */
export const generateSprayEmitters = (count = SPRAY_COUNT, random: () => number = Math.random) => {
	const matrices = new Float32Array(count * 16);
	const colors = new Float32Array(count * 4);
	const { footprint } = CITADEL;
	for (let i = 0; i < count;) {
		const f = footprint[Math.floor(random() * footprint.length) % footprint.length];
		const angle = random() * Math.PI * 2;
		const at = waterline(f, angle);
		if (!at) continue;
		translationToArray(at[0], 0, at[1], matrices, i * 16);
		colors.set([Math.cos(angle), Math.sin(angle), random(), random()], i * 4);
		i++;
	}
	return { matrices, colors, count };
};

export class SprayManager {
	private readonly disposable = new DisposableManager();
	private readonly mesh: Mesh;
	private readonly material: ShaderMaterial;
	private readonly total: number;
	private time = 0;

	constructor({ scene, shaders }: { scene: SceneContext; shaders: ShaderManager }) {
		this.mesh = createBox(scene.surface.engine, { size: 1 });
		this.mesh.name = 'spray';
		this.mesh.pickable = false;
		this.material = createShaderMaterial({
			name: 'spray',
			...shaders.get('spray'),
			attributes: ['position', 'normal'],
			uniforms: [
				'view',
				'viewProjection',
				{ name: 'time', type: 'f32' },
				{ name: 'voxelSize', type: 'f32', defaultValue: SPRAY_VOXEL_SIZE },
				...footprintUniforms(),
				...STORM_UNIFORMS
			]
		});
		this.mesh.material = this.material;

		const { matrices, colors, count } = generateSprayEmitters();
		this.total = count;
		setThinInstances(this.mesh, matrices, count);
		setThinInstanceColors(this.mesh, colors);

		addToScene(scene, this.mesh);
		this.disposable.addSubscriber(() => removeFromScene(scene, this.mesh));
	}

	update = (dt: number, storm: StormState) => {
		this.time += dt;
		setShaderFloat(this.material, 'time', this.time);
		applyStorm(this.material, storm);
	};

	setActive = (active: boolean) => setThinInstanceCount(this.mesh, active ? this.total : 0);

	dispose = () => this.disposable.dispose();
}
