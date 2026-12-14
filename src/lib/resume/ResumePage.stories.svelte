<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { RESUME } from '#lib/content/resume';
	import ResumePage from './ResumePage.svelte';

	const { Story } = defineMeta({
		title: 'resume/ResumePage',
		component: ResumePage,
		parameters: { layout: 'fullscreen' },
		args: { resume: RESUME, onenter: () => Promise.resolve() }
	});
</script>

<Story name="The plain résumé" />
