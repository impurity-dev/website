<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { RESUME } from '#lib/content/resume';
    import Chooser from './Chooser.svelte';

    const { Story } = defineMeta({
        title: 'app/Chooser',
        component: Chooser,
        args: { profile: RESUME.profile, onhack: () => {} }
    });
</script>

<script lang="ts">
    import { provideStoryScope } from '#lib/test/story-scope';
    provideStoryScope();
</script>

<Story name="Landing page" />
