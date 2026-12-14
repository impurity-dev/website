<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { showing } from '$lib/engine/stage/plinth';
	import StageView from '$lib/engine/stage/StageView.svelte';
	import { placeStructures } from './Structures.exhibits';

	const { Story } = defineMeta({
		title: 'shaders/Places',
		component: StageView,
		args: { gameRig: false, whole: true }
	});
</script>

<Story name="place" args={showing(placeStructures, 'place-about-scenery')} />
