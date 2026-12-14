<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { showing } from '$lib/engine/stage/plinth';
	import StageView from '$lib/engine/stage/StageView.svelte';
	import { sceneExhibits } from './Scene.exhibits';

	const { Story } = defineMeta({
		title: 'exhibits/Scene',
		component: StageView,
		args: { gameRig: false, whole: true }
	});
</script>

<Story name="Doorway" args={showing(sceneExhibits, 'doorway')} />
<Story name="Wormhole" args={showing(sceneExhibits, 'wormhole')} />
