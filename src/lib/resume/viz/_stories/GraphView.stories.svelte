<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { SERVICES } from '#lib/sims/topology';
    import { tableOf } from '#lib/core/data/table';
    import GraphView from '#lib/resume/viz/platform/GraphView.svelte';

    const healthy = tableOf(
        SERVICES.map((s) => s.id),
        () => 'healthy' as const
    );

    const { Story } = defineMeta({
        title: 'sims/Service graph',
        component: GraphView,
        args: {
            statuses: healthy,
            reached: new Set<string>(),
            selected: 'ledger',
            onselect: () => {}
        }
    });
</script>

<Story name="Every service healthy" />
<Story
    name="A ledger failure and what feels it"
    args={{
        statuses: { ...healthy, ledger: 'down', platform: 'degraded' },
        reached: new Set(['platform', 'cache', 'gateway', 'registry', 'ingress'])
    }}
/>
