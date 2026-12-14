<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { showing } from '$lib/engine/stage/plinth';
	import StageView from '$lib/engine/stage/StageView.svelte';
	import { streetExhibits } from './Street.exhibits';

	const { Story } = defineMeta({
		title: 'shaders/Street',
		component: StageView,
		args: { gameRig: false, whole: true }
	});
</script>

<Story name="rift" args={showing(streetExhibits, 'rift')} />
<Story name="throat" args={showing(streetExhibits, 'throat')} />
