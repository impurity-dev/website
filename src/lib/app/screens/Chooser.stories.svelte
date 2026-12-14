<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { RESUME } from '#lib/content/resume';
	import Chooser from './Chooser.svelte';

	const { Story } = defineMeta({
		title: 'app/Chooser',
		component: Chooser,
		args: { profile: RESUME.profile, onhack: () => {} }
	});
</script>

<Story name="Landing page" />
