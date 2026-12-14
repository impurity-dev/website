<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { showing } from '$lib/engine/stage/plinth';
	import StageView from '$lib/engine/stage/StageView.svelte';
	import { arcadeExhibits } from './Arcade.exhibits';

	const { Story } = defineMeta({
		title: 'exhibits/Arcade',
		component: StageView,
		args: { gameRig: false, whole: true }
	});
</script>

<Story name="Cabinet screens" args={showing(arcadeExhibits, 'cabinets')} />
