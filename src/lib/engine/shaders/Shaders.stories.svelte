<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { controlsOf, showing } from '$lib/engine/stage/plinth';
	import StageView from '$lib/engine/stage/StageView.svelte';
	import { shaderExhibits } from './Shaders.exhibits';

	/** Show the code as written: Storybook's Svelte source step would otherwise blank it. */
	const keep = (code: string) => code;

	const { Story } = defineMeta({
		title: 'exhibits/Sky, grid and bolt',
		component: StageView,
		tags: ['autodocs'],
		parameters: {
			docs: {
				description: {
					component:
						'Shaders that belong to no one class: the sky every story has behind it, and ones in `SHADERS` that no code uses yet, made the plainest way their own source allows so they can still be looked at. If one fails to compile its story says so.\n\n3 stories, each one thing alone. Open a story\u0027s Docs for where its code is and how the game uses it; the Source tab shows the code that builds it.\n\nIn `src/lib/engine/shaders`: `Sky`, `grid (unused)`, `bolt (unused)`.'
				}
			}
		},
		args: { gameRig: false, whole: true }
	});
</script>

<Story
	name="Sky"
	args={showing(shaderExhibits, 'shader-sky')}
	argTypes={controlsOf(shaderExhibits, 'shader-sky')}
	parameters={{
		docs: {
			description: {
				story: 'Made in `src/lib/engine/shaders/Shaders.exhibits.ts` (id `shader-sky`).'
			},
			source: {
				type: 'code',
				code: 'const sky = onPlinth(\u0027shader-sky\u0027, \u0027Sky\u0027, () => []);',
				transform: keep
			}
		}
	}}
/>
<Story
	name="grid (unused)"
	args={showing(shaderExhibits, 'shader-grid')}
	argTypes={controlsOf(shaderExhibits, 'shader-grid')}
	parameters={{
		docs: {
			description: {
				story:
					'Made in `src/lib/engine/shaders/Shaders.exhibits.ts` (id `shader-grid`).\n\n**`DisposableManager`**: no description yet.\n\n- Where: `src/lib/engine/shared/disposable.ts:3`\n- Used by: `src/lib/app/screens/chooser/arrival.ts`, `src/lib/app/screens/chooser/departure.ts`, `src/lib/app/screens/chooser/gpu-check.ts`, `src/lib/app/sound.ts`, `src/lib/app/world/controller.ts`, `src/lib/app/world/hunt.ts`'
			},
			source: {
				type: 'code',
				code: 'import { DisposableManager } from \u0027$lib/engine/shared/disposable\u0027;\n\nconst grid = onPlinth(\n\t\u0027shader-grid\u0027,\n\t\u0027grid (unused)\u0027,\n\t({ scene, shaders }, v) => {\n\t\tconst disposable = new DisposableManager();\n\t\tconst mesh: Mesh = createGround(scene.surface.engine, {\n\t\t\twidth: Number(v.size),\n\t\t\theight: Number(v.size),\n\t\t\tsubdivisions: Number(v.subdivisions)\n\t\t});\n\t\tmesh.pickable = false;\n\t\tconst material: ShaderMaterial = createShaderMaterial({\n\t\t\tname: \u0027exhibit-grid\u0027,\n\t\t\t...shaders.get(\u0027grid\u0027),\n\t\t\tattributes: [\u0027position\u0027, \u0027uv\u0027],\n\t\t\tuniforms: [{ name: \u0027time\u0027, type: \u0027f32\u0027 }]\n\t\t});\n\t\tmesh.material = material;\n\t\taddToScene(scene, mesh);\n\t\tdisposable.addSubscriber(() => removeFromScene(scene, mesh));\n\t\tlet time = 0;\n\t\treturn {\n\t\t\tupdate: (dt) => setShaderFloat(material, \u0027time\u0027, v.run ? (time += dt) : Number(v.time)),\n\t\t\tdispose: disposable.dispose\n\t\t};\n\t},\n\tundefined,\n\t{ thing: \u0027grid shader\u0027, controls: gridControls }\n);',
				transform: keep
			}
		}
	}}
/>
<Story
	name="bolt (unused)"
	args={showing(shaderExhibits, 'shader-bolt')}
	argTypes={controlsOf(shaderExhibits, 'shader-bolt')}
	parameters={{
		docs: {
			description: {
				story:
					'Made in `src/lib/engine/shaders/Shaders.exhibits.ts` (id `shader-bolt`).\n\n**`DisposableManager`**: no description yet.\n\n- Where: `src/lib/engine/shared/disposable.ts:3`\n- Used by: `src/lib/app/screens/chooser/arrival.ts`, `src/lib/app/screens/chooser/departure.ts`, `src/lib/app/screens/chooser/gpu-check.ts`, `src/lib/app/sound.ts`, `src/lib/app/world/controller.ts`, `src/lib/app/world/hunt.ts`'
			},
			source: {
				type: 'code',
				code: 'import { DisposableManager } from \u0027$lib/engine/shared/disposable\u0027;\n\nconst bolt = onPlinth(\n\t\u0027shader-bolt\u0027,\n\t\u0027bolt (unused)\u0027,\n\t({ scene, shaders }, v) => {\n\t\tconst disposable = new DisposableManager();\n\t\tconst mesh: Mesh = createBox(scene.surface.engine, { size: 1 });\n\t\tmesh.pickable = false;\n\t\tconst material: ShaderMaterial = createShaderMaterial({\n\t\t\tname: \u0027exhibit-bolt\u0027,\n\t\t\t...shaders.get(\u0027bolt\u0027),\n\t\t\tattributes: [\u0027position\u0027, \u0027normal\u0027],\n\t\t\tuniforms: [\u0027view\u0027, \u0027viewProjection\u0027, { name: \u0027intensity\u0027, type: \u0027f32\u0027 }]\n\t\t});\n\t\tmesh.material = material;\n\t\t// one long thin cube, standing\n\t\tsetThinInstances(\n\t\t\tmesh,\n\t\t\tnew Float32Array([\n\t\t\t\tNumber(v.thickness),\n\t\t\t\t0,\n\t\t\t\t0,\n\t\t\t\t0,\n\t\t\t\t0,\n\t\t\t\tNumber(v.length),\n\t\t\t\t0,\n\t\t\t\t0,\n\t\t\t\t0,\n\t\t\t\t0,\n\t\t\t\tNumber(v.thickness),\n\t\t\t\t0,\n\t\t\t\t0,\n\t\t\t\tNumber(v.length) / 2,\n\t\t\t\t0,\n\t\t\t\t1\n\t\t\t]),\n\t\t\t1\n\t\t);\n\t\taddToScene(scene, mesh);\n\t\tdisposable.addSubscriber(() => removeFromScene(scene, mesh));\n\t\tlet time = 0;\n\t\treturn {\n\t\t\t// it flashes and fades, over and over\n\t\t\tupdate: (dt) =>\n\t\t\t\tsetShaderFloat(\n\t\t\t\t\tmaterial,\n\t\t\t\t\t\u0027intensity\u0027,\n\t\t\t\t\tv.flash\n\t\t\t\t\t\t? Math.max(0, 1 - ((time += dt) % Number(v.every)) / Number(v.every))\n\t\t\t\t\t\t: Number(v.intensity)\n\t\t\t\t),\n\t\t\tdispose: disposable.dispose\n\t\t};\n\t},\n\tundefined,\n\t{ thing: \u0027bolt shader\u0027, controls: boltControls }\n);',
				transform: keep
			}
		}
	}}
/>
