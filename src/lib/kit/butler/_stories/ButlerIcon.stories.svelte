<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import ButlerIcon from '#lib/kit/butler/ButlerIcon.svelte';

    const { Story } = defineMeta({
        title: 'kit/ButlerIcon',
        component: ButlerIcon,
        args: { overrun: false, size: '6rem', label: 'WINSLOW' }
    });
</script>

<Story name="WINSLOW" />
<Story name="Overrun" args={{ overrun: true }} />
<Story name="In the wrist deck" args={{ size: '1.6rem' }} />
