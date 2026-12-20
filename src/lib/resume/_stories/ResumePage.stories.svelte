<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { RESUME } from '#lib/content/resume';
    import { themeRepository } from '#lib/_test/repositories';
    import ResumePage from '#lib/resume/ui/ResumePage.svelte';

    const { Story } = defineMeta({
        title: 'resume/ResumePage',
        component: ResumePage,
        parameters: { layout: 'fullscreen' },
        args: { resume: RESUME, themes: themeRepository(), onenter: () => Promise.resolve() }
    });
</script>

<Story name="The plain résumé" />
