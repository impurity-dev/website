<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import Collection from './Collection.svelte';

	const { Story } = defineMeta({
		title: 'kit/Collection',
		component: Collection,
		args: { location: '/home/tyler', onrun: () => {} }
	});
</script>

<Story name="At home" />
<Story name="In a ward" args={{ location: '/home/tyler/experience' }} />
