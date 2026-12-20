<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import Menu from '#lib/app/screens/Menu.svelte';

    const { Story } = defineMeta({
        title: 'app/Menu',
        component: Menu,
        args: {
            volume: 0.6,
            muted: false,
            onvolume: () => {},
            onmap: undefined,
            busy: false
        }
    });
</script>

<Story name="Default" />
<Story name="Muted" args={{ muted: true }} />
<Story name="Busy (narrow screen)" args={{ busy: true }} />
<Story name="With the admin map" args={{ onmap: () => {} }} />
