<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { showing } from '$lib/engine/stage/plinth';
	import StageView from '$lib/engine/stage/StageView.svelte';
	import { watcherExhibits } from './Watcher.exhibits';

	const { Story } = defineMeta({
		title: 'exhibits/Watcher',
		component: StageView,
		args: { gameRig: false, whole: true }
	});
</script>

<Story name="Eye: resting" args={showing(watcherExhibits, 'eye-resting')} />
<Story name="Eye: stirring" args={showing(watcherExhibits, 'eye-stirring')} />
<Story name="Eye: searching" args={showing(watcherExhibits, 'eye-searching')} />
<Story name="Eye: locked on" args={showing(watcherExhibits, 'eye-locked')} />
<Story name="Eye: intercept (time running out)" args={showing(watcherExhibits, 'eye-intercept')} />
<Story name="Eye: traced" args={showing(watcherExhibits, 'eye-traced')} />
<Story name="Drones: patrol" args={showing(watcherExhibits, 'drones-patrol')} />
<Story name="Drones: hunt" args={showing(watcherExhibits, 'drones-hunt')} />
<Story name="Drones: dive" args={showing(watcherExhibits, 'drones-dive')} />
<Story name="Drones: one killed" args={showing(watcherExhibits, 'drones-downed')} />
