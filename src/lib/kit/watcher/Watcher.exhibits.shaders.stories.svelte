<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { showing } from '$lib/engine/stage/plinth';
	import StageView from '$lib/engine/stage/StageView.svelte';
	import { watcherExhibits } from './Watcher.exhibits';

	const { Story } = defineMeta({
		title: 'shaders/Watcher',
		component: StageView,
		args: { gameRig: false, whole: true }
	});
</script>

<Story name="watcher" args={showing(watcherExhibits, 'eye-locked')} />
