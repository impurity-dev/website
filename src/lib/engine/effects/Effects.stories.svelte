<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { showing } from '$lib/engine/stage/plinth';
	import StageView from '$lib/engine/stage/StageView.svelte';
	import { effectExhibits } from './Effects.exhibits';

	const { Story } = defineMeta({
		title: 'exhibits/Effects',
		component: StageView,
		args: { gameRig: false, whole: true }
	});
</script>

<Story name="Beam" args={showing(effectExhibits, 'beam')} />
<Story name="Steam" args={showing(effectExhibits, 'steam')} />
<Story name="Window glass" args={showing(effectExhibits, 'glass')} />
<Story name="Holograms" args={showing(effectExhibits, 'holograms')} />
<Story name="Screens" args={showing(effectExhibits, 'screens')} />
<Story name="Neon signs" args={showing(effectExhibits, 'neon')} />
<Story name="Falling debris" args={showing(effectExhibits, 'debris')} />
