<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { showing } from '$lib/engine/stage/plinth';
	import StageView from '$lib/engine/stage/StageView.svelte';
	import { armExhibits } from './Arms.exhibits';

	const { Story } = defineMeta({
		title: 'exhibits/Arms',
		component: StageView,
		args: { gameRig: false, whole: true }
	});
</script>

<Story name="Arms: at rest" args={showing(armExhibits, 'arms-rest')} />
<Story name="Arms: the wrist deck raised" args={showing(armExhibits, 'arms-deck')} />
<Story name="Arm: fire" args={showing(armExhibits, 'arm-fire')} />
<Story name="Arm: spray" args={showing(armExhibits, 'arm-spray')} />
<Story name="Arm: strike" args={showing(armExhibits, 'arm-strike')} />
<Story name="Arm: guard" args={showing(armExhibits, 'arm-guard')} />
<Story name="Arm: reel" args={showing(armExhibits, 'arm-reel')} />
<Story name="Arm: reach" args={showing(armExhibits, 'arm-reach')} />
<Story name="Arm: work" args={showing(armExhibits, 'arm-work')} />
<Story name="Arm: vault" args={showing(armExhibits, 'arm-vault')} />
<Story name="Arm: leap" args={showing(armExhibits, 'arm-leap')} />
<Story name="Arm: drop" args={showing(armExhibits, 'arm-drop')} />
<Story name="Arm: slide" args={showing(armExhibits, 'arm-slide')} />
<Story name="Arm: climb" args={showing(armExhibits, 'arm-climb')} />
<Story name="Arm: swing" args={showing(armExhibits, 'arm-swing')} />
<Story name="Arm: wake" args={showing(armExhibits, 'arm-wake')} />
<Story name="Legs: vault" args={showing(armExhibits, 'leg-vault')} />
<Story name="Legs: leap" args={showing(armExhibits, 'leg-leap')} />
<Story name="Legs: drop" args={showing(armExhibits, 'leg-drop')} />
<Story name="Legs: slide" args={showing(armExhibits, 'leg-slide')} />
<Story name="Legs: climb" args={showing(armExhibits, 'leg-climb')} />
<Story name="Legs: swing" args={showing(armExhibits, 'leg-swing')} />
<Story name="Legs: fall" args={showing(armExhibits, 'leg-fall')} />
