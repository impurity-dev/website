<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { showing } from '$lib/engine/stage/plinth';
	import StageView from '$lib/engine/stage/StageView.svelte';
	import { arcadeStructures } from './Structures.exhibits';

	const { Story } = defineMeta({
		title: 'structures/Arcade',
		component: StageView,
		args: { gameRig: false, whole: true }
	});
</script>

<Story name="Arcade: a cabinet" args={showing(arcadeStructures, 'arcade-cabinet')} />
<Story name="Arcade: a dead cabinet" args={showing(arcadeStructures, 'arcade-cabinet-dead')} />
<Story name="Arcade: claw machine" args={showing(arcadeStructures, 'arcade-claw')} />
<Story name="Arcade: booth" args={showing(arcadeStructures, 'arcade-booth')} />
<Story name="Arcade: change machine" args={showing(arcadeStructures, 'arcade-change')} />
<Story name="Arcade: counter" args={showing(arcadeStructures, 'arcade-counter')} />
<Story name="Arcade: score board" args={showing(arcadeStructures, 'arcade-scores')} />
<Story name="Arcade: back wall" args={showing(arcadeStructures, 'arcade-back')} />
<Story name="Arcade: the shell of the room" args={showing(arcadeStructures, 'arcade-shell')} />
<Story name="Arcade: the whole room" args={showing(arcadeStructures, 'arcade-room')} />
