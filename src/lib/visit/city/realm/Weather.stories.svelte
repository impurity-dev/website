<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { showing } from '$lib/engine/stage/plinth';
	import StageView from '$lib/engine/stage/StageView.svelte';
	import { weatherExhibits } from './Weather.exhibits';

	const { Story } = defineMeta({
		title: 'exhibits/Weather',
		component: StageView,
		args: { gameRig: false, whole: true }
	});
</script>

<Story name="Rain" args={showing(weatherExhibits, 'rain')} />
<Story name="Sea spray" args={showing(weatherExhibits, 'spray')} />
<Story name="Ocean" args={showing(weatherExhibits, 'ocean')} />
