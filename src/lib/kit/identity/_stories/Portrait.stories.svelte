<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import Portrait from '#lib/kit/identity/ui/Portrait.svelte';

    const { Story } = defineMeta({
        title: 'kit/Portrait',
        component: Portrait,
        args: { resolved: true, nodes: false, pupil: 2.6 },
        argTypes: { pupil: { control: { type: 'range', min: 1, max: 5, step: 0.1 } } }
    });
</script>

<Story name="Resolved" />
<Story name="Target" args={{ resolved: false }} />
<Story name="With nodes" args={{ nodes: true }} />
<Story name="Alarmed" args={{ pupil: 4.5 }} />
