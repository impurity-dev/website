<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { showing } from '$lib/engine/stage/plinth';
	import StageView from '$lib/engine/stage/StageView.svelte';
	import { streetExhibits } from './Street.exhibits';

	const { Story } = defineMeta({
		title: 'exhibits/Street',
		component: StageView,
		args: { gameRig: false, whole: true }
	});
</script>

<Story name="Portal rift" args={showing(streetExhibits, 'rift')} />
<Story name="Great mouth throat" args={showing(streetExhibits, 'throat')} />
<Story name="Street critters" args={showing(streetExhibits, 'critters')} />
