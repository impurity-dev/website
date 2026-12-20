<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import Services from '#lib/visit/blackout/ui/Services.svelte';

    const nodes = [
        {
            id: 'gateway',
            label: 'gateway',
            tone: 'good',
            calls: ['auth', 'orders'],
            critical: true
        },
        { id: 'auth', label: 'auth', tone: 'good', calls: ['db'] },
        { id: 'orders', label: 'orders', tone: 'warn', calls: ['db', 'queue'] },
        { id: 'queue', label: 'queue', tone: 'bad', culprit: true },
        { id: 'db', label: 'db', tone: 'good', critical: true }
    ] as const;

    const { Story } = defineMeta({
        title: 'visit/blackout/Services',
        component: Services,
        args: { nodes: [...nodes], wired: false, prioritised: false, watched: false }
    });
</script>

<Story name="Plain" />
<Story name="Wired" args={{ wired: true }} />
<Story name="Prioritised and watched" args={{ wired: true, prioritised: true, watched: true }} />
