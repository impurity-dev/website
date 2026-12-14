<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { showing } from '$lib/engine/stage/plinth';
	import StageView from '$lib/engine/stage/StageView.svelte';
	import { weatherExhibits } from './Weather.exhibits';

	const { Story } = defineMeta({
		title: 'shaders/Weather',
		component: StageView,
		args: { gameRig: false, whole: true }
	});
</script>

<Story name="ocean" args={showing(weatherExhibits, 'ocean')} />
<Story name="spray" args={showing(weatherExhibits, 'spray')} />
<Story name="rain" args={showing(weatherExhibits, 'rain')} />
