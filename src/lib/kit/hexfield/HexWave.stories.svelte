<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import HexWave from './HexWave.svelte';

	const { Story } = defineMeta({
		title: 'kit/HexWave',
		component: HexWave,
		args: { tint: '#4af2a1' },
		argTypes: { tint: { control: 'color' } }
	});
</script>

<Story name="Green" asChild>
	<div class="relative h-screen w-full bg-hacker-bg"><HexWave tint="#4af2a1" /></div>
</Story>
<Story name="Red" asChild>
	<div class="relative h-screen w-full bg-hacker-bg"><HexWave tint="#ff2a3c" /></div>
</Story>
