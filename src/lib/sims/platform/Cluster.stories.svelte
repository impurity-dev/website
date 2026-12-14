<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import Cluster from './Cluster.svelte';
	import { SimSession } from './session';

	const { Story } = defineMeta({
		title: 'sims/Cluster',
		component: Cluster,
		args: { session: new SimSession() }
	});
</script>

<Story name="Platform cluster" />
<Story name="Another seed" args={{ session: new SimSession(3) }} />
