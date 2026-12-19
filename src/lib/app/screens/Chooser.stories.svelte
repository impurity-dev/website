<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { RESUME } from '#lib/content/resume';
    import { LoadableMachine } from '#lib/core/loadable';
    import Chooser from './Chooser.svelte';

    const { Story } = defineMeta({
        title: 'app/Chooser',
        component: Chooser,
        args: { profile: RESUME.profile, onhack: () => {}, ready: true, gpu: LoadableMachine.loaded('gpu', { level: 'ok' as const, text: 'WebGPU ready.' }) }
    });
</script>

<script lang="ts">
    import { provideStoryScope } from '#lib/_storybook/story-scope';
    provideStoryScope();
</script>

<Story name="Landing page" />
