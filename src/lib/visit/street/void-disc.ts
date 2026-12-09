/** The inside of the black hole (`void.ts`): the disc in its rim of debris, drawn by the `void` shader. */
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
import type { ShaderManager } from '$lib/engine/shaders/manager';
import { DisposableManager } from '$lib/engine/shared/disposable';
import { FLOOR, streetPoint } from './layout';
import { VOID, voidOpen } from './void';

/** The disc's matrix (Babylon layout): flat, the radius and its glow either way. */
export const voidMatrix = () => {
	const [x, y, z] = streetPoint(VOID.s, VOID.u, FLOOR + VOID.y);
	const side = VOID.radius * 2;
	return new Float32Array([side, 0, 0, 0, 0, 0.1, 0, 0, 0, 0, side, 0, x, y, z, 1]);
};

export class VoidDisc {
	private readonly disposable = new DisposableManager();
	private readonly mesh: Mesh;
	private readonly material: ShaderMaterial;
	private time = 0;
	private shown = false;

	constructor({ scene, shaders }: { scene: SceneContext; shaders: ShaderManager }) {
		this.mesh = createBox(scene.surface.engine, { size: 1 });
		this.mesh.name = 'void';
		this.mesh.pickable = false;
		this.material = createShaderMaterial({
			name: 'void',
			...shaders.get('void'),
			attributes: ['position', 'normal'],
			uniforms: [
				'view',
				'viewProjection',
				{ name: 'time', type: 'f32' },
				{ name: 'voidForm', type: 'f32', defaultValue: 0 }
			]
		});
		this.mesh.material = this.material;
		setThinInstances(this.mesh, voidMatrix(), 1);
		setThinInstanceCount(this.mesh, 0);
		addToScene(scene, this.mesh);
		this.disposable.addSubscriber(() => removeFromScene(scene, this.mesh));
	}

	/** Seconds since the shutter gave way (none: it has not), and time passing. */
	update = (dt: number, since: number | undefined) => {
		this.time += dt;
		const form = voidOpen(since);
		setShaderFloat(this.material, 'time', this.time);
		setShaderFloat(this.material, 'voidForm', form);
		const show = form > 0;
		if (show !== this.shown) setThinInstanceCount(this.mesh, show ? 1 : 0);
		this.shown = show;
	};

	setActive = (active: boolean) => {
		if (!active) {
			setThinInstanceCount(this.mesh, 0);
			this.shown = false;
		}
	};

	dispose = () => this.disposable.dispose();
}
