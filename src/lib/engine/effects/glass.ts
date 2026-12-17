/**
 * Panes of window glass, see-through, placed by the page (a handful of them: the windows of a
 * train). Not voxels: glass is one smooth sheet.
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
import type { ShaderManager } from '#lib/engine/shaders/manager';
import { DisposableManager } from '#lib/engine/shared/disposable';

export type PaneGlassProps = {
	scene: SceneContext;
	shaders: ShaderManager;
	name: string;
	count: number;
};

export class PaneGlass {
	private readonly disposable = new DisposableManager();
	private readonly mesh: Mesh;
	private readonly material: ShaderMaterial;
	private time = 0;
	private shown = false;

	constructor(props: PaneGlassProps) {
		const { scene, shaders, name, count } = props;
		this.mesh = createBox(scene.surface.engine, { size: 1 });
		this.mesh.name = name;
		this.mesh.pickable = false;
		// after everything solid, so it can be laid over it
		this.mesh.renderOrder = 150;
		this.material = createShaderMaterial({
			name,
			...shaders.get('glass'),
			attributes: ['position', 'normal'],
			uniforms: [
				'view',
				'viewProjection',
				'cameraPosition',
				{ name: 'time', type: 'f32' },
				{ name: 'lit', type: 'f32', defaultValue: 1 },
				{ name: 'calm', type: 'f32', defaultValue: 0 }
			],
			needAlphaBlending: true,
			blendMode: 'alpha',
			depthWrite: false,
			backFaceCulling: true
		});
		this.mesh.material = this.material;
		this.count = count;
		setThinInstances(this.mesh, new Float32Array(count * 16), count);
		setThinInstanceCount(this.mesh, 0);
		addToScene(scene, this.mesh);
		this.disposable.addSubscriber(() => removeFromScene(scene, this.mesh));
	}

	private readonly count: number;

	/** Indoors there is no rain: a calm pane (1) is clear but for the lamps' reflection. */
	setCalm = (calm: boolean) => setShaderFloat(this.material, 'calm', calm ? 1 : 0);

	/** Put the panes where `matrices` says, `lit` as brightly as what is round them. */
	place = (matrices: Float32Array, lit = 1) => {
		if (!this.shown) return;
		setThinInstances(this.mesh, matrices, this.count);
		setShaderFloat(this.material, 'lit', lit);
	};

	setActive = (active: boolean) => {
		this.shown = active;
		setThinInstanceCount(this.mesh, active ? this.count : 0);
	};

	update = (dt: number) => {
		this.time += dt;
		setShaderFloat(this.material, 'time', this.time);
	};

	dispose = () => this.disposable.dispose();
}
