import {
	addToScene,
	createShaderMaterial,
	createSphere,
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
import type { Rgb } from '$lib/content/locations';
import { DisposableManager } from '$lib/engine/shared/disposable';
import type { ShaderManager } from '$lib/engine/shaders/manager';
import type { Link } from './links';

export const PACKETS_PER_LINK = 18;
const SIZE = 0.55;

/**
 * What decides whether a link carries anything, as one number the shader unpicks: the
 * districts it needs (bits 0-4), the district it is the way round (+1, bits 6-8) and, for
 * a spoke, whose it is (+1, bits 10-12).
 */
export const routeCode = (link: Link) =>
	link.ends.reduce((mask, i) => mask | (1 << i), 0) +
	(link.around === undefined ? 0 : (link.around + 1) << 6) +
	(link.kind === 'spoke' ? (link.ends[0] + 1) << 10 : 0);

/** Whether a link carries traffic while the districts in `down` (a bit each) are out. */
export const carries = (link: Link, down: number) =>
	link.ends.every((i) => !(down & (1 << i))) &&
	(link.around === undefined || !!(down & (1 << link.around)));

/**
 * Each packet's link rides in its instance matrix: row 0 = start + phase, row 1 = control
 * point + speed, row 2 = end + its `routeCode`. The colour stream is its colour.
 */
export const packTraffic = (
	links: readonly Link[],
	colourOf: (link: Link) => Rgb,
	random: () => number = Math.random
) => {
	const count = links.length * PACKETS_PER_LINK;
	const matrices = new Float32Array(count * 16);
	const colors = new Float32Array(count * 4);
	let i = 0;
	for (const link of links) {
		const code = routeCode(link);
		const forward = random() < 0.5 ? 1 : -1;
		for (let n = 0; n < PACKETS_PER_LINK; n++, i++) {
			const phase = (n + random() * 0.7) / PACKETS_PER_LINK;
			const speed = (0.07 + random() * 0.05) * (random() < 0.7 ? forward : -forward);
			matrices.set(
				[...link.start, phase, ...link.control, speed, ...link.end, code, 0, 0, 0, 1],
				i * 16
			);
			colors.set([...colourOf(link), 1], i * 4);
		}
	}
	return { matrices, colors, count };
};

/** The traffic between services: streaks of light, not blocks, running along the cables. */
export class TrafficManager {
	private readonly disposable = new DisposableManager();
	private readonly mesh: Mesh;
	private readonly material: ShaderMaterial;
	private readonly total: number;
	private readonly colors: Float32Array;
	private time = 0;

	constructor({
		scene,
		shaders,
		links,
		colourOf
	}: {
		scene: SceneContext;
		shaders: ShaderManager;
		links: readonly Link[];
		colourOf: (link: Link) => Rgb;
	}) {
		this.mesh = createSphere(scene.surface.engine, { diameter: 1, segments: 8 });
		this.mesh.name = 'traffic';
		this.mesh.pickable = false;
		this.material = createShaderMaterial({
			name: 'traffic',
			...shaders.get('traffic'),
			attributes: ['position', 'normal'],
			uniforms: [
				'view',
				'viewProjection',
				{ name: 'time', type: 'f32' },
				{ name: 'size', type: 'f32', defaultValue: SIZE },
				// how reached-for each district is, which lights its spoke
				{ name: 'busy', type: 'vec4<f32>', defaultValue: [0, 0, 0, 0] },
				{ name: 'busyLast', type: 'f32', defaultValue: 0 },
				{ name: 'down', type: 'f32', defaultValue: 0 },
				// how hard the Watcher is looking, which the whole system feels
				{ name: 'alarm', type: 'f32', defaultValue: 0 }
			],
			needAlphaBlending: true,
			blendMode: 'additive',
			depthWrite: false
		});
		this.mesh.material = this.material;
		this.mesh.renderOrder = 150;

		const { matrices, colors, count } = packTraffic(links, colourOf);
		this.total = count;
		this.colors = colors;
		setThinInstances(this.mesh, matrices, count);
		setThinInstanceColors(this.mesh, colors);

		addToScene(scene, this.mesh);
		this.disposable.addSubscriber(() => removeFromScene(scene, this.mesh));
	}

	/** Light the spoke to each district by how strongly it is being reached for. */
	setBusy = (heat: readonly number[]) => {
		const [a = 0, b = 0, c = 0, d = 0, e = 0] = heat;
		setShaderUniform(this.material, 'busy', [a, b, c, d]);
		setShaderFloat(this.material, 'busyLast', e);
	};

	/** Which districts are out (a bit each), and how hard the Watcher is looking. */
	setState = (down: number, alarm: number) => {
		setShaderFloat(this.material, 'down', down);
		setShaderFloat(this.material, 'alarm', alarm);
	};

	setActive = (active: boolean) => {
		setThinInstanceCount(this.mesh, active ? this.total : 0);
		if (active) setThinInstanceColors(this.mesh, this.colors);
	};

	update = (dt: number) => {
		this.time += dt;
		setShaderFloat(this.material, 'time', this.time);
	};

	dispose = () => this.disposable.dispose();
}
