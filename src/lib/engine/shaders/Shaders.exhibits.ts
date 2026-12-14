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
import { onPlinth, type Exhibit } from '../stage/plinth';
import { DisposableManager } from '../shared/disposable';

const grid = onPlinth('shader-grid', 'grid (unused)', ({ scene, shaders }) => {
	const disposable = new DisposableManager();
	const mesh: Mesh = createGround(scene.surface.engine, {
		width: 40,
		height: 40,
		subdivisions: 50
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
		update: (dt) => setShaderFloat(material, 'time', (time += dt)),
		dispose: disposable.dispose
	};
});

const bolt = onPlinth('shader-bolt', 'bolt (unused)', ({ scene, shaders }) => {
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
		new Float32Array([0.5, 0, 0, 0, 0, 10, 0, 0, 0, 0, 0.5, 0, 0, 5, 0, 1]),
		1
	);
	addToScene(scene, mesh);
	disposable.addSubscriber(() => removeFromScene(scene, mesh));
	let time = 0;
	return {
		// it flashes and fades, over and over
		update: (dt) => setShaderFloat(material, 'intensity', Math.max(0, 1 - ((time += dt) % 3) / 3)),
		dispose: disposable.dispose
	};
});

/** The sky is drawn by the rendering manager behind every stage: an empty plinth is the sky alone. */
const sky = onPlinth('shader-sky', 'Sky', () => []);

export const shaderExhibits: readonly Exhibit[] = [sky, grid, bolt];
