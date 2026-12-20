<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import NeonText from '#lib/app/screens/chooser/art/NeonText.svelte';

    const { Story } = defineMeta({
        title: 'app/chooser/NeonText',
        component: NeonText,
        args: { as: 'h1', lit: true, leaving: false },
        argTypes: { as: { control: 'select', options: ['h1', 'h2', 'p'] } }
    });
</script>

{#snippet template(args: { as: 'h1' | 'h2' | 'p'; lit: boolean; leaving?: boolean })}
    <NeonText {...args}>Tyler Kokoszka</NeonText>
{/snippet}

<Story name="Lit" {template} />
<Story name="Unlit" args={{ lit: false }} {template} />
<Story name="Leaving" args={{ leaving: true }} {template} />
