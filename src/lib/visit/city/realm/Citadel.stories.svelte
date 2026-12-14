<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { showing } from '$lib/engine/stage/plinth';
	import StageView from '$lib/engine/stage/StageView.svelte';
	import { citadelExhibits } from './Citadel.exhibits';

	const { Story } = defineMeta({
		title: 'exhibits/Citadel',
		component: StageView,
		args: { gameRig: false, whole: true }
	});
</script>

<Story name="Citadel rock" args={showing(citadelExhibits, 'citadel')} />
