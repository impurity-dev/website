<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { showing } from '$lib/engine/stage/plinth';
	import StageView from '$lib/engine/stage/StageView.svelte';
	import { shaderExhibits } from './Shaders.exhibits';

	const { Story } = defineMeta({
		title: 'exhibits/Sky, grid and bolt',
		component: StageView,
		args: { gameRig: false, whole: true }
	});
</script>

<Story name="Sky" args={showing(shaderExhibits, 'shader-sky')} />
<Story name="grid (unused)" args={showing(shaderExhibits, 'shader-grid')} />
<Story name="bolt (unused)" args={showing(shaderExhibits, 'shader-bolt')} />
