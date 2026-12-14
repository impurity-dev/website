<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { controlsOf, showing } from '$lib/engine/stage/plinth';
	import StageView from '$lib/engine/stage/StageView.svelte';
	import { arcadeExhibits } from './Arcade.exhibits';

	/** Show the code as written: Storybook's Svelte source step would otherwise blank it. */
	const keep = (code: string) => code;

	const { Story } = defineMeta({
		title: 'shaders/Arcade',
		component: StageView,
		tags: ['autodocs'],
		parameters: {
			docs: {
				description: {
					component:
						'The arcade\u0027s cabinet screens alone, each playing its demo.\n\nEach shader of this part, seen through the class that draws with it. Open a story\u0027s Docs for where its code is and how the game uses it; the Source tab shows the code that builds it.\n\nIn `src/lib/visit/arcade`: `cabinet`.'
				}
			}
		},
		args: { gameRig: false, whole: true }
	});
</script>

<Story
	name="cabinet"
	args={showing(arcadeExhibits, 'cabinets')}
	argTypes={controlsOf(arcadeExhibits, 'cabinets')}
	parameters={{
		docs: {
			description: {
				story:
					'Made in `src/lib/visit/arcade/Arcade.exhibits.ts` (id `cabinets`).\n\n**`CabinetScreens`**: The live cabinets\u0027 screens: a flat box laid over each cabinet\u0027s face, drawn by the `cabinet` shader (chunky pixels on a curved tube). Each runs its attract loop; played, it runs its demo for a while (`DEMO_SECONDS`). DEEP STACK stays dark. The shader draws every pixel; this says only where the screens are, which game each is, and when it was played.\n\n- Where: `src/lib/visit/arcade/screens.ts:71`\n- Used by: `src/lib/visit/arcade/arcade-set.ts`\n\n**`SCREENS`**: The live cabinets, each with its game: the order the shader knows them in.\n\n- Where: `src/lib/visit/arcade/screens.ts:33`\n- Used by: only this story'
			},
			source: {
				type: 'code',
				code: 'import { CabinetScreens } from \u0027$lib/visit/arcade/screens\u0027;\nimport { SCREENS } from \u0027$lib/visit/arcade/screens\u0027;\n\nconst cabinets = onPlinth(\n\t\u0027cabinets\u0027,\n\t\u0027Cabinet screens\u0027,\n\t({ scene, shaders }, v) => {\n\t\tconst row = new CabinetScreens({ scene, shaders });\n\t\tlet time = Infinity;\n\t\treturn {\n\t\t\tupdate: (dt) => {\n\t\t\t\ttime += dt;\n\t\t\t\t// each demo is played, runs its length, and is played again\n\t\t\t\tif (time >= Number(v.every)) {\n\t\t\t\t\ttime = 0;\n\t\t\t\t\tSCREENS.forEach(({ id }) => {\n\t\t\t\t\t\tif (v.play === \u0027all\u0027 || v.play === id) row.play(id);\n\t\t\t\t\t});\n\t\t\t\t\tif (v.glimpse) row.glimpse();\n\t\t\t\t}\n\t\t\t\trow.update(dt);\n\t\t\t},\n\t\t\tdispose: row.dispose\n\t\t};\n\t},\n\t{ position: [0, 5, -16], target: [0, 5, 0] },\n\t{ thing: \u0027CabinetScreens\u0027, controls }\n);\n\n// $lib/visit/arcade/screens\nexport const SCREENS = CABINETS.filter((c) => !(\u0027dead\u0027 in c && c.dead)).map((c, game) => ({\n\tid: c.id,\n\tgame,\n\tx: c.x\n}));',
				transform: keep
			}
		}
	}}
/>
