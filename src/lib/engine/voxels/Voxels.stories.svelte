<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { showing } from '$lib/engine/stage/plinth';
	import StageView from '$lib/engine/stage/StageView.svelte';
	import { voxelExhibits } from './Voxels.exhibits';

	const { Story } = defineMeta({
		title: 'exhibits/Voxels',
		component: StageView,
		args: { gameRig: false, whole: true }
	});
</script>

<Story name="Spire" args={showing(voxelExhibits, 'spire')} />
<Story name="Floating mass" args={showing(voxelExhibits, 'drift')} />
<Story name="Tendril" args={showing(voxelExhibits, 'tendril')} />
<Story name="Lattice eye" args={showing(voxelExhibits, 'lattice-eye')} />
<Story name="People: what they wear" args={showing(voxelExhibits, 'people-wears')} />
<Story name="People: heads" args={showing(voxelExhibits, 'people-heads')} />
<Story name="People: what they carry" args={showing(voxelExhibits, 'people-carrying')} />
<Story name="People: stand" args={showing(voxelExhibits, 'people-stand')} />
<Story name="People: umbrella" args={showing(voxelExhibits, 'people-umbrella')} />
<Story name="People: sit" args={showing(voxelExhibits, 'people-sit')} />
<Story name="People: work" args={showing(voxelExhibits, 'people-work')} />
<Story name="People: play" args={showing(voxelExhibits, 'people-play')} />
<Story name="People: strap" args={showing(voxelExhibits, 'people-strap')} />
<Story name="People: phone" args={showing(voxelExhibits, 'people-phone')} />
