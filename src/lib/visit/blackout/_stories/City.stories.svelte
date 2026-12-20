<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import City from '#lib/visit/blackout/ui/City.svelte';

    const { Story } = defineMeta({
        title: 'visit/blackout/City',
        component: City,
        args: { darkness: 0, shake: 0 },
        argTypes: {
            darkness: { control: { type: 'range', min: 0, max: 100, step: 1 } },
            shake: { control: { type: 'range', min: 0, max: 1, step: 0.05 } }
        }
    });
</script>

<Story name="Lit" />
<Story name="Half dark" args={{ darkness: 50 }} />
<Story name="Gone" args={{ darkness: 100, shake: 0.6 }} />
