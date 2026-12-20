<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import CityMap from '#lib/sims/topology/CityMap.svelte';

    const { Story } = defineMeta({
        title: 'sims/CityMap',
        component: CityMap,
        args: { place: 'about', onclose: () => {}, onrun: () => {} }
    });
</script>

<Story name="The Registry" />
<Story name="With health" args={{ health: () => ({ 'registry-a': { state: 'up', leader: true } }) }} />
