<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { EMOTIONS } from '#lib/kit/face/expression';
    import Face from '#lib/kit/face/ui/Face.svelte';

    const { Story } = defineMeta({
        title: 'kit/Face',
        component: Face,
        args: { emotion: 'calm', talking: false, seed: 1 },
        argTypes: { emotion: { control: 'select', options: [...EMOTIONS] } }
    });
</script>

<script lang="ts">
    import { Settings } from '#lib/core/runtime/settings';
    const settings = new Settings({ matches: () => false });
</script>

<Story name="Calm" />
<Story name="Talking" args={{ talking: true, emotion: 'curious' }} />
<Story name="Afraid" args={{ emotion: 'afraid' }} />
<Story name="Glitch" args={{ emotion: 'glitch', talking: true }} />

<Story name="All emotions" asChild>
    <div class="grid grid-cols-3 gap-4 p-6">
        {#each EMOTIONS as emotion (emotion)}
            <figure class="w-40 text-center text-hacker-text-dim">
                <Face {settings} {emotion} seed={EMOTIONS.indexOf(emotion) + 1} />
                <figcaption>{emotion}</figcaption>
            </figure>
        {/each}
    </div>
</Story>
