<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { showing } from '$lib/engine/stage/plinth';
	import StageView from '$lib/engine/stage/StageView.svelte';
	import { laterStructures } from './Structures.exhibits';

	const { Story } = defineMeta({
		title: 'structures/Later',
		component: StageView,
		args: { gameRig: false, whole: true }
	});
</script>

<Story name="Safehouse: the room" args={showing(laterStructures, 'safehouse-room')} />
<Story name="Shore: the ground" args={showing(laterStructures, 'shore-ground')} />
<Story name="Shore: the harbour" args={showing(laterStructures, 'shore-cells')} />
<Story name="Shore: the wrecks" args={showing(laterStructures, 'shore-wrecks')} />
<Story name="Shore: the buoy" args={showing(laterStructures, 'shore-buoy')} />
<Story name="Shore: wreck ahead of station 2" args={showing(laterStructures, 'shore-cover-1')} />
<Story name="Shore: wreck ahead of station 3" args={showing(laterStructures, 'shore-cover-2')} />
<Story name="Shore: wreck ahead of station 4" args={showing(laterStructures, 'shore-cover-3')} />
