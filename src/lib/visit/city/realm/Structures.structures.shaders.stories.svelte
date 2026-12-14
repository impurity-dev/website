<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { showing } from '$lib/engine/stage/plinth';
	import StageView from '$lib/engine/stage/StageView.svelte';
	import { cityStructures } from './Structures.exhibits';

	const { Story } = defineMeta({
		title: 'shaders/City',
		component: StageView,
		args: { gameRig: false, whole: true }
	});
</script>

<Story name="pods" args={showing(cityStructures, 'pods')} />
