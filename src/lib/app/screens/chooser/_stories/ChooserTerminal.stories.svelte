<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import ChooserTerminal from '#lib/app/screens/chooser/ChooserTerminal.svelte';
    import type { Chosen } from '#lib/app/screens/chooser/cards';

    const going = (): Chosen => 'going';

    const { Story } = defineMeta({
        title: 'app/chooser/ChooserTerminal',
        component: ChooserTerminal,
        args: { choose: going }
    });
</script>

<script lang="ts">
    import { provideStoryScope } from '#lib/_storybook/story-scope';
    provideStoryScope();
</script>

<Story name="Choosing goes" />
<Story name="Still loading" args={{ choose: (): Chosen => 'loading' }} />
<Story name="Not built yet" args={{ choose: (): Chosen => 'soon' }} />
