<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import Pipeline from './Pipeline.svelte';
	import { PipelineSession } from './session';

	const { Story } = defineMeta({
		title: 'sims/Pipeline',
		component: Pipeline,
		args: { session: new PipelineSession() }
	});
</script>

<Story name="Event pipeline" />
<Story name="Another seed" args={{ session: new PipelineSession(3) }} />
