<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import AdminMap from '#lib/app/admin/AdminMap.svelte';

    const { Story } = defineMeta({
        title: 'app/AdminMap',
        component: AdminMap,
        args: { machines: [], current: undefined, onjump: () => {}, onclose: () => {} }
    });
</script>

<Story name="Nowhere yet" />
