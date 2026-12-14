<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { showing } from '$lib/engine/stage/plinth';
	import StageView from '$lib/engine/stage/StageView.svelte';
	import { armExhibits } from './Arms.exhibits';

	const { Story } = defineMeta({
		title: 'shaders/Arms',
		component: StageView,
		args: { gameRig: false, whole: true }
	});
</script>

<Story name="arms" args={showing(armExhibits, 'arm-fire')} />
