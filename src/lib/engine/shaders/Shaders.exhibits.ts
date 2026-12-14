/**
 * Shaders that belong to no one class: the sky every story has behind it, and ones in `SHADERS`
 * that no code uses yet, made the plainest way their own source allows so they can still be
 * looked at. If one fails to compile its story says so.
 */
import {
	addToScene,
	createBox,
	createGround,
	createShaderMaterial,
	removeFromScene,
	setShaderFloat,
	setThinInstances,
	type Mesh,
	type ShaderMaterial
} from '@babylonjs/lite';
import { controlsFor, type Control } from '../stage/controls';
import { onPlinth, type Exhibit } from '../stage/plinth';
import { DisposableManager } from '../shared/disposable';

const classOf = controlsFor('class');
const showcase = controlsFor('showcase');

const gridControls: readonly Control[] = [
	classOf.number('time', 0, [0, 60], 'The shader’s `time` uniform, in seconds.', {
		on: 'the grid shader’s time',
		live: true
	}),
	showcase.boolean('run', true, 'Let time run on its own; off, the time above is yours.', {
		live: true
	}),
	showcase.number(
		'size',
		40,
		[10, 120],
		'How wide the ground it is drawn on is (not the shader’s).',
		{}
	),
	showcase.number(
		'subdivisions',
		50,
		[1, 200, 1],
		'How finely that ground is cut (not the shader’s).',
		{}
	)
];

const grid = onPlinth(
	'shader-grid',
	'grid (unused)',
	({ scene, shaders }, v) => {
		const disposable = new DisposableManager();
		const mesh: Mesh = createGround(scene.surface.engine, {
			width: Number(v.size),
			height: Number(v.size),
			subdivisions: Number(v.subdivisions)
		});
		mesh.pickable = false;
		const material: ShaderMaterial = createShaderMaterial({
			name: 'exhibit-grid',
			...shaders.get('grid'),
			attributes: ['position', 'uv'],
			uniforms: [{ name: 'time', type: 'f32' }]
		});
		mesh.material = material;
		addToScene(scene, mesh);
		disposable.addSubscriber(() => removeFromScene(scene, mesh));
		let time = 0;
		return {
			update: (dt) => setShaderFloat(material, 'time', v.run ? (time += dt) : Number(v.time)),
			dispose: disposable.dispose
		};
	},
	undefined,
	{ thing: 'grid shader', controls: gridControls }
);

const boltControls: readonly Control[] = [
	classOf.number(
		'intensity',
		1,
		[0, 1],
		'The shader’s `intensity` uniform: how bright the bolt is.',
		{
			on: 'the bolt shader’s intensity',
			live: true
		}
	),
	showcase.boolean(
		'flash',
		true,
		'Flash and fade over and over; off, the intensity above is yours.',
		{
			live: true
		}
	),
	showcase.number('every', 3, [0.5, 10], 'With flash: seconds a flash takes to fade.', {
		live: true
	}),
	showcase.number('thickness', 0.5, [0.1, 3], 'How thick the cube it is drawn on is.', {}),
	showcase.number('length', 10, [2, 40], 'How long the cube it is drawn on is.', {})
];

const bolt = onPlinth(
	'shader-bolt',
	'bolt (unused)',
	({ scene, shaders }, v) => {
		const disposable = new DisposableManager();
		const mesh: Mesh = createBox(scene.surface.engine, { size: 1 });
		mesh.pickable = false;
		const material: ShaderMaterial = createShaderMaterial({
			name: 'exhibit-bolt',
			...shaders.get('bolt'),
			attributes: ['position', 'normal'],
			uniforms: ['view', 'viewProjection', { name: 'intensity', type: 'f32' }]
		});
		mesh.material = material;
		// one long thin cube, standing
		setThinInstances(
			mesh,
			new Float32Array([
				Number(v.thickness),
				0,
				0,
				0,
				0,
				Number(v.length),
				0,
				0,
				0,
				0,
				Number(v.thickness),
				0,
				0,
				Number(v.length) / 2,
				0,
				1
			]),
			1
		);
		addToScene(scene, mesh);
		disposable.addSubscriber(() => removeFromScene(scene, mesh));
		let time = 0;
		return {
			// it flashes and fades, over and over
			update: (dt) =>
				setShaderFloat(
					material,
					'intensity',
					v.flash
						? Math.max(0, 1 - ((time += dt) % Number(v.every)) / Number(v.every))
						: Number(v.intensity)
				),
			dispose: disposable.dispose
		};
	},
	undefined,
	{ thing: 'bolt shader', controls: boltControls }
);

/** The sky is drawn by the rendering manager behind every stage: an empty plinth is the sky alone. */
const sky = onPlinth('shader-sky', 'Sky', () => []);

export const shaderExhibits: readonly Exhibit[] = [sky, grid, bolt];
