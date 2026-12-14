<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { showing } from '$lib/engine/stage/plinth';
	import StageView from '$lib/engine/stage/StageView.svelte';
	import { sceneExhibits } from './Scene.exhibits';

	const { Story } = defineMeta({
		title: 'shaders/Scene',
		component: StageView,
		args: { gameRig: false, whole: true }
	});
</script>

<Story name="wormhole" args={showing(sceneExhibits, 'wormhole')} />
<Story name="doorway" args={showing(sceneExhibits, 'doorway')} />
