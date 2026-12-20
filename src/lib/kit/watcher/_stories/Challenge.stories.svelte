<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import Challenge from '#lib/kit/watcher/ui/Challenge.svelte';

    const encounter = {
        source: 'eye',
        also: [],
        phrase: 'i am nobody here',
        limit: 8,
        remaining: 5,
        lead: 0
    } as const;

    const { Story } = defineMeta({
        title: 'kit/Challenge',
        component: Challenge,
        args: { encounter, typed: '', onanswer: () => {} }
    });
</script>

<Story name="Waiting" />
<Story name="Half typed" args={{ typed: 'i am no' }} />
<Story name="Drone" args={{ encounter: { ...encounter, source: 'drone', remaining: 2 } }} />
<Story name="Trip, no clock yet" args={{ encounter: { ...encounter, source: 'trip', lead: 2 } }} />
