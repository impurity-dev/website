<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { showing } from '$lib/engine/stage/plinth';
	import StageView from '$lib/engine/stage/StageView.svelte';
	import { shaderExhibits } from './Shaders.exhibits';

	const { Story } = defineMeta({
		title: 'shaders/Sky, grid and bolt',
		component: StageView,
		args: { gameRig: false, whole: true }
	});
</script>

<Story name="sky" args={showing(shaderExhibits, 'shader-sky')} />
<Story name="grid" args={showing(shaderExhibits, 'shader-grid')} />
<Story name="bolt" args={showing(shaderExhibits, 'shader-bolt')} />
