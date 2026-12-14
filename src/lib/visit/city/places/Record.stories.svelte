<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import Record from './Record.svelte';

	const { Story } = defineMeta({
		title: 'visit/city/Record',
		component: Record,
		args: { path: '/home/tyler/about', tone: '#4af2a1', onclose: () => {} }
	});
</script>

<Story name="About" />
<Story name="Missing" args={{ path: '/home/tyler/nothing' }} />
