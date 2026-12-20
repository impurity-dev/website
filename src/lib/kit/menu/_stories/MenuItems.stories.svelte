<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import MenuItems from '#lib/kit/menu/MenuItems.svelte';

    const { Story } = defineMeta({
        title: 'kit/MenuItems',
        component: MenuItems,
        args: {
            volume: 0.6,
            muted: false,
            onvolume: () => {},
            onmap: undefined
        },
        argTypes: { volume: { control: { type: 'range', min: 0, max: 1, step: 0.05 } } },
        decorators: []
    });
</script>

<Story name="Default" />
<Story name="Muted" args={{ muted: true }} />
<Story name="With the admin map" args={{ onmap: () => {} }} />
