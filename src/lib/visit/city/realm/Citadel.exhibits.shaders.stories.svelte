<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { showing } from '$lib/engine/stage/plinth';
	import StageView from '$lib/engine/stage/StageView.svelte';
	import { citadelExhibits } from './Citadel.exhibits';

	const { Story } = defineMeta({
		title: 'shaders/Citadel',
		component: StageView,
		args: { gameRig: false, whole: true }
	});
</script>

<Story name="monolith" args={showing(citadelExhibits, 'citadel')} />
