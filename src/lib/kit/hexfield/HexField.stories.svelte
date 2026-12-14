<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import HexField from './HexField.svelte';

	const { Story } = defineMeta({
		title: 'kit/HexField',
		component: HexField,
		parameters: { docs: { description: { component: 'Click for ripples.' } } },
		args: { tint: '#4af2a1' },
		argTypes: { tint: { control: 'color' } },
		decorators: []
	});
</script>

<Story name="Green" asChild>
	<div class="relative h-screen w-full"><HexField tint="#4af2a1" /></div>
</Story>
<Story name="Red" asChild>
	<div class="relative h-screen w-full"><HexField tint="#ff2a3c" /></div>
</Story>
