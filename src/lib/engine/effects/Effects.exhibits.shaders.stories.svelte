<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { showing } from '$lib/engine/stage/plinth';
	import StageView from '$lib/engine/stage/StageView.svelte';
	import { effectExhibits } from './Effects.exhibits';

	const { Story } = defineMeta({
		title: 'shaders/Effects',
		component: StageView,
		args: { gameRig: false, whole: true }
	});
</script>

<Story name="beam" args={showing(effectExhibits, 'beam')} />
<Story name="steam" args={showing(effectExhibits, 'steam')} />
<Story name="glass" args={showing(effectExhibits, 'glass')} />
<Story name="holo" args={showing(effectExhibits, 'holograms')} />
<Story name="screen" args={showing(effectExhibits, 'screens')} />
<Story name="neon" args={showing(effectExhibits, 'neon')} />
<Story name="debris" args={showing(effectExhibits, 'debris')} />
