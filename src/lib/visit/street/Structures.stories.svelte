<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { showing } from '$lib/engine/stage/plinth';
	import StageView from '$lib/engine/stage/StageView.svelte';
	import { streetStructures } from './Structures.exhibits';

	const { Story } = defineMeta({
		title: 'structures/Street',
		component: StageView,
		args: { gameRig: false, whole: true }
	});
</script>

<Story name="Street: road" args={showing(streetStructures, 'street-road')} />
<Story name="Street: pavements" args={showing(streetStructures, 'street-pavements')} />
<Story name="Street: vending machines" args={showing(streetStructures, 'street-vending')} />
<Story name="Street: noodle stall" args={showing(streetStructures, 'street-stall')} />
<Story name="Street: espresso bar" args={showing(streetStructures, 'street-cafe')} />
<Story name="Street: overhead cables" args={showing(streetStructures, 'street-overhead')} />
<Story name="Street: brackets" args={showing(streetStructures, 'street-brackets')} />
<Story name="Street: tentacles" args={showing(streetStructures, 'street-tentacles')} />
<Story name="Street: billboards" args={showing(streetStructures, 'street-billboards')} />
<Story name="Street: train" args={showing(streetStructures, 'street-train')} />
<Story name="Street: railway and station" args={showing(streetStructures, 'street-railway')} />
<Story name="Street: arcade front" args={showing(streetStructures, 'street-arcade')} />
<Story name="Street: gate" args={showing(streetStructures, 'street-gate')} />
<Story name="Street: quarter behind the rows" args={showing(streetStructures, 'street-behind')} />
<Story name="Street: quarter" args={showing(streetStructures, 'street-quarter')} />
<Story name="Street: roofs" args={showing(streetStructures, 'street-roofs')} />
<Story name="Street: alley" args={showing(streetStructures, 'street-alley')} />
<Story name="Street: side alleys" args={showing(streetStructures, 'street-alleys')} />
<Story name="Street: shadow of the alleys" args={showing(streetStructures, 'street-shadow')} />
<Story
	name="Street: what reaches from the alleys"
	args={showing(streetStructures, 'street-reaching')}
/>
<Story name="Street: the way in" args={showing(streetStructures, 'street-entrance')} />
<Story name="Street: landmarks" args={showing(streetStructures, 'street-landmarks')} />
<Story name="Street: the city's lash" args={showing(streetStructures, 'street-lash')} />
<Story name="Street: the thrown thing" args={showing(streetStructures, 'street-hurled')} />
<Story name="Street: the portal ring" args={showing(streetStructures, 'street-rift-ring')} />
<Story
	name="Street: what grasps from the holes"
	args={showing(streetStructures, 'street-grasping')}
/>
<Story name="Street: mouth 1" args={showing(streetStructures, 'street-mouth-0')} />
<Story name="Street: mouth 2" args={showing(streetStructures, 'street-mouth-1')} />
<Story name="Street: mouth 3" args={showing(streetStructures, 'street-mouth-2')} />
<Story name="Street: mouth 4" args={showing(streetStructures, 'street-mouth-3')} />
<Story name="Street: mouth 5" args={showing(streetStructures, 'street-mouth-4')} />
<Story name="Street: mouth 6" args={showing(streetStructures, 'street-mouth-5')} />
<Story name="Street: mouth 7" args={showing(streetStructures, 'street-mouth-6')} />
<Story name="Street: mouth 8" args={showing(streetStructures, 'street-mouth-7')} />
<Story name="Street: mouth 9" args={showing(streetStructures, 'street-mouth-8')} />
<Story
	name="Street: building 1 (right, 6 storeys)"
	args={showing(streetStructures, 'street-building-0')}
/>
<Story
	name="Street: building 6 (right, 11 storeys)"
	args={showing(streetStructures, 'street-building-5')}
/>
<Story
	name="Street: building 11 (left, 11 storeys)"
	args={showing(streetStructures, 'street-building-10')}
/>
<Story
	name="Street: building 16 (left, 11 storeys)"
	args={showing(streetStructures, 'street-building-15')}
/>
<Story
	name="Street: building 21 (right, 7 storeys)"
	args={showing(streetStructures, 'street-building-20')}
/>
<Story
	name="Street: building 26 (right, 6 storeys)"
	args={showing(streetStructures, 'street-building-25')}
/>
<Story
	name="Street: building 31 (left, 12 storeys)"
	args={showing(streetStructures, 'street-building-30')}
/>
<Story
	name="Street: building 36 (left, 7 storeys)"
	args={showing(streetStructures, 'street-building-35')}
/>
<Story name="Street: the way to it" args={showing(streetStructures, 'street-approach')} />
<Story name="Street: the whole of it" args={showing(streetStructures, 'street-whole')} />
