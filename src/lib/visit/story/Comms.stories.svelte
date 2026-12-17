<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import Comms from './Comms.svelte';

	const { Story } = defineMeta({
		title: 'visit/story/Comms',
		component: Comms,
		args: {
			commands: { dispatch: () => {}, ask: () => Promise.resolve(undefined) } as never,
			onsound: () => {}
		}
	});
</script>

<script lang="ts">
	import { Settings } from '#lib/core/settings';
	const settings = new Settings();
</script>

<Story name="Listening" asChild>
	<div class="relative h-screen w-full bg-hacker-bg">
		<Comms
			{settings}
			commands={{ dispatch: () => {}, ask: () => Promise.resolve(undefined) } as never}
			onsound={() => {}}
		/>
	</div>
</Story>
