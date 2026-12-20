<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { readable } from 'svelte/store';
    import Meter from '#lib/visit/city/ambush/Meter.svelte';
    import type { Snapshot } from '#lib/visit/city/ambush/ambush';

    const seen = (over: Partial<Snapshot>) =>
        readable<Snapshot>({
            hunter: 'eye',
            sight: 'clear',
            inside: true,
            going: true,
            challenged: false,
            ...over
        });

    const { Story } = defineMeta({
        title: 'visit/city/Meter',
        component: Meter,
        args: { ambush: seen({}), bound: () => 'experience', onrun: () => {} }
    });
</script>

<Story name="Eye looking away" />
<Story name="Eye turning" args={{ ambush: seen({ sight: 'turning' }) }} />
<Story name="Drone" args={{ ambush: seen({ hunter: 'drone' }) }} />
<Story name="Challenged (hidden)" args={{ ambush: seen({ challenged: true }) }} />
