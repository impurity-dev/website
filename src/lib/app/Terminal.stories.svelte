<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { game } from './index';
	import Terminal from './Terminal.svelte';

	// the game's own channels: the shell answers to the same director the page has
	const { Story } = defineMeta({
		title: 'app/Terminal',
		component: Terminal,
		args: { username: 'ghost_017', appName: 'WINSLOW', messages: game.messages }
	});
</script>

<script lang="ts">
	import { setScope } from '#lib/core/scope-context';
	import { scope } from './index';
	setScope(scope);
	import { Settings } from '#lib/core/settings';
	const settings = new Settings({ matches: () => false });
</script>

<Story name="Shell" asChild>
	<div class="relative h-screen w-full bg-hacker-bg">
		<Terminal {settings} username="ghost_017" appName="WINSLOW" messages={game.messages} />
	</div>
</Story>
