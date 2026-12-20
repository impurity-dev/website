<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import PlatformView from '#lib/resume/viz/platform/PlatformView.svelte';
    import { LabSession } from '#lib/resume/viz/platform/platform-session';

    const { Story } = defineMeta({
        title: 'sims/Platform view',
        component: PlatformView,
        args: { session: new LabSession() }
    });
</script>

<Story name="Platform orchestrator" />
<Story name="Another seed" args={{ session: new LabSession({ seed: 3 }) }} />
