<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import PipelineView from '#lib/resume/viz/pipeline/PipelineView.svelte';
    import { LabSession } from '#lib/resume/viz/platform/platform-session';

    const { Story } = defineMeta({
        title: 'sims/Pipeline view',
        component: PipelineView,
        args: { session: new LabSession() }
    });
</script>

<Story name="Event pipeline" />
<Story name="Another seed" args={{ session: new LabSession({ seed: 3 }) }} />
