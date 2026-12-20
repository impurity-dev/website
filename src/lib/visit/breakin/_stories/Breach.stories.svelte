<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import Breach from '#lib/visit/breakin/ui/Breach.svelte';
    import { STEPS } from '#lib/visit/breakin/intrusion';

    const { Story } = defineMeta({
        title: 'visit/breakin/Breach',
        component: Breach,
        args: { appName: 'WINSLOW', ondone: () => {}, at: 'cold', capturing: false },
        argTypes: { at: { control: 'select', options: [...STEPS] } }
    });
</script>

<Story name="Cold" />
<Story name="Recon" args={{ at: 'recon' }} />
<Story name="Capturing" args={{ capturing: true }} />
