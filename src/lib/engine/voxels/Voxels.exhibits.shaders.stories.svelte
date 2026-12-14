<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { showing } from '$lib/engine/stage/plinth';
	import StageView from '$lib/engine/stage/StageView.svelte';
	import { voxelExhibits } from './Voxels.exhibits';

	const { Story } = defineMeta({
		title: 'shaders/Voxels',
		component: StageView,
		args: { gameRig: false, whole: true }
	});
</script>

<Story name="lattice" args={showing(voxelExhibits, 'spire')} />
<Story name="town" args={showing(voxelExhibits, 'people-stand')} />
